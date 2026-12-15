package com.pracstack.checkout.service;

import java.util.List;

/** POST /api/checkout body. */
public record CheckoutRequest(String customerId, String paymentToken, List<Line> lines) {
    public record Line(Long productId, Integer quantity) {
    }
}
