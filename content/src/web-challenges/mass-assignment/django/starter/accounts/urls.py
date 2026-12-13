from django.urls import path

from . import views

urlpatterns = [
    path("account", views.MyAccountView.as_view()),
    path("admin/accounts/<int:account_id>", views.AdminAccountView.as_view()),
]
