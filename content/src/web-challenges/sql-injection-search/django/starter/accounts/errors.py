class InvalidSearch(Exception):
    """An invalid search request: the view answers 400 with {"error": message}."""
