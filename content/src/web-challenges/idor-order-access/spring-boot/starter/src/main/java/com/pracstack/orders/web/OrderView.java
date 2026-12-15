package com.pracstack.orders.web;

import com.pracstack.orders.model.CustomerOrder;

/** JSON of an order. */
public record OrderView(
        long id, String orderNumber, String customer, String status, String shippingAddress, int totalCents) {
    public static OrderView of(CustomerOrder o) {
        return new OrderView(
                o.getId(), o.getOrderNumber(), o.getCustomer(), o.getStatus(), o.getShippingAddress(), o.getTotalCents());
    }
}
