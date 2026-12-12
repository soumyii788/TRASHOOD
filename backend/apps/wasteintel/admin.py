from django.contrib import admin
from .models import MaterialRate, WasteSubmission


@admin.register(MaterialRate)
class MaterialRateAdmin(admin.ModelAdmin):
    list_display = [
        'material_key', 'display_name', 'rate_per_unit', 'unit',
        'is_recyclable', 'is_active', 'scrap_category', 'updated_at',
    ]
    list_editable = ['rate_per_unit', 'unit', 'is_recyclable', 'is_active']
    search_fields = ['material_key', 'display_name']


@admin.register(WasteSubmission)
class WasteSubmissionAdmin(admin.ModelAdmin):
    list_display = [
        'id', 'customer', 'predicted_category', 'confidence_score',
        'submitted_quantity', 'submitted_unit', 'estimated_value',
        'analysis_mode', 'pickup', 'created_at',
    ]
    list_filter = ['predicted_category', 'analysis_mode', 'is_uncertain', 'language']
    search_fields = ['id', 'customer__user__phone_number', 'user_notes']
    readonly_fields = ['created_at', 'updated_at']
