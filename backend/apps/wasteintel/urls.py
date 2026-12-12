from django.urls import path
from .views import (
    AnalyzeWasteView,
    MaterialRateListView,
    MaterialRateUpdateView,
    SubmissionRequestPickupView,
    WasteAnalyticsView,
    WasteSubmissionDetailView,
    WasteSubmissionListView,
)

urlpatterns = [
    path('rates/', MaterialRateListView.as_view(), name='wasteintel-rates'),
    path('rates/<uuid:pk>/', MaterialRateUpdateView.as_view(), name='wasteintel-rate-detail'),
    path('analyze/', AnalyzeWasteView.as_view(), name='wasteintel-analyze'),
    path('submissions/', WasteSubmissionListView.as_view(), name='wasteintel-submissions'),
    path('submissions/<uuid:pk>/', WasteSubmissionDetailView.as_view(), name='wasteintel-submission-detail'),
    path(
        'submissions/<uuid:pk>/request-pickup/',
        SubmissionRequestPickupView.as_view(),
        name='wasteintel-submission-pickup',
    ),
    path('analytics/', WasteAnalyticsView.as_view(), name='wasteintel-analytics'),
]
