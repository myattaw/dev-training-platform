from django.urls import path

from . import diagnostics, views

urlpatterns = [
    path("products/search", views.SearchView.as_view()),
    path("products/<int:pk>", views.ProductDetailView.as_view()),
    path("categories/<str:category>/products", views.CategoryProductsView.as_view()),
    path("admin/products/<int:pk>", views.AdminProductView.as_view()),
    path("_diagnostics/cache/last-request", diagnostics.LastRequestView.as_view()),
    path("_diagnostics/cache", diagnostics.CacheView.as_view()),
    path("_diagnostics/clock/advance", diagnostics.ClockAdvanceView.as_view()),
]
