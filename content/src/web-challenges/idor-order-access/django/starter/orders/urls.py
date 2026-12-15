from django.urls import path

from . import views

urlpatterns = [
    path("me", views.MeView.as_view()),
    path("orders", views.OrderListView.as_view()),
    path("orders/<int:order_id>", views.OrderDetailView.as_view()),
    path("orders/<int:order_id>/items", views.OrderItemListView.as_view()),
    path("orders/<int:order_id>/items/<int:item_id>", views.OrderItemDetailView.as_view()),
    path("orders/<int:order_id>/invoice", views.InvoiceView.as_view()),
]
