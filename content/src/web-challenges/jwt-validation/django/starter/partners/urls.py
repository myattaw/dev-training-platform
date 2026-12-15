from django.urls import path

from . import views

urlpatterns = [
    path("health", views.HealthView.as_view()),
    path("me", views.MeView.as_view()),
    path("orders", views.OrdersView.as_view()),
]
