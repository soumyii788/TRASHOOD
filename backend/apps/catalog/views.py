from django.db.models import Q
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated, AllowAny
from common.pagination import CatalogPagination
from .models import ScrapCategory
from .serializers import ScrapCategorySerializer


def _filter_catalog_qs(request):
    qs = ScrapCategory.objects.filter(is_active=True)
    search = request.query_params.get('search') or request.query_params.get('q')
    unit = request.query_params.get('unit')
    ordering = request.query_params.get('ordering')

    if search:
        s = search.strip()
        qs = qs.filter(Q(name__icontains=s) | Q(description__icontains=s) | Q(accepted_items__icontains=s))
    if unit and unit.lower() != 'all':
        qs = qs.filter(unit=unit.lower())
    if ordering:
        if ordering in {'price-asc', 'price_asc'}:
            qs = qs.order_by('base_price_per_kg', 'name')
        elif ordering in {'price-desc', 'price_desc'}:
            qs = qs.order_by('-base_price_per_kg', 'name')
        elif ordering == 'name':
            qs = qs.order_by('name')
    return qs


class ScrapCategoryListView(generics.ListAPIView):
    """GET /api/v1/catalog/categories/ – Sync latest prices (authenticated). Optional ?search=, ?unit=, ?ordering="""
    serializer_class = ScrapCategorySerializer
    permission_classes = [IsAuthenticated]
    pagination_class = CatalogPagination

    def get_queryset(self):
        return _filter_catalog_qs(self.request)


class PublicScrapCategoryListView(generics.ListAPIView):
    """GET /api/v1/catalog/public-categories/ – Price list for unauthenticated visitors. Optional ?search=, ?unit=, ?ordering="""
    serializer_class = ScrapCategorySerializer
    permission_classes = [AllowAny]
    pagination_class = CatalogPagination

    def get_queryset(self):
        return _filter_catalog_qs(self.request)


class ScrapCategoryDetailView(generics.RetrieveAPIView):
    """GET /api/v1/catalog/categories/<id>/"""
    queryset = ScrapCategory.objects.filter(is_active=True)
    serializer_class = ScrapCategorySerializer
    permission_classes = [AllowAny]
