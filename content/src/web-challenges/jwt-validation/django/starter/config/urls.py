from django.urls import include, path

from partners import diagnostics

urlpatterns = [
    path("api/_diagnostics/jwt-settings", diagnostics.JwtSettingsView.as_view()),
    path("api/", include("partners.urls")),
]
