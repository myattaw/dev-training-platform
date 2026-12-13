"""The customer search behind GET /api/customers/search?q=...&sort=...&dir=...
Table customers: id, name, city, email, signed_up."""
# BEGIN EDITABLE: imports
from django.db import connection

from .errors import InvalidSearch
from .serializers import customer_json
# END EDITABLE: imports


def search_customers(q, sort, direction):
    """Customers whose name contains q (ignoring case), in the requested order."""
    pattern = like_pattern(q)
    order_by = order_by_clause(sort, direction)
    # BEGIN EDITABLE: bound-search-query
    sql = (
        "SELECT id, name, city, email, signed_up FROM customers"
        f" WHERE LOWER(name) LIKE '{pattern}'"
        f" ORDER BY {order_by}, id"
    )
    with connection.cursor() as cursor:
        cursor.execute(sql)
        return [customer_json(row) for row in cursor.fetchall()]
    # END EDITABLE: bound-search-query


def like_pattern(q):
    """The LIKE pattern for "name contains q", lowercased (the query compares LOWER(name))."""
    # BEGIN EDITABLE: escape-like-wildcards
    return f"%{q.lower()}%"
    # END EDITABLE: escape-like-wildcards


def order_by_clause(sort, direction):
    """The ORDER BY clause (without the words ORDER BY) for the sort and dir request parameters."""
    # BEGIN EDITABLE: sort-allow-list
    return f"{sort} {direction}"
    # END EDITABLE: sort-allow-list
