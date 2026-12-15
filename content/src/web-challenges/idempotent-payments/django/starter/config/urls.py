from django.urls import include, path

from payments import diagnostics

urlpatterns = [
    path("api/_diagnostics/charges", diagnostics.ChargesView.as_view()),
    path("api/", include("payments.urls")),
]
