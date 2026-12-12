from decimal import Decimal
from rest_framework import status
from rest_framework.test import APITestCase
from apps.accounts.models import User, UserRole
from apps.customers.models import CustomerProfile, Address


class CustomerAPITests(APITestCase):
    def setUp(self):
        self.user_a = User.objects.create_user(
            phone_number='9876543220',
            role=UserRole.CUSTOMER,
            is_verified=True,
        )
        self.profile_a = CustomerProfile.objects.create(user=self.user_a, first_name='Alice')

        self.user_b = User.objects.create_user(
            phone_number='9876543221',
            role=UserRole.CUSTOMER,
            is_verified=True,
        )
        self.profile_b = CustomerProfile.objects.create(user=self.user_b, first_name='Bob')

        self.address_a = Address.objects.create(
            customer=self.profile_a,
            label=Address.Label.HOME,
            address_line1='123 Main St',
            city='New Delhi',
            state='Delhi',
            zip_code='110001',
            lat=Decimal('28.613900'),
            long=Decimal('77.209000'),
            is_default=True,
        )

    def test_customer_profile_get_and_update(self):
        self.client.force_authenticate(user=self.user_a)
        res = self.client.get('/api/v1/customers/profile/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['first_name'], 'Alice')
        self.assertEqual(len(res.data['addresses']), 1)

        patch_res = self.client.patch('/api/v1/customers/profile/', {'first_name': 'Alicia'})
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['first_name'], 'Alicia')

    def test_create_address_validation(self):
        self.client.force_authenticate(user=self.user_a)

        # Invalid lat
        res = self.client.post('/api/v1/customers/addresses/', {
            'label': 'HOME',
            'address_line1': '456 Market Rd',
            'city': 'Delhi',
            'state': 'Delhi',
            'zip_code': '110002',
            'lat': 95.0,
            'long': 77.0,
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('lat', res.data)

        # Invalid zip code
        res = self.client.post('/api/v1/customers/addresses/', {
            'label': 'HOME',
            'address_line1': '456 Market Rd',
            'city': 'Delhi',
            'state': 'Delhi',
            'zip_code': '??###',
            'lat': 28.0,
            'long': 77.0,
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('zip_code', res.data)

        # Valid address
        res = self.client.post('/api/v1/customers/addresses/', {
            'label': 'OFFICE',
            'address_line1': '456 Market Rd',
            'city': 'Delhi',
            'state': 'Delhi',
            'zip_code': '110002',
            'lat': 28.6200,
            'long': 77.2100,
            'is_default': False,
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['label'], 'OFFICE')

    def test_insecure_object_access_address_idor(self):
        # User B cannot access User A's address
        self.client.force_authenticate(user=self.user_b)
        res = self.client.get(f'/api/v1/customers/addresses/{self.address_a.id}/')
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

        # User B cannot delete User A's address
        del_res = self.client.delete(f'/api/v1/customers/addresses/{self.address_a.id}/')
        self.assertEqual(del_res.status_code, status.HTTP_404_NOT_FOUND)
        self.assertTrue(Address.objects.filter(pk=self.address_a.id).exists())
