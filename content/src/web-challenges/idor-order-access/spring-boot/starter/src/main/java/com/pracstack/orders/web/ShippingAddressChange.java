package com.pracstack.orders.web;

/** Body of PATCH /api/orders/{id}: { "shippingAddress": "..." }. */
public record ShippingAddressChange(String shippingAddress) {}
