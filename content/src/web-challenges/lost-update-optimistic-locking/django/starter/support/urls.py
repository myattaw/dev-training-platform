from django.urls import path

from . import views, workshop_views

urlpatterns = [
    path("customers/<int:pk>", views.CustomerDetailView.as_view()),
    path("workshops/<int:pk>", workshop_views.WorkshopDetailView.as_view()),
    path("workshops/<int:pk>/bookings", workshop_views.WorkshopBookingsView.as_view()),
]
