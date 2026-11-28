# BEGIN EDITABLE: imports
from rest_framework import serializers

from .models import DEPARTMENTS, Employee
from .validation import is_valid_email
# END EDITABLE: imports


class EmployeeSerializer(serializers.ModelSerializer):
    """Reads and validates employees.

    Already handled by Django REST Framework (provided): every field is
    required, its surrounding whitespace is trimmed, blank values are rejected,
    and the name may have at most 100 characters (from the model).
    Duplicate emails are checked by the view (409), not here.
    """

    # Declared here rather than taken from the model: the model's unique email would
    # otherwise add DRF's own uniqueness check, which answers 400 instead of 409.
    email = serializers.CharField(max_length=254)

    class Meta:
        model = Employee
        fields = ["id", "name", "email", "department"]

    # BEGIN EDITABLE: field-validation
    def validate_email(self, value):
        value = value.lower()
        if not is_valid_email(value):
            raise serializers.ValidationError("Email must look like name@example.com.")
        return value

    def validate_department(self, value):
        value = value.capitalize()
        if value not in DEPARTMENTS:
            raise serializers.ValidationError(f"Department must be one of {', '.join(DEPARTMENTS)}.")
        return value
    # END EDITABLE: field-validation
