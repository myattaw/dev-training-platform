"""The current time for token checks, in seconds since the epoch (JWT "NumericDate").

The sandbox clock is fixed at 2027-01-01T00:00:00Z (1798761600) so that the test tokens
never expire; in production this would be int(time.time()).
"""
FIXED_NOW = 1798761600


def now():
    return FIXED_NOW
