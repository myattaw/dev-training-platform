package com.pracstack.checkout.service;

import com.pracstack.checkout.model.CustomerOrder;
import java.math.BigDecimal;

/** An order as the API returns it. */
public record OrderView(Long id, long productId, int quantity, BigDecimal amount, String status, String paymentReference) {
    public static OrderView of(CustomerOrder order) {
        return new OrderView(order.getId(), order.getProductId(), order.getQuantity(), order.getAmount(),
                order.getStatus(), order.getPaymentReference());
    }
}
