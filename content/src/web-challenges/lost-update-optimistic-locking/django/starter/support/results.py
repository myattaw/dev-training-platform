"""What the services can answer. The views turn each result into a response."""
from dataclasses import dataclass


@dataclass
class Updated:
    """The customer was changed; `customer` shows the stored state, with its new version."""

    customer: object


@dataclass
class Booked:
    """The seat was booked; `workshop` shows the stored state, with its new version."""

    workshop: object


@dataclass
class NotFound:
    """There is no record with that id (404)."""


@dataclass
class PreconditionRequired:
    """The request has no If-Match header: the client did not say which version it edited (428)."""


@dataclass
class PreconditionFailed:
    """The If-Match header does not match the current version: the client edited a stale copy (412)."""

    current_version: int


@dataclass
class Invalid:
    """The body is invalid (400)."""

    errors: dict


@dataclass
class SoldOut:
    """The workshop has no seat left (409)."""
