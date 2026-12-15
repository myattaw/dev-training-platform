"""The value types of the calculator (provided). Every amount is a Decimal."""
from dataclasses import dataclass
from decimal import Decimal


@dataclass(frozen=True)
class LineInput:
    """One line to price: quantity, unit price (at most 2 decimals) and tax rate (0.0825 = 8.25%)."""

    quantity: int
    unit_price: Decimal
    tax_rate: Decimal


@dataclass(frozen=True)
class LineAmounts:
    """The amounts of one line: net = unit price x quantity, tax, total = net + tax."""

    net: Decimal
    tax: Decimal
    total: Decimal


@dataclass(frozen=True)
class InvoiceAmounts:
    """The amounts of an invoice: one LineAmounts per line (same order), subtotal, tax total and total."""

    lines: list
    subtotal: Decimal
    tax_total: Decimal
    total: Decimal
