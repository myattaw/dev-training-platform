"""Paging (provided): { "items", "page", "size", "totalItems", "totalPages" }."""
import math

MAX_PAGE_SIZE = 50


def _int_param(request, name, default):
    try:
        return int(request.query_params.get(name, default))
    except (TypeError, ValueError):
        return default


def paginate(request, queryset, to_json):
    """One page of `queryset` (?page= from 0, ?size= from 1 to 50, default 10).

    The queryset is counted and sliced in SQL (COUNT, then LIMIT/OFFSET), so it
    must already contain only the rows the caller may see.
    """
    page = max(_int_param(request, "page", 0), 0)
    size = min(max(_int_param(request, "size", 10), 1), MAX_PAGE_SIZE)
    total = queryset.count()
    rows = queryset[page * size : (page + 1) * size]
    return {
        "items": [to_json(row) for row in rows],
        "page": page,
        "size": size,
        "totalItems": total,
        "totalPages": math.ceil(total / size),
    }
