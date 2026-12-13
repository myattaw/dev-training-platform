from django.urls import path

from . import diagnostics, views

urlpatterns = [
    path("shipping-quotes", views.ShippingQuoteView.as_view()),
    path("_diagnostics/carrier-mode", diagnostics.CarrierModeView.as_view()),
    path("_diagnostics/last-quote", diagnostics.LastQuoteView.as_view()),
    path("_diagnostics/connect-check", diagnostics.ConnectCheckView.as_view()),
]
