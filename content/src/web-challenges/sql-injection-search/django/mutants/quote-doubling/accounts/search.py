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
    # The value travels as a parameter (%s): the database never parses it as SQL.
    # order_by is built from the allow-list only, so it is safe in the f-string.
    sql = (
        "SELECT id, name, city, email, signed_up FROM customers"
        f" WHERE LOWER(name) LIKE '{pattern.replace("'", "''")}' ESCAPE '\\'"
        f" ORDER BY {order_by}, id"
    )
    with connection.cursor() as cursor:
        cursor.execute(sql)
        return [customer_json(row) for row in cursor.fetchall()]
    # END EDITABLE: bound-search-query


def like_pattern(q):
    """The LIKE pattern for "name contains q", lowercased (the query compares LOWER(name))."""
    # BEGIN EDITABLE: escape-like-wildcards
    # Escape the escape character first, then the two wildcards: they are literal characters.
    literal = q.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{literal}%"
    # END EDITABLE: escape-like-wildcards


def order_by_clause(sort, direction):
    """The ORDER BY clause (without the words ORDER BY) for the sort and dir request parameters."""
    # BEGIN EDITABLE: sort-allow-list
    # Identifiers and keywords cannot be parameters: map the request values to SQL we wrote.
    columns = {"name": "name", "city": "city", "signedUp": "signed_up"}
    directions = {"asc": "ASC", "desc": "DESC"}
    if sort not in columns:
        raise InvalidSearch("sort must be one of: name, city, signedUp.")
    if direction.lower() not in directions:
        raise InvalidSearch("dir must be asc or desc.")
    return f"{columns[sort]} {directions[direction.lower()]}"
    # END EDITABLE: sort-allow-list
