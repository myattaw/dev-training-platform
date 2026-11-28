# BEGIN EDITABLE: imports
from rest_framework import serializers

from .models import UserAccount
from .validation import is_valid_email, local_part
# END EDITABLE: imports

PASSWORD_MIN_LENGTH = 12


class RegistrationSerializer(serializers.ModelSerializer):
    """The public view of an account: id, email and displayName. Never the password."""

    displayName = serializers.CharField(source="display_name", read_only=True)

    class Meta:
        model = UserAccount
        fields = ["id", "email", "displayName"]
        read_only_fields = ["id", "email"]


def _text(**kwargs):
    # Provided: every field is optional at the field level and keeps its raw value
    # (no trimming, blanks and null allowed). DRF skips validate() as soon as one
    # field fails its own checks, so with these fields validate() always runs and
    # can report every invalid field at once, the cross-field rules included.
    return serializers.CharField(
        required=False, allow_null=True, allow_blank=True, trim_whitespace=False, **kwargs
    )


def password_errors(password, local_part_of_email):
    """Every rule the password breaks, one message each; [] when it is acceptable.

    local_part_of_email is the part of the (valid) email before "@", or None when
    the email is invalid (then that rule is not checked).
    """
    # BEGIN EDITABLE: password-rules
    # TODO (task "Apply the password policy"): append a message for each rule the password breaks.
    errors = []
    return errors
    # END EDITABLE: password-rules


class RegisterRequestSerializer(serializers.Serializer):
    """Validates the body of POST /api/registrations. Duplicates are checked by the view (409)."""

    email = _text()
    displayName = _text()
    password = _text(write_only=True)
    confirmPassword = _text(write_only=True)
    acceptTerms = serializers.BooleanField(required=False, allow_null=True)

    def validate(self, attrs):
        """Normalizes and checks every field; returns {"email", "display_name", "password"}."""
        # BEGIN EDITABLE: validate
        # TODO (task "Normalize and validate every field"): raise
        # serializers.ValidationError({field: [messages]}) with every invalid field.
        return attrs
        # END EDITABLE: validate
