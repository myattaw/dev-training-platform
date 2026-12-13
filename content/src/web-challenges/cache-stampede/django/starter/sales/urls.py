from django.urls import path

from . import diagnostics, views

urlpatterns = [
    path("reports/<str:region>", views.ReportView.as_view()),
    path("_diagnostics/computations/last-request", diagnostics.LastRequestView.as_view()),
    path("_diagnostics/load", diagnostics.LoadView.as_view()),
    path("_diagnostics/clock/advance", diagnostics.ClockAdvanceView.as_view()),
    path("_diagnostics/fail-next-computation", diagnostics.FailNextComputationView.as_view()),
]
