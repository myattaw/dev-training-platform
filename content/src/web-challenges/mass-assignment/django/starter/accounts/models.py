from django.db import models


class Account(models.Model):
    """A customer account.

    Profile fields (display name, email, phone, marketing opt-in) belong to the
    customer. The role, credit limit, balance and email verification are set by
    administrators, payments and the verification email: never by the customer.
    """

    ROLES = [("customer", "Customer"), ("admin", "Administrator")]

    username = models.CharField(max_length=50, unique=True)
    display_name = models.CharField(max_length=60)
    email = models.EmailField(max_length=254)
    phone = models.CharField(max_length=30, null=True, blank=True)
    marketing_opt_in = models.BooleanField(default=False)
    role = models.CharField(max_length=20, choices=ROLES, default="customer")
    credit_limit_cents = models.BigIntegerField(default=0)
    balance_cents = models.BigIntegerField(default=0)
    email_verified = models.BooleanField(default=False)

    class Meta:
        ordering = ["id"]

    # The authenticated account is request.user: DRF's IsAuthenticated checks this.
    is_authenticated = True

    @property
    def is_admin(self):
        return self.role == "admin"
