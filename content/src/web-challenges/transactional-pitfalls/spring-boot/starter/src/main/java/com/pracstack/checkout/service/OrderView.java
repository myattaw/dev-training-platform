package com.pracstack.checkout.service;

import com.pracstack.checkout.model.PurchaseOrder;
import java.math.BigDecimal;
import java.util.List;

/** An order as the API returns it. */
public record OrderView(long id, String customerId, String status, BigDecimal total, List<LineView> lines) {
    public record LineView(long productId, int quantity, BigDecimal unitPrice) {
    }

    public static OrderView of(PurchaseOrder order) {
        return new OrderView(order.getId(), order.getCustomerId(), order.getStatus(), order.getTotal(),
                order.getLines().stream()
                        .map(l -> new LineView(l.getProductId(), l.getQuantity(), l.getUnitPrice()))
                        .toList());
    }
}
