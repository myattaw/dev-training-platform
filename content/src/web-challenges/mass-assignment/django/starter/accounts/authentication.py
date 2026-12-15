"""Authentication (provided, already correct).

Reads `Authorization: Bearer <token>` and loads the user's Account: views get it
as `request.user`, with the role stored in the database. A missing or unknown
token is answered with 401.
"""
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .identity import username_for
from .models import Account


class BearerTokenAuthentication(BaseAuthentication):
    def authenticate(self, request):
        header = request.META.get("HTTP_AUTHORIZATION")
        target = f"{request.method} {request.get_full_path()}"
        if header is None:
            print(f"AUTH 401 {target}", flush=True)
            return None  # no credentials: IsAuthenticated answers 401
        scheme, _, token = header.partition(" ")
        username = username_for(token.strip()) if scheme.lower() == "bearer" else None
        account = Account.objects.filter(username=username).first() if username else None
        if account is None:
            print(f"AUTH 401 {target}", flush=True)
            raise AuthenticationFailed("A valid bearer token is required.")
        print(f"AUTH {account.username} ({account.role}) {target}", flush=True)
        return (account, token)

    def authenticate_header(self, request):
        # DRF answers 401 (not 403) with this WWW-Authenticate value.
        return "Bearer"
