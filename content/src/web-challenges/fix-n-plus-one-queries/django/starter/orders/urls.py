from django.urls import path

from . import views

urlpatterns = [
    path("orders", views.DashboardView.as_view()),
    path("customers/<int:pk>/orders", views.CustomerOrdersView.as_view()),
]
