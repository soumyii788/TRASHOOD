from decimal import Decimal
from django.utils import timezone
from rest_framework import serializers

from apps.customers.models import Address
from apps.pickups.serializers import PickupRequestSerializer
from .models import LanguageCode, MaterialRate, WasteSubmission, WasteUnit


class MaterialRateSerializer(serializers.ModelSerializer):
    scrap_category_name = serializers.CharField(source='scrap_category.name', read_only=True)

    class Meta:
        model = MaterialRate
        fields = [
            'id', 'material_key', 'display_name', 'scrap_category', 'scrap_category_name',
            'rate_per_unit', 'unit', 'is_recyclable', 'default_segregation_tip',
            'default_reuse_tip', 'is_active', 'updated_at',
        ]
        read_only_fields = ['id', 'material_key', 'scrap_category', 'scrap_category_name', 'updated_at']

    def validate_rate_per_unit(self, value):
        if value < Decimal('0.00'):
            raise serializers.ValidationError('Rate cannot be negative.')
        return value


class AnalyzeWasteInputSerializer(serializers.Serializer):
    image = serializers.ImageField()
    quantity = serializers.DecimalField(
        max_digits=8,
        decimal_places=3,
        min_value=Decimal('0.001'),
    )
    unit = serializers.ChoiceField(choices=WasteUnit.choices, default=WasteUnit.KG)
    language = serializers.ChoiceField(choices=LanguageCode.choices, default=LanguageCode.ENGLISH)
    user_notes = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')


class WasteSubmissionSerializer(serializers.ModelSerializer):
    customer_type = serializers.CharField(source='customer.customer_type', read_only=True)
    business_name = serializers.CharField(source='customer.business_name', read_only=True)
    valuation_breakdown = serializers.SerializerMethodField()
    pickup_detail = serializers.SerializerMethodField()

    class Meta:
        model = WasteSubmission
        fields = [
            'id', 'customer', 'customer_type', 'business_name',
            'image', 'image_filename', 'language', 'user_notes',
            'submitted_quantity', 'submitted_unit',
            'predicted_category', 'confidence_score', 'is_uncertain',
            'uncertainty_explanation', 'segregation_guidance', 'disposal_method',
            'reuse_opportunities', 'analysis_summary',
            'analysis_mode', 'provider_name', 'is_ai_fallback', 'provider_notice',
            'applied_rate', 'applied_unit', 'estimated_value', 'valuation_disclaimer',
            'valuation_breakdown',
            'pickup', 'pickup_detail',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def get_valuation_breakdown(self, obj):
        return {
            'rate': str(obj.applied_rate),
            'rate_unit': obj.applied_unit,
            'quantity': str(obj.submitted_quantity),
            'quantity_unit': obj.submitted_unit,
            'estimated_value': str(obj.estimated_value),
            'currency': 'INR',
            'is_guaranteed_price': False,
            'disclaimer': obj.valuation_disclaimer,
        }

    def get_pickup_detail(self, obj):
        if not obj.pickup_id:
            return None
        pickup = obj.pickup
        actual_weight = sum(
            (item.actual_weight_kg or Decimal('0.000')) for item in pickup.items.all()
        )
        return {
            'id': str(pickup.id),
            'status': pickup.status,
            'scheduled_time': pickup.scheduled_time,
            'estimated_payout': str(pickup.estimated_payout),
            'total_payout': str(pickup.total_payout),
            'actual_collected_weight_kg': str(actual_weight),
            'assigned_collector_id': pickup.assigned_collector_id,
        }


class SubmissionPickupRequestSerializer(serializers.Serializer):
    pickup_address = serializers.PrimaryKeyRelatedField(queryset=Address.objects.all())
    scheduled_time = serializers.DateTimeField()
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')

    def validate_pickup_address(self, value):
        request = self.context.get('request')
        if request:
            profile = getattr(request.user, 'customer_profile', None)
            if profile and value.customer_id != profile.id:
                raise serializers.ValidationError('Address does not belong to this customer.')
        return value

    def validate_scheduled_time(self, value):
        if value < timezone.now():
            raise serializers.ValidationError('Scheduled time must be in the future.')
        return value
