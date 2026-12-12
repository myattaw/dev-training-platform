"""How money is written in JSON (contract: "Money in JSON")."""
# BEGIN EDITABLE: imports
from decimal import Decimal
# END EDITABLE: imports

CENT = Decimal("0.01")


def format_money(amount):
    """An amount (a Decimal) as a JSON string, e.g. "19.99"."""
    # BEGIN EDITABLE: format
    return str(float(amount))
    # END EDITABLE: format
