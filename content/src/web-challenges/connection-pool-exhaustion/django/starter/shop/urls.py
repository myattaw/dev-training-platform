from django.urls import path

from . import diagnostics, views

urlpatterns = [
    path("checkouts", views.CheckoutView.as_view()),
    path("orders/<int:pk>", views.OrderDetailView.as_view()),
    path("products/<int:pk>", views.ProductDetailView.as_view()),
    path("_diagnostics/gateway-calls", diagnostics.GatewayCallsView.as_view()),
    path("_diagnostics/load-test", diagnostics.LoadTestView.as_view()),
]
