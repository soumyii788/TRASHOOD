import io
import json
import shutil
import tempfile
from datetime import timedelta
from decimal import Decimal
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import CollectorProfile, User, UserRole
from apps.customers.models import Address, CustomerProfile
from apps.pickups.models import PickupRequest
from apps.wasteintel.models import AnalysisMode, MaterialRate, WasteCategory, WasteSubmission


def make_test_image(filename='plastic_bottles.png', fmt='PNG', color=(30, 80, 210), size=(64, 64)):
    buf = io.BytesIO()
    Image.new('RGB', size, color).save(buf, format=fmt)
    buf.seek(0)
    content_type = f'image/{fmt.lower()}' if fmt.lower() != 'jpg' else 'image/jpeg'
    return SimpleUploadedFile(filename, buf.read(), content_type=content_type)


class WasteIntelAPITests(APITestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls._media_dir = tempfile.mkdtemp(prefix='wasteintel_test_media_')
        cls._media_override = override_settings(MEDIA_ROOT=cls._media_dir)
        cls._media_override.enable()

    @classmethod
    def tearDownClass(cls):
        cls._media_override.disable()
        shutil.rmtree(cls._media_dir, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        self.household_user = User.objects.create_user(
            phone_number='9876500001',
            role=UserRole.CUSTOMER,
            is_verified=True,
        )
        self.household_profile = CustomerProfile.objects.create(
            user=self.household_user,
            first_name='Asha',
            customer_type=CustomerProfile.CustomerType.HOUSEHOLD,
        )
        self.household_addr = Address.objects.create(
            customer=self.household_profile,
            label=Address.Label.HOME,
            address_line1='12 Green Park',
            city='New Delhi',
            state='Delhi',
            zip_code='110016',
            lat=Decimal('28.5597'),
            long=Decimal('77.2066'),
            is_default=True,
        )

        self.business_user = User.objects.create_user(
            phone_number='9876500002',
            role=UserRole.CUSTOMER,
            is_verified=True,
        )
        self.business_profile = CustomerProfile.objects.create(
            user=self.business_user,
            first_name='Vikram',
            customer_type=CustomerProfile.CustomerType.BUSINESS,
            business_name='GreenCafe Pvt Ltd',
        )
        self.business_addr = Address.objects.create(
            customer=self.business_profile,
            label=Address.Label.OFFICE,
            address_line1='44 Cyber Hub',
            city='Gurugram',
            state='Haryana',
            zip_code='122002',
            lat=Decimal('28.4950'),
            long=Decimal('77.0895'),
            is_default=True,
        )

        self.collector1_user = User.objects.create_user(
            phone_number='9876500003',
            role=UserRole.COLLECTOR,
            is_verified=True,
        )
        self.collector1 = CollectorProfile.objects.create(
            user=self.collector1_user,
            kyc_status=CollectorProfile.KycStatus.APPROVED,
            is_available=True,
        )

        self.collector2_user = User.objects.create_user(
            phone_number='9876500004',
            role=UserRole.COLLECTOR,
            is_verified=True,
        )
        self.collector2 = CollectorProfile.objects.create(
            user=self.collector2_user,
            kyc_status=CollectorProfile.KycStatus.APPROVED,
            is_available=True,
        )

        self.admin_user = User.objects.create_superuser(
            phone_number='9876500009',
            password='admin-password-123',
        )

    def test_image_validation_rejects_non_image_and_bad_extension(self):
        self.client.force_authenticate(user=self.household_user)

        bad_ext = SimpleUploadedFile('payload.txt', b'not an image', content_type='text/plain')
        res = self.client.post('/api/v1/wasteintel/analyze/', {
            'image': bad_ext,
            'quantity': '2.5',
            'unit': 'kg',
            'language': 'en',
        }, format='multipart')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        corrupt_img = SimpleUploadedFile('corrupt.png', b'not-real-png-bytes', content_type='image/png')
        res2 = self.client.post('/api/v1/wasteintel/analyze/', {
            'image': corrupt_img,
            'quantity': '2.5',
            'unit': 'kg',
            'language': 'en',
        }, format='multipart')
        self.assertEqual(res2.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(GEMINI_API_KEY='', OPENAI_API_KEY='')
    def test_demo_fallback_is_explicitly_labelled_and_multilingual(self):
        self.client.force_authenticate(user=self.household_user)

        for lang in ('en', 'hi', 'hinglish'):
            img = make_test_image(filename=f'old_newspaper_{lang}.png')
            res = self.client.post('/api/v1/wasteintel/analyze/', {
                'image': img,
                'quantity': '4.000',
                'unit': 'kg',
                'language': lang,
                'user_notes': 'bundle of newspaper',
            }, format='multipart')
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)
            self.assertEqual(res.data['predicted_category'], WasteCategory.PAPER)
            self.assertEqual(res.data['analysis_mode'], AnalysisMode.DEMO_FALLBACK)
            self.assertTrue(res.data['is_ai_fallback'])
            self.assertTrue(res.data['is_uncertain'])
            self.assertTrue(res.data['uncertainty_explanation'])
            self.assertTrue(res.data['segregation_guidance'])
            self.assertTrue(res.data['disposal_method'])
            self.assertGreaterEqual(len(res.data['reuse_opportunities']), 1)

            # Separate rate, quantity, estimated_value and explicit disclaimer
            vb = res.data['valuation_breakdown']
            self.assertEqual(Decimal(vb['rate']), Decimal('14.00'))
            self.assertEqual(Decimal(vb['quantity']), Decimal('4.000'))
            self.assertEqual(Decimal(vb['estimated_value']), Decimal('56.00'))
            self.assertFalse(vb['is_guaranteed_price'])
            self.assertIn('disclaimer', vb)

    @override_settings(GEMINI_API_KEY='fake-test-gemini-key', OPENAI_API_KEY='')
    def test_live_gemini_vision_provider_used_when_configured(self):
        self.client.force_authenticate(user=self.household_user)
        fake_response_body = json.dumps({
            'candidates': [{
                'content': {
                    'parts': [{
                        'text': json.dumps({
                            'predicted_category': 'e-waste',
                            'confidence_score': 0.93,
                            'is_uncertain': False,
                            'uncertainty_explanation': '',
                            'segregation_guidance': 'Keep charger cables bundled separately from lithium batteries.',
                            'disposal_method': 'Schedule certified e-waste pickup via Trashhood.',
                            'reuse_opportunities': ['Check if adapter still outputs 5V before recycling'],
                            'analysis_summary': 'Identified phone charger and USB cables.',
                        })
                    }]
                }
            }]
        }).encode('utf-8')

        fake_http_resp = mock.MagicMock()
        fake_http_resp.read.return_value = fake_response_body
        fake_http_resp.__enter__.return_value = fake_http_resp

        with mock.patch('urllib.request.urlopen', return_value=fake_http_resp):
            res = self.client.post('/api/v1/wasteintel/analyze/', {
                'image': make_test_image(filename='charger.jpg', fmt='JPEG'),
                'quantity': '1.500',
                'unit': 'kg',
                'language': 'en',
            }, format='multipart')

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['analysis_mode'], AnalysisMode.AI_VISION)
        self.assertFalse(res.data['is_ai_fallback'])
        self.assertEqual(res.data['predicted_category'], WasteCategory.EWASTE)
        self.assertEqual(Decimal(str(res.data['confidence_score'])), Decimal('0.930'))
        self.assertFalse(res.data['is_uncertain'])
        self.assertEqual(Decimal(str(res.data['estimated_value'])), Decimal('97.50'))

    def test_admin_can_update_material_rate_and_non_admin_is_forbidden(self):
        # Seed rates via list endpoint
        self.client.force_authenticate(user=self.household_user)
        list_res = self.client.get('/api/v1/wasteintel/rates/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        plastic_rate = next(r for r in list_res.data if r['material_key'] == 'plastic')

        # Customer cannot update
        patch_cust = self.client.patch(
            f"/api/v1/wasteintel/rates/{plastic_rate['id']}/",
            {'rate_per_unit': '25.00'},
            format='json',
        )
        self.assertEqual(patch_cust.status_code, status.HTTP_403_FORBIDDEN)

        # Collector cannot update
        self.client.force_authenticate(user=self.collector1_user)
        patch_col = self.client.patch(
            f"/api/v1/wasteintel/rates/{plastic_rate['id']}/",
            {'rate_per_unit': '25.00'},
            format='json',
        )
        self.assertEqual(patch_col.status_code, status.HTTP_403_FORBIDDEN)

        # Admin can update and linked ScrapCategory stays synced
        self.client.force_authenticate(user=self.admin_user)
        patch_admin = self.client.patch(
            f"/api/v1/wasteintel/rates/{plastic_rate['id']}/",
            {'rate_per_unit': '25.00'},
            format='json',
        )
        self.assertEqual(patch_admin.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(patch_admin.data['rate_per_unit']), Decimal('25.00'))

        updated_rate = MaterialRate.objects.get(pk=plastic_rate['id'])
        self.assertEqual(updated_rate.scrap_category.base_price_per_kg, Decimal('25.00'))

    @override_settings(GEMINI_API_KEY='', OPENAI_API_KEY='')
    def test_end_to_end_submission_to_pickup_collection_and_analytics(self):
        # 1. Household user analyzes plastic bottles
        self.client.force_authenticate(user=self.household_user)
        res_h = self.client.post('/api/v1/wasteintel/analyze/', {
            'image': make_test_image(filename='pet_bottles.png'),
            'quantity': '3.000',
            'unit': 'kg',
            'language': 'hinglish',
            'user_notes': 'clean plastic bottles',
        }, format='multipart')
        self.assertEqual(res_h.status_code, status.HTTP_201_CREATED)
        sub_h_id = res_h.data['id']

        # 2. Household converts submission to pickup request
        future_time = (timezone.now() + timedelta(hours=5)).isoformat()
        res_pickup = self.client.post(f'/api/v1/wasteintel/submissions/{sub_h_id}/request-pickup/', {
            'pickup_address': str(self.household_addr.id),
            'scheduled_time': future_time,
            'notes': 'Ring doorbell',
        }, format='json')
        self.assertEqual(res_pickup.status_code, status.HTTP_201_CREATED)
        pickup_id = res_pickup.data['pickup']['id']
        self.assertEqual(res_pickup.data['pickup']['status'], PickupRequest.Status.REQUESTED)

        # Duplicate pickup request from same submission must fail
        res_dup = self.client.post(f'/api/v1/wasteintel/submissions/{sub_h_id}/request-pickup/', {
            'pickup_address': str(self.household_addr.id),
            'scheduled_time': future_time,
        }, format='json')
        self.assertEqual(res_dup.status_code, status.HTTP_400_BAD_REQUEST)

        # 3. Business user analyzes cardboard & leaves pickup pending
        self.client.force_authenticate(user=self.business_user)
        res_b = self.client.post('/api/v1/wasteintel/analyze/', {
            'image': make_test_image(filename='delivery_cartons.png'),
            'quantity': '10.000',
            'unit': 'kg',
            'language': 'en',
            'user_notes': 'flattened cardboard boxes',
        }, format='multipart')
        self.assertEqual(res_b.status_code, status.HTTP_201_CREATED)
        res_b_pickup = self.client.post(f"/api/v1/wasteintel/submissions/{res_b.data['id']}/request-pickup/", {
            'pickup_address': str(self.business_addr.id),
            'scheduled_time': future_time,
        }, format='json')
        self.assertEqual(res_b_pickup.status_code, status.HTTP_201_CREATED)

        # 4. Collector 1 views available jobs, accepts household job; Collector 2 cannot double-accept
        self.client.force_authenticate(user=self.collector1_user)
        nearby = self.client.get('/api/v1/collectors/jobs/nearby/')
        self.assertEqual(nearby.status_code, status.HTTP_200_OK)
        self.assertEqual(len(nearby.data), 2)

        accept1 = self.client.post(f'/api/v1/collectors/jobs/{pickup_id}/accept/')
        self.assertEqual(accept1.status_code, status.HTTP_200_OK)
        self.assertEqual(accept1.data['status'], 'ASSIGNED')

        self.client.force_authenticate(user=self.collector2_user)
        accept2 = self.client.post(f'/api/v1/collectors/jobs/{pickup_id}/accept/')
        self.assertEqual(accept2.status_code, status.HTTP_400_BAD_REQUEST)

        # Invalid status transition (ASSIGNED -> COMPLETED directly is invalid)
        self.client.force_authenticate(user=self.collector1_user)
        bad_trans = self.client.patch(
            f'/api/v1/collectors/jobs/{pickup_id}/status/',
            {'status': 'COMPLETED'},
            format='json',
        )
        self.assertEqual(bad_trans.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid progression: ON_THE_WAY -> ARRIVED -> weigh actual weight -> COMPLETED
        self.client.patch(f'/api/v1/collectors/jobs/{pickup_id}/status/', {'status': 'ON_THE_WAY'}, format='json')
        self.client.patch(f'/api/v1/collectors/jobs/{pickup_id}/status/', {'status': 'ARRIVED'}, format='json')

        cat_id = res_pickup.data['pickup']['items'][0]['category']
        weigh_res = self.client.post(f'/api/v1/collectors/jobs/{pickup_id}/weigh/', {
            'items': [{'category': cat_id, 'actual_weight_kg': '3.500'}],
        }, format='json')
        self.assertEqual(weigh_res.status_code, status.HTTP_200_OK)
        self.assertEqual(weigh_res.data['status'], 'WEIGHING')

        comp_res = self.client.post(f'/api/v1/collectors/jobs/{pickup_id}/complete/')
        self.assertEqual(comp_res.status_code, status.HTTP_200_OK)
        self.assertEqual(comp_res.data['status'], 'COMPLETED')
        self.assertEqual(Decimal(str(comp_res.data['total_payout'])), Decimal('63.00'))

        # 5. Collection history on submission reflects actual weight & completion
        self.client.force_authenticate(user=self.household_user)
        sub_detail = self.client.get(f'/api/v1/wasteintel/submissions/{sub_h_id}/')
        self.assertEqual(sub_detail.status_code, status.HTTP_200_OK)
        self.assertEqual(sub_detail.data['pickup_detail']['status'], 'COMPLETED')
        self.assertEqual(Decimal(sub_detail.data['pickup_detail']['actual_collected_weight_kg']), Decimal('3.500'))

        # 6. Database-backed analytics reflects exact live counts & weights
        self.client.force_authenticate(user=self.admin_user)
        analytics_res = self.client.get('/api/v1/wasteintel/analytics/')
        self.assertEqual(analytics_res.status_code, status.HTTP_200_OK)
        a = analytics_res.data
        self.assertEqual(a['data_scope'], 'LIVE_PLATFORM_DB')
        self.assertFalse(a['research_data_included'])
        self.assertEqual(a['summary']['total_submissions'], 2)
        self.assertEqual(a['summary']['pending_pickups'], 1)
        self.assertEqual(a['summary']['completed_pickups'], 1)
        self.assertEqual(Decimal(a['summary']['total_collected_weight_kg']), Decimal('3.500'))
        self.assertEqual(Decimal(a['summary']['total_settled_payout']), Decimal('63.00'))

        part = {row['customer_type']: row for row in a['participation_breakdown']}
        self.assertEqual(part['HOUSEHOLD']['submissions_count'], 1)
        self.assertEqual(part['HOUSEHOLD']['completed_pickups_count'], 1)
        self.assertEqual(part['BUSINESS']['submissions_count'], 1)
        self.assertEqual(part['BUSINESS']['pickups_count'], 1)
        self.assertEqual(a['collector_activity']['total_collectors'], 2)
