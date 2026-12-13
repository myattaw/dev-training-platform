from django.urls import path

from . import diagnostics, legacy, views

urlpatterns = [
    path("customers", views.CustomerCreateView.as_view()),
    path("customers/<int:pk>", views.CustomerDetailView.as_view()),
    path("customers/<int:pk>/phone-number", views.CustomerPhoneNumberView.as_view()),
    path("_legacy/customers", legacy.LegacyCustomerCreateView.as_view()),
    path("_legacy/customers/<int:pk>", legacy.LegacyCustomerDetailView.as_view()),
    path("_legacy/customers/<int:pk>/phone", legacy.LegacyCustomerPhoneView.as_view()),
    path("_diagnostics/migrate/<str:step>", diagnostics.MigrateView.as_view()),
    path("_diagnostics/rollout/retire-legacy", diagnostics.RetireLegacyView.as_view()),
    path("_diagnostics/schema", diagnostics.SchemaView.as_view()),
]
