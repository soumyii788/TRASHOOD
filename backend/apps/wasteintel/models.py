"""
wasteintel app – Configurable material rates and AI-analyzed waste submissions.
"""
import uuid
from decimal import Decimal
from django.conf import settings
from django.db import models


class WasteCategory(models.TextChoices):
    PLASTIC = 'plastic', 'Plastic'
    PAPER = 'paper', 'Paper'
    CARDBOARD = 'cardboard', 'Cardboard'
    METAL = 'metal', 'Metal'
    GLASS = 'glass', 'Glass'
    EWASTE = 'e-waste', 'E-Waste'
    ORGANIC = 'organic', 'Organic Waste'
    TEXTILES = 'textiles', 'Textiles'
    OTHER = 'other', 'Other / Mixed'


class WasteUnit(models.TextChoices):
    KG = 'kg', 'kg'
    UNIT = 'unit', 'unit'
    LITRE = 'litre', 'litre'


class LanguageCode(models.TextChoices):
    ENGLISH = 'en', 'English'
    HINDI = 'hi', 'Hindi'
    HINGLISH = 'hinglish', 'Hinglish'


class AnalysisMode(models.TextChoices):
    AI_VISION = 'AI_VISION', 'Live AI Vision'
    DEMO_FALLBACK = 'DEMO_FALLBACK', 'Demo Fallback'


class MaterialRate(models.Model):
    """
    Admin-configurable buyback rate & guidance defaults per waste material.
    Linked optionally to catalog.ScrapCategory so pickups and catalog stay aligned.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    material_key = models.CharField(max_length=32, choices=WasteCategory.choices, unique=True)
    display_name = models.CharField(max_length=80)
    scrap_category = models.ForeignKey(
        'catalog.ScrapCategory',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='material_rates',
    )
    rate_per_unit = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal('0.00'))
    unit = models.CharField(max_length=10, choices=WasteUnit.choices, default=WasteUnit.KG)
    is_recyclable = models.BooleanField(default=True)
    default_segregation_tip = models.TextField(blank=True)
    default_reuse_tip = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='updated_material_rates',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['material_key']
        indexes = [
            models.Index(fields=['material_key', 'is_active'], name='wi_rate_key_active_idx'),
        ]

    def __str__(self):
        return f"{self.display_name} (₹{self.rate_per_unit}/{self.unit})"


class WasteSubmission(models.Model):
    """
    Stores an uploaded waste image, AI/fallback identification, segregation guidance,
    smart valuation breakdown, and optional one-to-one pickup linkage.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    customer = models.ForeignKey(
        'customers.CustomerProfile',
        on_delete=models.CASCADE,
        related_name='waste_submissions',
    )
    image = models.ImageField(upload_to='waste_submissions/%Y/%m/')
    image_filename = models.CharField(max_length=255, blank=True)
    language = models.CharField(max_length=16, choices=LanguageCode.choices, default=LanguageCode.ENGLISH)
    user_notes = models.TextField(blank=True)

    submitted_quantity = models.DecimalField(max_digits=8, decimal_places=3)
    submitted_unit = models.CharField(max_length=10, choices=WasteUnit.choices, default=WasteUnit.KG)

    # AI Identification & Guidance
    predicted_category = models.CharField(max_length=32, choices=WasteCategory.choices)
    confidence_score = models.DecimalField(max_digits=4, decimal_places=3, default=Decimal('0.000'))
    is_uncertain = models.BooleanField(default=False)
    uncertainty_explanation = models.TextField(blank=True)
    segregation_guidance = models.TextField(blank=True)
    disposal_method = models.TextField(blank=True)
    reuse_opportunities = models.JSONField(default=list, blank=True)
    analysis_summary = models.TextField(blank=True)

    analysis_mode = models.CharField(
        max_length=20,
        choices=AnalysisMode.choices,
        default=AnalysisMode.DEMO_FALLBACK,
    )
    provider_name = models.CharField(max_length=64, blank=True)
    is_ai_fallback = models.BooleanField(default=True)
    provider_notice = models.CharField(max_length=255, blank=True)
    raw_ai_metadata = models.JSONField(default=dict, blank=True)

    # Smart Valuation Breakdown
    material_rate = models.ForeignKey(
        MaterialRate,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='submissions',
    )
    applied_rate = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal('0.00'))
    applied_unit = models.CharField(max_length=10, choices=WasteUnit.choices, default=WasteUnit.KG)
    estimated_value = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    valuation_disclaimer = models.CharField(max_length=255, blank=True)

    # Pickup Intelligence link (1 submission -> at most 1 pickup)
    pickup = models.OneToOneField(
        'pickups.PickupRequest',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='waste_submission',
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['customer', '-created_at'], name='wi_sub_cust_created_idx'),
            models.Index(fields=['predicted_category'], name='wi_sub_category_idx'),
            models.Index(fields=['analysis_mode'], name='wi_sub_mode_idx'),
        ]

    def __str__(self):
        return f"Submission {self.id} ({self.predicted_category}, {self.submitted_quantity}{self.submitted_unit})"
