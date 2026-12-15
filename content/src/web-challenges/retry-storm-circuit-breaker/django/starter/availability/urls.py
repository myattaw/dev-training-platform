from django.urls import path

from . import diagnostics, views

urlpatterns = [
    path("products/<str:sku>/availability", views.AvailabilityView.as_view()),
    path("_diagnostics/reset", diagnostics.ResetView.as_view()),
    path("_diagnostics/inventory", diagnostics.InventoryScriptView.as_view()),
    path("_diagnostics/clock/advance", diagnostics.AdvanceClockView.as_view()),
    path("_diagnostics/inventory-calls", diagnostics.InventoryCallsView.as_view()),
    path("_diagnostics/circuit", diagnostics.CircuitView.as_view()),
    path("_diagnostics/backoff-check", diagnostics.BackoffCheckView.as_view()),
    path("_diagnostics/half-open-race", diagnostics.HalfOpenRaceView.as_view()),
]
