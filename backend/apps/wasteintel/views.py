from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.customers.models import CustomerProfile
from apps.pickups.serializers import PickupRequestSerializer
from common.permissions import IsAdmin, IsCustomer

from .models import MaterialRate, WasteSubmission
from .serializers import (
    AnalyzeWasteInputSerializer,
    MaterialRateSerializer,
    SubmissionPickupRequestSerializer,
    WasteSubmissionSerializer,
)
from .services.analytics import build_platform_analytics
from .services.defaults import ensure_default_material_rates
from .services.workflow import create_pickup_from_submission, create_waste_submission


def _submission_qs():
    return WasteSubmission.objects.select_related(
        'customer__user', 'material_rate__scrap_category', 'pickup'
    ).prefetch_related('pickup__items__category')


class MaterialRateListView(generics.ListAPIView):
    """GET /api/v1/wasteintel/rates/ – List configurable material rates."""
    serializer_class = MaterialRateSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        if not MaterialRate.objects.exists():
            ensure_default_material_rates()
        qs = MaterialRate.objects.select_related('scrap_category').all()
        if not (self.request.user.role == 'ADMIN' or self.request.user.is_staff):
            qs = qs.filter(is_active=True)
        return qs


class MaterialRateUpdateView(generics.RetrieveUpdateAPIView):
    """GET/PATCH /api/v1/wasteintel/rates/<id>/ – Admin-only rate configuration."""
    queryset = MaterialRate.objects.select_related('scrap_category').all()
    serializer_class = MaterialRateSerializer
    permission_classes = [IsAuthenticated, IsAdmin]

    def perform_update(self, serializer):
        rate = serializer.save(updated_by=self.request.user)
        # Keep linked catalog ScrapCategory price & unit aligned
        if rate.scrap_category_id:
            cat = rate.scrap_category
            cat.base_price_per_kg = rate.rate_per_unit
            cat.unit = rate.unit
            cat.save(update_fields=['base_price_per_kg', 'unit', 'updated_at'])


class AnalyzeWasteView(APIView):
    """
    POST /api/v1/wasteintel/analyze/
    Upload waste image + quantity/unit/language -> AI/Fallback classification,
    segregation guidance, reuse opportunities, and smart valuation.
    """
    permission_classes = [IsAuthenticated, IsCustomer]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        serializer = AnalyzeWasteInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        profile, _ = CustomerProfile.objects.get_or_create(user=request.user)
        submission = create_waste_submission(
            customer=profile,
            image_file=serializer.validated_data['image'],
            quantity=serializer.validated_data['quantity'],
            unit=serializer.validated_data['unit'],
            language=serializer.validated_data['language'],
            user_notes=serializer.validated_data.get('user_notes', ''),
        )
        submission = _submission_qs().get(pk=submission.pk)
        return Response(
            WasteSubmissionSerializer(submission, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class WasteSubmissionListView(generics.ListAPIView):
    """GET /api/v1/wasteintel/submissions/ – Customer submission history (or all for Admin)."""
    serializer_class = WasteSubmissionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'ADMIN' or user.is_staff:
            return _submission_qs()
        if user.role == 'CUSTOMER':
            profile, _ = CustomerProfile.objects.get_or_create(user=user)
            return _submission_qs().filter(customer=profile)
        if user.role == 'COLLECTOR' and hasattr(user, 'collector_profile'):
            return _submission_qs().filter(pickup__assigned_collector=user.collector_profile)
        return WasteSubmission.objects.none()


class WasteSubmissionDetailView(APIView):
    """GET /api/v1/wasteintel/submissions/<id>/"""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        submission = get_object_or_404(_submission_qs(), pk=pk)
        user = request.user
        is_owner = hasattr(user, 'customer_profile') and submission.customer_id == user.customer_profile.id
        is_assigned_collector = (
            submission.pickup_id
            and hasattr(user, 'collector_profile')
            and submission.pickup.assigned_collector_id == user.collector_profile.id
        )
        is_admin = user.role == 'ADMIN' or user.is_staff
        if not (is_owner or is_assigned_collector or is_admin):
            raise PermissionDenied('You do not have permission to view this submission.')
        return Response(WasteSubmissionSerializer(submission, context={'request': request}).data)


class SubmissionRequestPickupView(APIView):
    """
    POST /api/v1/wasteintel/submissions/<id>/request-pickup/
    Convert an analyzed waste submission into a PickupRequest (prevents duplicate pickups).
    """
    permission_classes = [IsAuthenticated, IsCustomer]
    parser_classes = [JSONParser, FormParser]

    def post(self, request, pk):
        profile, _ = CustomerProfile.objects.get_or_create(user=request.user)
        submission = get_object_or_404(_submission_qs(), pk=pk)
        if submission.customer_id != profile.id:
            raise PermissionDenied('You cannot request a pickup for another customer submission.')

        serializer = SubmissionPickupRequestSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        submission, pickup = create_pickup_from_submission(
            submission_id=submission.id,
            customer=profile,
            pickup_address=serializer.validated_data['pickup_address'],
            scheduled_time=serializer.validated_data['scheduled_time'],
            notes=serializer.validated_data.get('notes', ''),
        )
        submission = _submission_qs().get(pk=submission.pk)
        return Response(
            {
                'submission': WasteSubmissionSerializer(submission, context={'request': request}).data,
                'pickup': PickupRequestSerializer(pickup, context={'request': request}).data,
            },
            status=status.HTTP_201_CREATED,
        )


class WasteAnalyticsView(APIView):
    """
    GET /api/v1/wasteintel/analytics/
    Database-backed sustainability & operations analytics (live DB only).
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        data = build_platform_analytics()
        is_admin = request.user.role == 'ADMIN' or request.user.is_staff
        if not is_admin:
            # Redact raw phone/email identifiers for non-admin viewers
            for row in data['collector_activity']['collectors']:
                row['identifier'] = f"Collector #{row['collector_id']}"
        return Response(data)
