"""Release 2's data access for customers.

Release 1 instances keep running next to this code until they are retired, and they read and
write only the `phone` column. Every function returns the customer as
{"id", "name", "phoneNumber"} (see customer_json), or None when there is no such customer.
"""

# BEGIN EDITABLE: imports
from . import rollout
from .models import ContractedCustomer, Customer
# END EDITABLE: imports


def customer_json(pk, name, phone_number):
    return {"id": pk, "name": name, "phoneNumber": phone_number}


def find_customer(pk):
    """The customer with this id, or None."""
    # BEGIN EDITABLE: find-customer
    if rollout.old_column_dropped():
        customer = ContractedCustomer.objects.filter(pk=pk).first()
        return None if customer is None else customer_json(customer.pk, customer.name, customer.phone_number)
    # While release 1 runs, `phone` is the column every instance writes: read it until the contract.
    customer = Customer.objects.filter(pk=pk).first()
    return None if customer is None else customer_json(customer.pk, customer.name, customer.phone)
    # END EDITABLE: find-customer


def create_customer(name, phone_number):
    """Stores a new customer and returns it with its generated id."""
    # BEGIN EDITABLE: create-customer
    if rollout.old_column_dropped():
        customer = ContractedCustomer.objects.create(name=name, phone_number=phone_number)
    else:
        customer = Customer.objects.create(name=name, phone=phone_number, phone_number=phone_number)
    return customer_json(customer.pk, name, phone_number)
    # END EDITABLE: create-customer


def update_phone_number(pk, phone_number):
    """Changes a customer's phone number; False when there is no such customer."""
    # BEGIN EDITABLE: update-customer-phone
    if rollout.old_column_dropped():
        return ContractedCustomer.objects.filter(pk=pk).update(phone_number=phone_number) > 0
    # Dual write: release 1 reads `phone`, so it must see this change too.
    return Customer.objects.filter(pk=pk).update(phone=phone_number, phone_number=phone_number) > 0
    # END EDITABLE: update-customer-phone
