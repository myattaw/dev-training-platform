# BEGIN EDITABLE: imports
from rest_framework.permissions import BasePermission
# END EDITABLE: imports


class IsAdmin(BasePermission):
    """Only admins may pass. Use after IsAuthenticated (request.user is then set)."""

    message = "Only admins can approve reports."

    def has_permission(self, request, view):
        # BEGIN EDITABLE: is-admin
        # TODO (task "Write the admin permission"): only admins (request.user.is_admin).
        return True
        # END EDITABLE: is-admin
