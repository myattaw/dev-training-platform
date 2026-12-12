"""Prices invoice lines and invoices (contract: "Amounts" in the instructions)."""
# BEGIN EDITABLE: imports
from decimal import ROUND_HALF_UP, Decimal

from .amounts import InvoiceAmounts, LineAmounts
# END EDITABLE: imports

CENT = Decimal("0.01")


def line_tax(net, tax_rate):
    """The tax of one line, from its net amount and tax rate (both Decimal)."""
    # BEGIN EDITABLE: line-tax
    return Decimal(str(float(net) * float(tax_rate)))
    # END EDITABLE: line-tax


def calculate(lines):
    """The amounts of every line (LineInput items) and of the whole invoice: an InvoiceAmounts."""
    # BEGIN EDITABLE: invoice-amounts
    amounts = []
    subtotal = 0.0
    tax_total = 0.0
    for line in lines:
        net = float(line.unit_price) * line.quantity
        tax = float(line_tax(Decimal(str(net)), line.tax_rate))
        amounts.append(LineAmounts(Decimal(str(net)), Decimal(str(tax)), Decimal(str(net + tax))))
        subtotal += net
        tax_total += tax
    # Round once, at the end, to whole cents.
    total = round(subtotal + tax_total, 2)
    return InvoiceAmounts(amounts, Decimal(str(subtotal)), Decimal(str(tax_total)), Decimal(str(total)))
    # END EDITABLE: invoice-amounts
