from django.urls import include, path

from billing import diagnostics

# The project's routes, plus test-only probe endpoints added by PracStack for task tests.
urlpatterns = [
    path("api/_diagnostics/simulate-scheduler", diagnostics.SimulateSchedulerView.as_view()),
    path("api/", include("billing.urls")),
    path("__probe/", include("billing.task_probes")),
]
