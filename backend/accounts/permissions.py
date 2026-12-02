from rest_framework.permissions import BasePermission


class IsFarmerRole(BasePermission):
    """Allows access only to authenticated users with the farmer role."""

    message = "Only farmer accounts can access this resource."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_farmer
        )


class IsAdminRole(BasePermission):
    """Allows access only to authenticated users with the admin role."""

    message = "Administrator privileges are required for this action."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_admin_role
        )


class IsFarmerOrAdmin(BasePermission):
    """Allows access to authenticated farmers or administrators."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.is_farmer or request.user.is_admin_role)
        )
