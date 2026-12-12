from django.db import models


class Customer(models.Model):
    """A customer account, edited by support agents. Ids come from the seed data.

    `version` was added to the schema last quarter so that clients can see which
    revision of a record they read (it is sent as the ETag), but nothing keeps it
    up to date yet. It should be 0 when created and one more after every change.
    """

    name = models.CharField(max_length=100)
    email = models.CharField(max_length=200)
    phone = models.CharField(max_length=40, null=True, blank=True)
    tier = models.CharField(max_length=20)
    version = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["id"]


class Workshop(models.Model):
    """A training workshop with a fixed number of seats. Ids come from the seed data."""

    title = models.CharField(max_length=200)
    capacity = models.PositiveIntegerField()
    seats_left = models.PositiveIntegerField()
    version = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["id"]


class Booking(models.Model):
    """One seat booked in a workshop. Bookings are never edited, so they have no version."""

    workshop = models.ForeignKey(Workshop, on_delete=models.CASCADE, related_name="bookings")
    attendee = models.CharField(max_length=100)

    class Meta:
        ordering = ["id"]
