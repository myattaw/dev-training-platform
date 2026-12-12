"""How money is written in JSON (contract: "Money in JSON")."""
# BEGIN EDITABLE: imports
from decimal import Decimal
# END EDITABLE: imports

CENT = Decimal("0.01")


def format_money(amount):
    """An amount (a Decimal) as a JSON string, e.g. "19.99"."""
    # BEGIN EDITABLE: format
    # Amounts are already whole cents: quantize pads 0.3 to 0.30. str() of a Decimal
    # never uses float digits (and no exponent at this scale).
    return str(amount.quantize(CENT))
    # END EDITABLE: format
