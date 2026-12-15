from django.urls import path

from . import diagnostics, views

urlpatterns = [
    path("feeds", views.FeedListView.as_view()),
    path("imports/<str:feed>", views.ImportView.as_view()),
    path("products/<str:sku>", views.ProductDetailView.as_view()),
    path("_diagnostics/last-request", diagnostics.LastRequestView.as_view()),
]
