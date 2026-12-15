from django.urls import include, path

from billing import diagnostics

urlpatterns = [
    path("api/_diagnostics/simulate-scheduler", diagnostics.SimulateSchedulerView.as_view()),
    path("api/", include("billing.urls")),
]
