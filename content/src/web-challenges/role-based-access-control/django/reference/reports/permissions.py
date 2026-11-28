# BEGIN EDITABLE: imports
from rest_framework.permissions import BasePermission
# END EDITABLE: imports


class IsAdmin(BasePermission):
    """Only admins may pass. Use after IsAuthenticated (request.user is then set)."""

    message = "Only admins can approve reports."

    def has_permission(self, request, view):
        # BEGIN EDITABLE: is-admin
        return bool(request.user and request.user.is_admin)
        # END EDITABLE: is-admin
