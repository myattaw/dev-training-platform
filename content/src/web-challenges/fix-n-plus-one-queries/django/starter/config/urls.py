from django.urls import include, path

from . import diagnostics

urlpatterns = [
    path("api/_diagnostics/last-request", diagnostics.last_request),
    path("api/", include("orders.urls")),
]
