from django.urls import include, path

# The project's routes, plus test-only probe endpoints added by PracStack for task tests.
urlpatterns = [
    path("api/", include("employees.urls")),
    path("__probe/", include("employees.task_probes")),
]
