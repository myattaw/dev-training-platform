from django.urls import path

from . import diagnostics, views

urlpatterns = [
    path("products", views.ProductListView.as_view()),
    path("orders", views.OrderListView.as_view()),
    path("orders/<int:pk>", views.OrderDetailView.as_view()),
    path("outbox", views.OutboxListView.as_view()),
    path("outbox/dispatch", views.OutboxDispatchView.as_view()),
    path("_diagnostics/sent-emails", diagnostics.SentEmailsView.as_view()),
    path("_diagnostics/mail-gateway", diagnostics.MailGatewayView.as_view()),
]
