package com.pracstack.checkout.shop;

import java.util.List;

/** POST /api/checkout: { "customerEmail", "currency", "items": [{ "sku", "quantity" }] }. */
public record CheckoutRequest(String customerEmail, String currency, List<Item> items) {
    public record Item(String sku, Integer quantity) {
    }
}
