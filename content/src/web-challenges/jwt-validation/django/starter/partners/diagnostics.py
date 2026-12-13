"""Read-only diagnostics (provided, no token needed).

GET /api/_diagnostics/jwt-settings returns what the API accepts, the sandbox clock, and
sample tokens to paste into an Authorization header in the HTTP client.
"""
from datetime import datetime, timezone

from rest_framework.response import Response
from rest_framework.views import APIView

from config import jwt_settings

from . import clock

SAMPLE_TOKENS = {
    # Signed with the shared secret, issuer and audience right, not expired
    "valid": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.I6ioXYQYgva7VvkqSbNmGgoTMfjrvgAHts5EhKB3Q5U",
    # alg "none" and no signature
    "algNone": "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.",
    # Signed with a different secret
    "wrongSignature": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.64NG7TiMS_1dCdzTDBe09iizRfeZ9KRRnlJf9p6nltk",
    # exp one hour before the sandbox clock
    "expired": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NTQ0MDAsImV4cCI6MTc5ODc1ODAwMH0.0E620wn9vjC5JlnwHsr7ftcSv0E4H5GSsjHOM9r-0ss",
    # aud "billing-api"
    "wrongAudience": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJiaWxsaW5nLWFwaSIsInN1YiI6InBhcnRuZXItYWNtZSIsIm5hbWUiOiJBY21lIFJldGFpbCIsImlhdCI6MTc5ODc2MTU0MCwiZXhwIjoxNzk4NzY1MjAwfQ.QdALpQi5XTFAqRSGl72_YFuZcNQKqaVz9fPLiefk0M8",
}


class JwtSettingsView(APIView):
    def get(self, request):
        now = clock.now()
        return Response(
            {
                "algorithm": jwt_settings.ALGORITHM,
                "issuer": jwt_settings.ISSUER,
                "audience": jwt_settings.AUDIENCE,
                "leewaySeconds": jwt_settings.LEEWAY_SECONDS,
                "now": now,
                "nowIso": datetime.fromtimestamp(now, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "sampleTokens": SAMPLE_TOKENS,
            }
        )
