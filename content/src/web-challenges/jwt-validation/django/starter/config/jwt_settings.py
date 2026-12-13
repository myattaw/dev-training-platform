"""What the partner API accepts, agreed with the identity team. Tokens are issued by the
company's authorization server and signed with HMAC-SHA256 (HS256) using a shared secret.
(Sandbox values: a real secret comes from a secret store, never from source code.)"""

# The only accepted "alg" header value, exactly as written.
ALGORITHM = "HS256"
# The shared HMAC key, as bytes.
SECRET = b"partner-api-hs256-sandbox-secret-not-for-production"
# The required "iss" claim.
ISSUER = "https://auth.northwind.example"
# This API's name: the "aud" claim (a string or an array) must contain it.
AUDIENCE = "partner-orders-api"
# Allowed clock difference between the authorization server and this API, for exp and nbf.
LEEWAY_SECONDS = 60
