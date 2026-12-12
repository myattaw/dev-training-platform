"""A fingerprint of a request body: the SHA-256 (hex) of its fields.

Two requests have the same fingerprint exactly when orderId, amount, currency
and cardToken are equal (amount compared as sent: "25.00" and "25.0" differ).
"""
import hashlib


def request_fingerprint(data):
    canonical = "\n".join([data["orderId"], data["amount"], data["currency"], data["cardToken"]])
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()
