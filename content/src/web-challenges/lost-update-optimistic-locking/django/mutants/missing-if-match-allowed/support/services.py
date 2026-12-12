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
    # A client without If-Match just edits the current version.
    if if_match is not None and etags.parse_if_match(if_match) != customer.version:
        return PreconditionFailed(customer.version)
    expected = customer.version

    form = CustomerFormSerializer(data=data)
    if not form.is_valid():
        return Invalid(form.errors)

    # One conditional UPDATE: it only changes the row if nobody changed it since we read it.
    changed = Customer.objects.filter(pk=pk, version=expected).update(
        **form.validated_data, version=F("version") + 1
    )
    if changed == 0:
        return PreconditionFailed(Customer.objects.get(pk=pk).version)
    customer.refresh_from_db()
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
    if if_match is None:
        return PreconditionRequired()
    expected = etags.parse_if_match(if_match)
    if expected != workshop.version:
        return PreconditionFailed(workshop.version)

    form = BookingFormSerializer(data=data)
    if not form.is_valid():
        return Invalid(form.errors)

    if workshop.seats_left == 0:
        return SoldOut()
    with transaction.atomic():
        # Take the seat only if the workshop is still the version the client saw and a seat is left.
        changed = Workshop.objects.filter(pk=pk, version=expected, seats_left__gt=0).update(
            seats_left=F("seats_left") - 1, version=F("version") + 1
        )
        if changed == 0:
            current = Workshop.objects.get(pk=pk)
            return SoldOut() if current.version == expected else PreconditionFailed(current.version)
        Booking.objects.create(workshop_id=pk, attendee=form.validated_data["attendee"])
    workshop.refresh_from_db()
    return Booked(workshop)
    # END EDITABLE: book
