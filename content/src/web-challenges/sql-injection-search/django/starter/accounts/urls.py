from django.urls import path

from . import views

urlpatterns = [
    path("customers", views.CustomerListView.as_view()),
    path("customers/search", views.CustomerSearchView.as_view()),
]
