def customer_json(row):
    """One customer as the API returns it, from a row (id, name, city, email, signed_up)."""
    customer_id, name, city, email, signed_up = row
    return {"id": customer_id, "name": name, "city": city, "email": email, "signedUp": str(signed_up)}
