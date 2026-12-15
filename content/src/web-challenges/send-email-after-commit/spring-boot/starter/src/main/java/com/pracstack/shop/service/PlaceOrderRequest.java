package com.pracstack.shop.service;

import java.util.List;

/** POST /api/orders body. */
public record PlaceOrderRequest(String customerEmail, List<Line> lines) {
    public record Line(Long productId, Integer quantity) {
    }
}
