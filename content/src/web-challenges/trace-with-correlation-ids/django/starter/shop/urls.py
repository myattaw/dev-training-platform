from django.urls import path

from . import diagnostics, payment_service, views

urlpatterns = [
    path("api/checkout", views.CheckoutView.as_view()),
    path("payment-service/charges", payment_service.ChargeView.as_view()),
    path("api/_diagnostics/logs", diagnostics.LogsView.as_view()),
    path("api/_diagnostics/last-request", diagnostics.LastRequestView.as_view()),
    path("api/_diagnostics/payment-calls/last", diagnostics.LastPaymentCallView.as_view()),
]
