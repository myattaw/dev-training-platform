package com.pracstack.shop.service;

import com.pracstack.shop.model.CustomerOrder;

/** The "your order is confirmed" email of an order. */
public record ConfirmationEmail(String to, String subject, String body) {
    public static ConfirmationEmail forOrder(CustomerOrder order) {
        return new ConfirmationEmail(order.getCustomerEmail(),
                "Your order #" + order.getId() + " is confirmed",
                "Thank you for your order #" + order.getId() + " (total " + order.getTotal() + ").");
    }
}
