from decimal import Decimal
from datetime import timedelta
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User, CollectorProfile, UserRole
from apps.customers.models import CustomerProfile, Address
from apps.catalog.models import ScrapCategory
from apps.pickups.models import PickupRequest, PickupItem


class PickupsAPITests(APITestCase):
    def setUp(self):
        self.customer_user = User.objects.create_user(
            phone_number='9876543230',
            role=UserRole.CUSTOMER,
            is_verified=True,
        )
        self.customer_profile = CustomerProfile.objects.create(user=self.customer_user)

        self.other_customer_user = User.objects.create_user(
            phone_number='9876543231',
            role=UserRole.CUSTOMER,
            is_verified=True,
        )
        self.other_customer_profile = CustomerProfile.objects.create(user=self.other_customer_user)

        self.collector_user1 = User.objects.create_user(
            phone_number='9876543232',
            role=UserRole.COLLECTOR,
            is_verified=True,
        )
        self.collector1 = CollectorProfile.objects.create(
            user=self.collector_user1,
            current_lat=Decimal('28.6139'),
            current_long=Decimal('77.2090'),
            kyc_status=CollectorProfile.KycStatus.APPROVED,
            is_available=True,
        )

        self.collector_user2 = User.objects.create_user(
            phone_number='9876543233',
            role=UserRole.COLLECTOR,
            is_verified=True,
        )
        self.collector2 = CollectorProfile.objects.create(
            user=self.collector_user2,
            current_lat=Decimal('28.6139'),
            current_long=Decimal('77.2090'),
            kyc_status=CollectorProfile.KycStatus.APPROVED,
            is_available=True,
        )

        self.address = Address.objects.create(
            customer=self.customer_profile,
            address_line1='10 Connaught Place',
            city='New Delhi',
            state='Delhi',
            zip_code='110001',
            lat=Decimal('28.6315'),
            long=Decimal('77.2167'),
            is_default=True,
        )

        self.category = ScrapCategory.objects.create(
            name='Newspaper',
            base_price_per_kg=Decimal('15.00'),
            unit=ScrapCategory.Unit.KG,
            is_active=True,
        )

    def test_request_pickup_success_and_validation(self):
        self.client.force_authenticate(user=self.customer_user)

        # Scheduled time in the past
        past_time = (timezone.now() - timedelta(hours=1)).isoformat()
        res = self.client.post('/api/v1/pickups/request/', {
            'pickup_address': str(self.address.id),
            'scheduled_time': past_time,
            'items': [{'category': str(self.category.id), 'estimated_weight_kg': '10.0'}],
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('scheduled_time', res.data)

        # Negative item weight
        future_time = (timezone.now() + timedelta(days=1)).isoformat()
        res = self.client.post('/api/v1/pickups/request/', {
            'pickup_address': str(self.address.id),
            'scheduled_time': future_time,
            'items': [{'category': str(self.category.id), 'estimated_weight_kg': '-5.0'}],
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        # Success creation
        res = self.client.post('/api/v1/pickups/request/', {
            'pickup_address': str(self.address.id),
            'scheduled_time': future_time,
            'notes': 'Call on arrival',
            'items': [{'category': str(self.category.id), 'estimated_weight_kg': '10.000'}],
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['status'], 'REQUESTED')
        self.assertEqual(Decimal(str(res.data['estimated_payout'])), Decimal('150.00'))

    def test_pickup_history_pagination_and_filtering(self):
        self.client.force_authenticate(user=self.customer_user)
        future_time = timezone.now() + timedelta(days=1)
        pickup = PickupRequest.objects.create(
            customer=self.customer_profile,
            pickup_address=self.address,
            scheduled_time=future_time,
            status=PickupRequest.Status.REQUESTED,
        )

        # History list with pagination
        res = self.client.get('/api/v1/pickups/history/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('results', res.data)
        self.assertEqual(res.data['count'], 1)

        # Filter by valid status
        res = self.client.get('/api/v1/pickups/history/?status=REQUESTED')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data['results']), 1)

        res = self.client.get('/api/v1/pickups/history/?status=COMPLETED')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data['results']), 0)

        # Filter by invalid status
        res = self.client.get('/api/v1/pickups/history/?status=INVALID_STATUS')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_collector_accept_weigh_complete_and_idor_protection(self):
        future_time = timezone.now() + timedelta(days=1)
        pickup = PickupRequest.objects.create(
            customer=self.customer_profile,
            pickup_address=self.address,
            scheduled_time=future_time,
            status=PickupRequest.Status.REQUESTED,
        )
        PickupItem.objects.create(
            pickup=pickup,
            category=self.category,
            estimated_weight_kg=Decimal('10.0'),
            unit_price=self.category.base_price_per_kg,
        )

        # Collector 1 accepts job
        self.client.force_authenticate(user=self.collector_user1)
        res = self.client.post(f'/api/v1/collectors/jobs/{pickup.id}/accept/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['status'], 'ASSIGNED')

        # Collector 2 cannot accept already assigned job
        self.client.force_authenticate(user=self.collector_user2)
        res_col2 = self.client.post(f'/api/v1/collectors/jobs/{pickup.id}/accept/')
        self.assertEqual(res_col2.status_code, status.HTTP_400_BAD_REQUEST)

        # IDOR check: Collector 2 cannot advance Collector 1's job
        res_adv = self.client.patch(f'/api/v1/collectors/jobs/{pickup.id}/status/', {'status': 'ON_THE_WAY'})
        self.assertEqual(res_adv.status_code, status.HTTP_403_FORBIDDEN)

        # Collector 1 advances job
        self.client.force_authenticate(user=self.collector_user1)
        res_adv1 = self.client.patch(f'/api/v1/collectors/jobs/{pickup.id}/status/', {'status': 'ON_THE_WAY'})
        self.assertEqual(res_adv1.status_code, status.HTTP_200_OK)
        self.assertEqual(res_adv1.data['status'], 'ON_THE_WAY')

        # IDOR check: Collector 2 cannot weigh Collector 1's job
        self.client.force_authenticate(user=self.collector_user2)
        res_weigh2 = self.client.post(f'/api/v1/collectors/jobs/{pickup.id}/weigh/', {
            'items': [{'category': str(self.category.id), 'actual_weight_kg': '12.500'}],
        }, format='json')
        self.assertEqual(res_weigh2.status_code, status.HTTP_403_FORBIDDEN)

        # Collector 1 weighs job with invalid actual_weight <= 0
        self.client.force_authenticate(user=self.collector_user1)
        res_weigh_neg = self.client.post(f'/api/v1/collectors/jobs/{pickup.id}/weigh/', {
            'items': [{'category': str(self.category.id), 'actual_weight_kg': '0.000'}],
        }, format='json')
        self.assertEqual(res_weigh_neg.status_code, status.HTTP_400_BAD_REQUEST)

        # Collector 1 weighs job with valid actual_weight
        res_weigh = self.client.post(f'/api/v1/collectors/jobs/{pickup.id}/weigh/', {
            'items': [{'category': str(self.category.id), 'actual_weight_kg': '12.000'}],
        }, format='json')
        self.assertEqual(res_weigh.status_code, status.HTTP_200_OK)
        self.assertEqual(res_weigh.data['status'], 'WEIGHING')
        self.assertEqual(Decimal(str(res_weigh.data['total_payout'])), Decimal('180.00'))

        # IDOR check: Collector 2 cannot complete Collector 1's job
        self.client.force_authenticate(user=self.collector_user2)
        res_comp2 = self.client.post(f'/api/v1/collectors/jobs/{pickup.id}/complete/')
        self.assertEqual(res_comp2.status_code, status.HTTP_403_FORBIDDEN)

        # Collector 1 completes job
        self.client.force_authenticate(user=self.collector_user1)
        res_comp = self.client.post(f'/api/v1/collectors/jobs/{pickup.id}/complete/')
        self.assertEqual(res_comp.status_code, status.HTTP_200_OK)
        self.assertEqual(res_comp.data['status'], 'COMPLETED')

    def test_cancel_pickup_idor_and_status(self):
        future_time = timezone.now() + timedelta(days=1)
        pickup = PickupRequest.objects.create(
            customer=self.customer_profile,
            pickup_address=self.address,
            scheduled_time=future_time,
            status=PickupRequest.Status.REQUESTED,
        )

        # Other customer cannot cancel this customer's pickup
        self.client.force_authenticate(user=self.other_customer_user)
        res_other = self.client.post(f'/api/v1/pickups/{pickup.id}/cancel/', {'reason': 'Hacked'})
        self.assertEqual(res_other.status_code, status.HTTP_403_FORBIDDEN)

        # Owner customer can cancel
        self.client.force_authenticate(user=self.customer_user)
        res_cancel = self.client.post(f'/api/v1/pickups/{pickup.id}/cancel/', {'reason': 'Not home'})
        self.assertEqual(res_cancel.status_code, status.HTTP_200_OK)
        self.assertEqual(res_cancel.data['status'], 'CANCELLED')
