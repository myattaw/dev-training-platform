package com.pracstack.orders.service;

import com.pracstack.orders.data.InvoiceRepository;
import com.pracstack.orders.data.OrderItemRepository;
import com.pracstack.orders.data.OrderRepository;
import com.pracstack.orders.model.CustomerOrder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Changes to orders (provided). Callers pass an order they already checked access to. */
@Service
public class OrderService {
    private final OrderRepository orders;
    private final OrderItemRepository items;
    private final InvoiceRepository invoices;

    public OrderService(OrderRepository orders, OrderItemRepository items, InvoiceRepository invoices) {
        this.orders = orders;
        this.items = items;
        this.invoices = invoices;
    }

    @Transactional
    public CustomerOrder changeShippingAddress(CustomerOrder order, String shippingAddress) {
        order.setShippingAddress(shippingAddress);
        return orders.save(order);
    }

    /** Cancels an order: deletes it with its items and its invoice. */
    @Transactional
    public void cancel(CustomerOrder order) {
        items.deleteByOrderId(order.getId());
        invoices.deleteByOrderId(order.getId());
        orders.delete(order);
    }
}
