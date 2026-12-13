"""Carrier errors, carrier rates and shipping quotes (provided)."""
import json
from dataclasses import dataclass
from decimal import Decimal


class CarrierError(Exception):
    """The carrier gave no usable rate: a timeout, a dropped connection or an error status."""


@dataclass(frozen=True)
class CarrierQuote:
    amount: Decimal

    @staticmethod
    def from_json(body):
        """Reads the carrier's JSON answer, e.g. b'{"carrier":"ParcelCo","currency":"USD","amount":16.25}'."""
        try:
            return CarrierQuote(amount=Decimal(str(json.loads(body)["amount"])))
        except (ValueError, KeyError, TypeError) as e:
            raise CarrierError(f"the carrier's answer has no amount: {body!r}") from e


def flat_rate(weight_kg):
    """The published flat shipping rate: 9.99 + 2.00 per kg."""
    return Decimal("9.99") + Decimal("2.00") * weight_kg


@dataclass(frozen=True)
class ShippingQuote:
    """A shipping quote. `source` is "carrier", "last-known" or "flat-rate"; only "carrier" is exact."""

    zip: str
    weight_kg: int
    amount: Decimal
    estimated: bool
    source: str

    @staticmethod
    def from_carrier(zip_code, weight_kg, carrier_quote):
        """The carrier's own rate."""
        return ShippingQuote(zip_code, weight_kg, carrier_quote.amount, False, "carrier")

    @staticmethod
    def last_known(zip_code, weight_kg, amount):
        """An estimate: the last rate the carrier gave for this ZIP code and weight."""
        return ShippingQuote(zip_code, weight_kg, amount, True, "last-known")

    @staticmethod
    def flat_rate(zip_code, weight_kg):
        """An estimate: the published flat rate."""
        return ShippingQuote(zip_code, weight_kg, flat_rate(weight_kg), True, "flat-rate")

    def to_json(self):
        return {
            "zip": self.zip,
            "weightKg": self.weight_kg,
            "amount": self.amount,
            "currency": "USD",
            "estimated": self.estimated,
            "source": self.source,
        }
