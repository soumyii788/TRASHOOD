"""
Smart Waste Valuation service using admin-configurable MaterialRate entries.
"""
from decimal import Decimal
from apps.wasteintel.models import LanguageCode, MaterialRate, WasteCategory
from apps.wasteintel.services.defaults import DISCLAIMERS, ensure_default_material_rates


def estimate_waste_value(*, category_key, quantity, unit, language=LanguageCode.ENGLISH):
    """
    Calculate estimated recyclable value from configurable MaterialRate.
    Returns rate, quantity, unit, estimated_value, and an explicit non-guarantee disclaimer.
    """
    if not MaterialRate.objects.exists():
        ensure_default_material_rates()

    rate_obj = (
        MaterialRate.objects.select_related('scrap_category')
        .filter(material_key=category_key, is_active=True)
        .first()
    )
    if rate_obj is None:
        rate_obj = (
            MaterialRate.objects.select_related('scrap_category')
            .filter(material_key=WasteCategory.OTHER)
            .first()
        )

    qty = Decimal(str(quantity or 0))
    applied_rate = rate_obj.rate_per_unit if rate_obj else Decimal('0.00')
    applied_unit = rate_obj.unit if rate_obj else unit
    estimated_value = (qty * applied_rate).quantize(Decimal('0.01'))

    disclaimer = DISCLAIMERS.get(language, DISCLAIMERS[LanguageCode.ENGLISH])
    if rate_obj and not rate_obj.is_recyclable:
        non_recyclable_notes = {
            LanguageCode.ENGLISH: 'This material is non-scrap/organic and has ₹0.00 buyback rate; composting is recommended. Estimate is not a guaranteed selling price.',
            LanguageCode.HINDI: 'यह जैविक/कम्पोस्ट योग्य कचरा है जिसका बिक्री मूल्य ₹0.00 है; खाद बनाना बेहतर है। यह गारंटीड मूल्य नहीं है।',
            LanguageCode.HINGLISH: 'Yeh organic waste hai jiska buyback rate ₹0.00 hai; composting recommended hai. Estimate guaranteed price nahi hai.',
        }
        disclaimer = non_recyclable_notes.get(language, non_recyclable_notes[LanguageCode.ENGLISH])
    elif unit != applied_unit:
        disclaimer = f"{disclaimer} (Configured rate unit is '{applied_unit}'; submitted unit was '{unit}'.)"

    return {
        'material_rate': rate_obj,
        'applied_rate': applied_rate,
        'applied_unit': applied_unit,
        'submitted_quantity': qty,
        'submitted_unit': unit,
        'estimated_value': estimated_value,
        'valuation_disclaimer': disclaimer,
    }
