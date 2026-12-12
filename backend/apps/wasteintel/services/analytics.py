"""
Database-backed Waste Analytics service.
Strictly computes metrics from live platform database tables only
(kept separate from external research datasets and synthetic demo data).
"""
from decimal import Decimal
from django.db.models import Count, Sum, Q, DecimalField
from django.db.models.functions import Coalesce

from apps.accounts.models import CollectorProfile
from apps.customers.models import CustomerProfile
from apps.pickups.models import PickupItem, PickupRequest
from apps.wasteintel.models import MaterialRate, WasteSubmission


def _dec(val):
    if val is None:
        return Decimal('0.00')
    return Decimal(str(val)).quantize(Decimal('0.01'))


def _qty(val):
    if val is None:
        return Decimal('0.000')
    return Decimal(str(val)).quantize(Decimal('0.001'))


def build_platform_analytics():
    """
    Compute live WasteIntel + Pickup analytics directly from Django ORM models.
    """
    sub_totals = WasteSubmission.objects.aggregate(
        total_submissions=Count('id'),
        total_submitted_quantity=Coalesce(Sum('submitted_quantity'), Decimal('0.000'), output_field=DecimalField()),
        total_estimated_value=Coalesce(Sum('estimated_value'), Decimal('0.00'), output_field=DecimalField()),
        ai_vision_count=Count('id', filter=Q(is_ai_fallback=False)),
        demo_fallback_count=Count('id', filter=Q(is_ai_fallback=True)),
        uncertain_count=Count('id', filter=Q(is_uncertain=True)),
    )

    pending_statuses = [
        PickupRequest.Status.REQUESTED,
        PickupRequest.Status.ASSIGNED,
        PickupRequest.Status.ON_THE_WAY,
        PickupRequest.Status.ARRIVED,
        PickupRequest.Status.WEIGHING,
    ]

    pickup_totals = PickupRequest.objects.aggregate(
        total_pickups=Count('id'),
        pending_pickups=Count('id', filter=Q(status__in=pending_statuses)),
        completed_pickups=Count('id', filter=Q(status=PickupRequest.Status.COMPLETED)),
        cancelled_pickups=Count('id', filter=Q(status=PickupRequest.Status.CANCELLED)),
        total_estimated_payout=Coalesce(Sum('estimated_payout'), Decimal('0.00'), output_field=DecimalField()),
        total_settled_payout=Coalesce(
            Sum('total_payout', filter=Q(status=PickupRequest.Status.COMPLETED)),
            Decimal('0.00'),
            output_field=DecimalField(),
        ),
    )

    collected_totals = PickupItem.objects.filter(
        pickup__status=PickupRequest.Status.COMPLETED
    ).aggregate(
        total_collected_weight_kg=Coalesce(Sum('actual_weight_kg'), Decimal('0.000'), output_field=DecimalField()),
    )

    # Waste submitted by category
    by_category_rows = (
        WasteSubmission.objects.values('predicted_category')
        .annotate(
            submission_count=Count('id'),
            submitted_quantity=Coalesce(Sum('submitted_quantity'), Decimal('0.000'), output_field=DecimalField()),
            estimated_value=Coalesce(Sum('estimated_value'), Decimal('0.00'), output_field=DecimalField()),
            collected_weight_kg=Coalesce(
                Sum(
                    'pickup__items__actual_weight_kg',
                    filter=Q(pickup__status=PickupRequest.Status.COMPLETED),
                ),
                Decimal('0.000'),
                output_field=DecimalField(),
            ),
        )
        .order_by('-submission_count', 'predicted_category')
    )

    waste_by_category = [
        {
            'category': row['predicted_category'],
            'submission_count': row['submission_count'],
            'submitted_quantity': str(_qty(row['submitted_quantity'])),
            'estimated_value': str(_dec(row['estimated_value'])),
            'collected_weight_kg': str(_qty(row['collected_weight_kg'])),
        }
        for row in by_category_rows
    ]

    # Recyclable vs non-recyclable distribution
    recyclable_map = dict(MaterialRate.objects.values_list('material_key', 'is_recyclable'))
    recyclable_count = 0
    recyclable_qty = Decimal('0.000')
    non_recyclable_count = 0
    non_recyclable_qty = Decimal('0.000')

    for row in by_category_rows:
        cat = row['predicted_category']
        is_recyc = recyclable_map.get(cat, cat != 'organic')
        if is_recyc:
            recyclable_count += row['submission_count']
            recyclable_qty += Decimal(str(row['submitted_quantity'] or 0))
        else:
            non_recyclable_count += row['submission_count']
            non_recyclable_qty += Decimal(str(row['submitted_quantity'] or 0))

    # Household vs Business participation
    participation_rows = []
    for ctype, label in CustomerProfile.CustomerType.choices:
        cust_count = CustomerProfile.objects.filter(customer_type=ctype).count()
        sub_agg = WasteSubmission.objects.filter(customer__customer_type=ctype).aggregate(
            submissions=Count('id'),
            submitted_quantity=Coalesce(Sum('submitted_quantity'), Decimal('0.000'), output_field=DecimalField()),
            estimated_value=Coalesce(Sum('estimated_value'), Decimal('0.00'), output_field=DecimalField()),
        )
        pickup_agg = PickupRequest.objects.filter(customer__customer_type=ctype).aggregate(
            pickups=Count('id'),
            completed_pickups=Count('id', filter=Q(status=PickupRequest.Status.COMPLETED)),
            settled_payout=Coalesce(
                Sum('total_payout', filter=Q(status=PickupRequest.Status.COMPLETED)),
                Decimal('0.00'),
                output_field=DecimalField(),
            ),
        )
        participation_rows.append({
            'customer_type': ctype,
            'label': label,
            'customer_count': cust_count,
            'submissions_count': sub_agg['submissions'],
            'submitted_quantity': str(_qty(sub_agg['submitted_quantity'])),
            'estimated_value': str(_dec(sub_agg['estimated_value'])),
            'pickups_count': pickup_agg['pickups'],
            'completed_pickups_count': pickup_agg['completed_pickups'],
            'settled_payout': str(_dec(pickup_agg['settled_payout'])),
        })

    # Collector activity
    collector_profiles = CollectorProfile.objects.select_related('user').annotate(
        accepted_jobs=Count('assigned_pickups'),
        completed_jobs=Count('assigned_pickups', filter=Q(assigned_pickups__status=PickupRequest.Status.COMPLETED)),
        active_jobs=Count(
            'assigned_pickups',
            filter=Q(assigned_pickups__status__in=[
                PickupRequest.Status.ASSIGNED,
                PickupRequest.Status.ON_THE_WAY,
                PickupRequest.Status.ARRIVED,
                PickupRequest.Status.WEIGHING,
            ]),
        ),
        collected_weight_kg=Coalesce(
            Sum(
                'assigned_pickups__items__actual_weight_kg',
                filter=Q(assigned_pickups__status=PickupRequest.Status.COMPLETED),
            ),
            Decimal('0.000'),
            output_field=DecimalField(),
        ),
    ).order_by('-completed_jobs', '-accepted_jobs')

    collector_activity = [
        {
            'collector_id': c.id,
            'identifier': c.user.login_identifier,
            'vehicle_type': c.vehicle_type,
            'kyc_status': c.kyc_status,
            'is_available': c.is_available,
            'accepted_jobs': c.accepted_jobs,
            'completed_jobs': c.completed_jobs,
            'active_jobs': c.active_jobs,
            'collected_weight_kg': str(_qty(c.collected_weight_kg)),
        }
        for c in collector_profiles
    ]

    return {
        'data_scope': 'LIVE_PLATFORM_DB',
        'research_data_included': False,
        'summary': {
            'total_submissions': sub_totals['total_submissions'],
            'total_submitted_quantity': str(_qty(sub_totals['total_submitted_quantity'])),
            'total_estimated_recyclable_value': str(_dec(sub_totals['total_estimated_value'])),
            'ai_vision_analyses': sub_totals['ai_vision_count'],
            'demo_fallback_analyses': sub_totals['demo_fallback_count'],
            'uncertain_analyses': sub_totals['uncertain_count'],
            'total_pickups': pickup_totals['total_pickups'],
            'pending_pickups': pickup_totals['pending_pickups'],
            'completed_pickups': pickup_totals['completed_pickups'],
            'cancelled_pickups': pickup_totals['cancelled_pickups'],
            'total_collected_weight_kg': str(_qty(collected_totals['total_collected_weight_kg'])),
            'total_settled_payout': str(_dec(pickup_totals['total_settled_payout'])),
        },
        'waste_by_category': waste_by_category,
        'recyclable_distribution': {
            'recyclable': {
                'submission_count': recyclable_count,
                'submitted_quantity': str(_qty(recyclable_qty)),
            },
            'non_recyclable_or_organic': {
                'submission_count': non_recyclable_count,
                'submitted_quantity': str(_qty(non_recyclable_qty)),
            },
        },
        'participation_breakdown': participation_rows,
        'collector_activity': {
            'total_collectors': len(collector_activity),
            'available_collectors': sum(1 for c in collector_activity if c['is_available']),
            'collectors': collector_activity,
        },
        'research_integration_status': {
            'kaggle_datasets': 'NOT_INTEGRATED_YET (see DATA_SOURCES.md)',
            'indian_municipal_stats': 'NOT_INTEGRATED_YET (see DATA_SOURCES.md)',
            'waste_generation_prediction': 'PLANNED_MODULAR_HOOK',
        },
    }
