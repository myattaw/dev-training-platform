package com.pracstack.orders.service;

import com.pracstack.orders.data.CustomerRepository;
import com.pracstack.orders.data.SalesOrderRepository;
import com.pracstack.orders.service.OrderViews.CustomerOrders;
import com.pracstack.orders.service.OrderViews.DashboardOrder;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reads orders for the dashboard and the customer pages. Each method runs in one
 * read-only transaction, so lazy associations can be loaded while the entities
 * are mapped to the JSON views. How many SQL statements that takes depends on
 * the repository queries.
 */
@Service
public class OrderDashboardService {
    private final SalesOrderRepository orders;
    private final CustomerRepository customers;

    public OrderDashboardService(SalesOrderRepository orders, CustomerRepository customers) {
        this.orders = orders;
        this.customers = customers;
    }

    @Transactional(readOnly = true)
    public List<DashboardOrder> dashboard() {
        return orders.findAllByOrderByIdAsc().stream().map(OrderViews::dashboard).toList();
    }

    @Transactional(readOnly = true)
    public Optional<CustomerOrders> customerOrders(long customerId) {
        return customers.findById(customerId)
                .map(customer -> new CustomerOrders(
                        OrderViews.customer(customer),
                        orders.findByCustomerIdOrderByIdAsc(customerId).stream().map(OrderViews::history).toList()));
    }
}
