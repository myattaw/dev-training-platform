"""Prices invoice lines and invoices (contract: "Amounts" in the instructions)."""
# BEGIN EDITABLE: imports
from decimal import ROUND_HALF_UP, Decimal

from .amounts import InvoiceAmounts, LineAmounts
# END EDITABLE: imports

CENT = Decimal("0.01")


def line_tax(net, tax_rate):
    """The tax of one line, from its net amount and tax rate (both Decimal)."""
    # BEGIN EDITABLE: line-tax
    # Exact: Decimal keeps every digit of net x rate; round each line once, half-up.
    return (net * tax_rate).quantize(CENT, rounding=ROUND_HALF_UP)
    # END EDITABLE: line-tax


def calculate(lines):
    """The amounts of every line (LineInput items) and of the whole invoice: an InvoiceAmounts."""
    # BEGIN EDITABLE: invoice-amounts
    amounts = []
    subtotal = Decimal("0.00")
    exact_tax = Decimal("0")
    for line in lines:
        net = line.unit_price * line.quantity
        tax = line_tax(net, line.tax_rate)
        amounts.append(LineAmounts(net, tax, net + tax))
        subtotal += net
        exact_tax += net * line.tax_rate
    # Round the tax once, on the whole invoice.
    tax_total = exact_tax.quantize(CENT, rounding=ROUND_HALF_UP)
    return InvoiceAmounts(amounts, subtotal, tax_total, subtotal + tax_total)
    # END EDITABLE: invoice-amounts
