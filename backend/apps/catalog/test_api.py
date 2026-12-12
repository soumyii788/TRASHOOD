from decimal import Decimal
from rest_framework import status
from rest_framework.test import APITestCase
from apps.accounts.models import User, UserRole
from apps.catalog.models import ScrapCategory


class CatalogAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            phone_number='9876543250',
            role=UserRole.CUSTOMER,
            is_verified=True,
        )
        self.cat_iron = ScrapCategory.objects.create(
            name='Iron & Steel',
            description='Old iron, steel rods, pipes',
            base_price_per_kg=Decimal('30.00'),
            unit=ScrapCategory.Unit.KG,
            sort_order=1,
            is_active=True,
        )
        self.cat_paper = ScrapCategory.objects.create(
            name='Newspaper',
            description='Daily newspaper and print paper',
            base_price_per_kg=Decimal('14.00'),
            unit=ScrapCategory.Unit.KG,
            sort_order=2,
            is_active=True,
        )
        self.cat_battery = ScrapCategory.objects.create(
            name='Lead Battery',
            description='Car and inverter batteries',
            base_price_per_kg=Decimal('750.00'),
            unit=ScrapCategory.Unit.UNIT,
            sort_order=3,
            is_active=True,
        )
        self.cat_inactive = ScrapCategory.objects.create(
            name='Antique Furniture',
            description='Old wooden furniture',
            base_price_per_kg=Decimal('100.00'),
            unit=ScrapCategory.Unit.UNIT,
            sort_order=4,
            is_active=False,
        )

    def test_public_and_authenticated_catalog_list(self):
        # Public catalog without auth
        res_pub = self.client.get('/api/v1/catalog/public-categories/')
        self.assertEqual(res_pub.status_code, status.HTTP_200_OK)
        self.assertIn('results', res_pub.data)
        self.assertEqual(res_pub.data['count'], 3)  # inactive excluded

        # Authenticated catalog
        self.client.force_authenticate(user=self.user)
        res_auth = self.client.get('/api/v1/catalog/categories/')
        self.assertEqual(res_auth.status_code, status.HTTP_200_OK)
        self.assertEqual(res_auth.data['count'], 3)

    def test_catalog_filtering_search_and_ordering(self):
        # Search query
        res_search = self.client.get('/api/v1/catalog/public-categories/?search=paper')
        self.assertEqual(res_search.status_code, status.HTTP_200_OK)
        self.assertEqual(res_search.data['count'], 1)
        self.assertEqual(res_search.data['results'][0]['name'], 'Newspaper')

        # Unit filter
        res_unit = self.client.get('/api/v1/catalog/public-categories/?unit=unit')
        self.assertEqual(res_unit.status_code, status.HTTP_200_OK)
        self.assertEqual(res_unit.data['count'], 1)
        self.assertEqual(res_unit.data['results'][0]['name'], 'Lead Battery')

        # Price ascending ordering
        res_asc = self.client.get('/api/v1/catalog/public-categories/?ordering=price-asc')
        self.assertEqual(res_asc.status_code, status.HTTP_200_OK)
        prices = [Decimal(str(item['base_price_per_kg'])) for item in res_asc.data['results']]
        self.assertEqual(prices, sorted(prices))
