package com.pracstack.orders.web;

import com.pracstack.orders.service.OrderDashboardService;
import com.pracstack.orders.service.OrderViews.CustomerOrders;
import com.pracstack.orders.service.OrderViews.DashboardOrder;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class OrderController {
    private final OrderDashboardService service;

    public OrderController(OrderDashboardService service) {
        this.service = service;
    }

    /** GET /api/orders: every order with its customer and lines, ordered by id. */
    @GetMapping("/orders")
    public List<DashboardOrder> dashboard() {
        return service.dashboard();
    }

    /** GET /api/customers/{id}/orders: a customer and their orders with lines, or 404. */
    @GetMapping("/customers/{id}/orders")
    public ResponseEntity<CustomerOrders> customerOrders(@PathVariable long id) {
        return ResponseEntity.of(service.customerOrders(id));
    }
}
