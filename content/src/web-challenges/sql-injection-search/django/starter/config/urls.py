from django.urls import include, path

from accounts import diagnostics

urlpatterns = [
    path("api/_diagnostics/last-search", diagnostics.LastSearchView.as_view()),
    path("api/", include("accounts.urls")),
]
