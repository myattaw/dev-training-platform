# BEGIN EDITABLE: imports
from rest_framework import serializers

from .models import Account
# END EDITABLE: imports


class AccountSerializer(serializers.ModelSerializer):
    """The JSON of an account (provided): what the API returns.

    The camelCase names are declared fields that read and write the model field
    named in `source`; id, username, email, phone and role are generated from the
    model by ModelSerializer.
    """

    displayName = serializers.CharField(source="display_name", max_length=60)
    marketingOptIn = serializers.BooleanField(source="marketing_opt_in")
    creditLimitCents = serializers.IntegerField(source="credit_limit_cents", min_value=0, max_value=10_000_000)
    balanceCents = serializers.IntegerField(source="balance_cents")
    emailVerified = serializers.BooleanField(source="email_verified")

    class Meta:
        model = Account
        fields = [
            "id",
            "username",
            "displayName",
            "email",
            "phone",
            "marketingOptIn",
            "role",
            "creditLimitCents",
            "balanceCents",
            "emailVerified",
        ]


class AdminAccountUpdateSerializer(serializers.ModelSerializer):
    """Body of PATCH /api/admin/accounts/<id> (provided): the only fields an
    administrator changes there. `role` must be "customer" or "admin"."""

    creditLimitCents = serializers.IntegerField(source="credit_limit_cents", min_value=0, max_value=10_000_000)

    class Meta:
        model = Account
        fields = ["role", "creditLimitCents"]


# BEGIN EDITABLE: profile-update-serializer
class ProfileUpdateSerializer(serializers.ModelSerializer):
    """Body of PATCH /api/account: every account field except the privileged ones."""

    displayName = serializers.CharField(source="display_name", max_length=60)
    marketingOptIn = serializers.BooleanField(source="marketing_opt_in")

    class Meta:
        model = Account
        exclude = ["id", "username", "role", "balance_cents", "display_name", "marketing_opt_in"]
# END EDITABLE: profile-update-serializer
