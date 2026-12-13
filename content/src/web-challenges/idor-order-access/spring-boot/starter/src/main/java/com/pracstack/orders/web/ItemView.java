package com.pracstack.orders.web;

import com.pracstack.orders.model.OrderItem;

/** JSON of an order item. */
public record ItemView(long id, long orderId, String sku, String name, int quantity, int unitPriceCents) {
    public static ItemView of(OrderItem i) {
        return new ItemView(i.getId(), i.getOrderId(), i.getSku(), i.getName(), i.getQuantity(), i.getUnitPriceCents());
    }
}
