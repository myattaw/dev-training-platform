"""Editing customers and booking workshop seats."""
# BEGIN EDITABLE: imports
from django.db import transaction
from django.db.models import F

from . import etags
from .models import Booking, Customer, Workshop
from .results import Booked, Invalid, NotFound, PreconditionFailed, PreconditionRequired, SoldOut, Updated
from .serializers import BookingFormSerializer, CustomerFormSerializer
# END EDITABLE: imports


def update_customer(pk, if_match, data):
    """Replaces a customer's editable fields.

    if_match: the raw If-Match header of the request, or None when it was not sent.
    data: the request body (validate it with CustomerFormSerializer).
    """
    # BEGIN EDITABLE: update
    customer = Customer.objects.filter(pk=pk).first()
    if customer is None:
        return NotFound()

    form = CustomerFormSerializer(data=data)
    if not form.is_valid():
        return Invalid(form.errors)

    for field, value in form.validated_data.items():
        setattr(customer, field, value)
    customer.save()
    return Updated(customer)
    # END EDITABLE: update


def book_seat(pk, if_match, data):
    """Books one seat in a workshop for an attendee.

    if_match: the raw If-Match header of the request, or None when it was not sent.
    data: the request body (validate it with BookingFormSerializer).
    """
    # BEGIN EDITABLE: book
    workshop = Workshop.objects.filter(pk=pk).first()
    if workshop is None:
        return NotFound()

    form = BookingFormSerializer(data=data)
    if not form.is_valid():
        return Invalid(form.errors)

    if workshop.seats_left == 0:
        return SoldOut()
    with transaction.atomic():
        workshop.seats_left -= 1
        workshop.save()
        Booking.objects.create(workshop=workshop, attendee=form.validated_data["attendee"])
    return Booked(workshop)
    # END EDITABLE: book
