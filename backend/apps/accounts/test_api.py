from decimal import Decimal
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase
from apps.accounts.models import User, OTPVerification, CollectorProfile, UserRole


class AccountsAPITests(APITestCase):
    def setUp(self):
        self.customer_user = User.objects.create_user(
            phone_number='9876543210',
            role=UserRole.CUSTOMER,
            is_verified=True,
        )
        self.collector_user = User.objects.create_user(
            phone_number='9876543211',
            role=UserRole.COLLECTOR,
            is_verified=True,
        )
        self.collector_profile = CollectorProfile.objects.create(user=self.collector_user)

    def test_send_otp_success(self):
        res = self.client.post('/api/v1/auth/send-otp/', {
            'phone_number': '9876543212',
            'role': 'customer',
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('message', res.data)
        self.assertTrue(OTPVerification.objects.filter(user__phone_number='9876543212').exists())

    def test_send_otp_invalid_phone(self):
        # Letters in phone
        res = self.client.post('/api/v1/auth/send-otp/', {
            'phone_number': 'invalidphone',
            'role': 'CUSTOMER',
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('phone_number', res.data)

        # Too short phone
        res = self.client.post('/api/v1/auth/send-otp/', {
            'phone_number': '12345',
            'role': 'CUSTOMER',
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_verify_otp_success(self):
        OTPVerification.objects.create(
            user=self.customer_user,
            otp_code='123456',
            expires_at=self.customer_user.created_at + __import__('datetime').timedelta(minutes=10),
        )
        res = self.client.post('/api/v1/auth/verify-otp/', {
            'phone_number': '9876543210',
            'otp_code': '123456',
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)
        self.assertIn('refresh', res.data)

    def test_verify_otp_invalid_format(self):
        res = self.client.post('/api/v1/auth/verify-otp/', {
            'phone_number': '9876543210',
            'otp_code': '12ab',
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('otp_code', res.data)

    def test_verify_otp_incorrect_code(self):
        OTPVerification.objects.create(
            user=self.customer_user,
            otp_code='123456',
            expires_at=self.customer_user.created_at + __import__('datetime').timedelta(minutes=10),
        )
        res = self.client.post('/api/v1/auth/verify-otp/', {
            'phone_number': '9876543210',
            'otp_code': '654321',
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('detail', res.data)
        self.assertIn('error', res.data)

    def test_verify_otp_nonexistent_user(self):
        res = self.client.post('/api/v1/auth/verify-otp/', {
            'phone_number': '9999999999',
            'otp_code': '123456',
        })
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)
        self.assertIn('detail', res.data)

    def test_collector_location_validation(self):
        self.client.force_authenticate(user=self.collector_user)

        # Invalid latitude > 90
        res = self.client.post('/api/v1/collectors/location/', {
            'lat': 95.0,
            'long': 77.0,
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('lat', res.data)

        # Invalid longitude > 180
        res = self.client.post('/api/v1/collectors/location/', {
            'lat': 28.0,
            'long': 185.0,
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('long', res.data)

        # Valid coordinates
        res = self.client.post('/api/v1/collectors/location/', {
            'lat': 28.6139,
            'long': 77.2090,
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['message'], 'Location updated.')

    def test_collector_location_forbidden_for_customer(self):
        self.client.force_authenticate(user=self.customer_user)
        res = self.client.post('/api/v1/collectors/location/', {
            'lat': 28.6139,
            'long': 77.2090,
        })
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    @override_settings(DEBUG=True)
    def test_guest_login_allowed_in_debug(self):
        res = self.client.post('/api/v1/auth/guest/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)
        self.assertIn('refresh', res.data)
        self.assertTrue(res.data.get('is_guest'))
        self.assertEqual(res.data['user']['role'], UserRole.CUSTOMER)

    @override_settings(DEBUG=False)
    def test_guest_login_disabled_when_not_debug(self):
        res = self.client.post('/api/v1/auth/guest/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
