from rest_framework import serializers

from .models import Booking, Customer, Workshop

TIERS = ["standard", "gold", "platinum"]


class CustomerSerializer(serializers.ModelSerializer):
    """A customer as the API returns it (with its current version)."""

    class Meta:
        model = Customer
        fields = ["id", "name", "email", "phone", "tier", "version"]


class CustomerFormSerializer(serializers.Serializer):
    """The body of PUT /api/customers/<id>: the full set of editable fields (a PUT
    replaces them all). `validated_data` has the model's field names: name, email,
    phone (None when missing or blank) and tier, trimmed."""

    name = serializers.CharField(max_length=100)
    email = serializers.EmailField(max_length=200)
    phone = serializers.CharField(max_length=40, required=False, allow_null=True, allow_blank=True, default=None)
    tier = serializers.ChoiceField(choices=TIERS)

    def validate_phone(self, value):
        return value or None


class BookingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Booking
        fields = ["id", "attendee"]


class WorkshopSerializer(serializers.ModelSerializer):
    """A workshop as the API returns it, with its bookings oldest first."""

    seatsLeft = serializers.IntegerField(source="seats_left")
    bookings = BookingSerializer(many=True)

    class Meta:
        model = Workshop
        fields = ["id", "title", "capacity", "seatsLeft", "bookings", "version"]


class BookingFormSerializer(serializers.Serializer):
    """The body of POST /api/workshops/<id>/bookings."""

    attendee = serializers.CharField(max_length=100)
