"""
Orchestration workflows for WasteIntel AI submissions and submission-to-pickup conversion.
"""
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.catalog.models import ScrapCategory
from apps.pickups.services import create_pickup
from apps.wasteintel.models import LanguageCode, WasteCategory, WasteSubmission
from apps.wasteintel.services.defaults import ensure_default_material_rates
from apps.wasteintel.services.valuation import estimate_waste_value
from apps.wasteintel.services.vision import analyze_waste_image, validate_waste_image


@transaction.atomic
def create_waste_submission(*, customer, image_file, quantity, unit, language=LanguageCode.ENGLISH, user_notes=''):
    """
    Validate image upload, run AI/fallback identification, compute smart valuation,
    and persist a WasteSubmission record.
    """
    ensure_default_material_rates()
    image_bytes, mime_type, image_meta = validate_waste_image(image_file)
    filename = getattr(image_file, 'name', '') or ''

    ai_result = analyze_waste_image(
        image_bytes=image_bytes,
        mime_type=mime_type,
        image_meta=image_meta,
        filename=filename,
        user_notes=user_notes,
        language=language,
    )

    valuation = estimate_waste_value(
        category_key=ai_result['predicted_category'],
        quantity=quantity,
        unit=unit,
        language=language,
    )

    submission = WasteSubmission.objects.create(
        customer=customer,
        image=image_file,
        image_filename=filename[:255],
        language=language,
        user_notes=user_notes or '',
        submitted_quantity=valuation['submitted_quantity'],
        submitted_unit=valuation['submitted_unit'],
        predicted_category=ai_result['predicted_category'],
        confidence_score=ai_result['confidence_score'],
        is_uncertain=ai_result['is_uncertain'],
        uncertainty_explanation=ai_result['uncertainty_explanation'],
        segregation_guidance=ai_result['segregation_guidance'],
        disposal_method=ai_result['disposal_method'],
        reuse_opportunities=ai_result['reuse_opportunities'],
        analysis_summary=ai_result['analysis_summary'],
        analysis_mode=ai_result['analysis_mode'],
        provider_name=ai_result['provider_name'],
        is_ai_fallback=ai_result['is_ai_fallback'],
        provider_notice=ai_result['provider_notice'],
        raw_ai_metadata=ai_result['raw_ai_metadata'],
        material_rate=valuation['material_rate'],
        applied_rate=valuation['applied_rate'],
        applied_unit=valuation['applied_unit'],
        estimated_value=valuation['estimated_value'],
        valuation_disclaimer=valuation['valuation_disclaimer'],
    )
    return submission


@transaction.atomic
def create_pickup_from_submission(*, submission_id, customer, pickup_address, scheduled_time, notes=''):
    """
    Atomically convert a WasteSubmission into a PickupRequest, preventing duplicate pickups
    for the same submission via select_for_update().
    """
    submission = (
        WasteSubmission.objects.select_for_update()
        .select_related('material_rate__scrap_category', 'pickup')
        .get(pk=submission_id)
    )
    if submission.customer_id != customer.id:
        raise ValidationError({'detail': 'You cannot request a pickup for another customer submission.'})

    if submission.pickup_id is not None:
        raise ValidationError({'detail': 'A pickup request has already been created for this waste submission.'})

    if not pickup_address:
        raise ValidationError({'pickup_address': 'A pickup address is required.'})

    ensure_default_material_rates()
    rate_obj = submission.material_rate
    category = rate_obj.scrap_category if rate_obj else None

    if category is None or not category.is_active:
        # Ensure we attach an active ScrapCategory for pickup line-item & weighing
        category = ScrapCategory.objects.filter(is_active=True, name__icontains=submission.predicted_category).first()
        if category is None:
            category, _ = ScrapCategory.objects.get_or_create(
                name='Mixed Recyclables',
                defaults={
                    'description': 'Recyclables submitted via WasteIntel AI',
                    'base_price_per_kg': submission.applied_rate,
                    'unit': submission.applied_unit,
                    'is_active': True,
                },
            )
            if not category.is_active:
                category.is_active = True
                category.save(update_fields=['is_active'])

    merged_notes = notes.strip() if notes else ''
    ai_tag = f'[WasteIntel AI: {submission.predicted_category} | est. {submission.submitted_quantity} {submission.submitted_unit}]'
    full_notes = f'{ai_tag} {merged_notes}'.strip()

    items = [{
        'category': category.id,
        'estimated_weight_kg': submission.submitted_quantity,
    }]

    pickup = create_pickup(
        customer=customer,
        pickup_address=pickup_address,
        scheduled_time=scheduled_time,
        notes=full_notes,
        items=items,
    )

    submission.pickup = pickup
    submission.save(update_fields=['pickup', 'updated_at'])
    return submission, pickup
