package com.pracstack.orders.web;

// BEGIN EDITABLE: imports
import com.pracstack.orders.model.CreateOrderRequest;
import com.pracstack.orders.model.Order;
import com.pracstack.orders.service.OrderResult;
import com.pracstack.orders.service.OrderService;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
// END EDITABLE: imports

@RestController
@RequestMapping("/api/orders")
public class OrderController {
    private final OrderService orders;

    public OrderController(OrderService orders) {
        this.orders = orders;
    }

    // BEGIN EDITABLE: get-by-id
    // TODO (task "Read one order"): GET /api/orders/{id}: 200 with the order, or 404.
    // END EDITABLE: get-by-id

    // BEGIN EDITABLE: create
    // TODO (task "Answer POST /api/orders"): call orders.place(request) and map its result:
    // Created -> 201 with a Location header and the order, Invalid -> 400 { "errors": ... },
    // InsufficientStock -> 409 { "message", "productId" }.
    // END EDITABLE: create
}
