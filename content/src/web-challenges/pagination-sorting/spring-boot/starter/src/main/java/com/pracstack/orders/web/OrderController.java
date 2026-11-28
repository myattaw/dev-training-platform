package com.pracstack.orders.web;

// BEGIN EDITABLE: imports
import com.pracstack.orders.service.OrderService;
import com.pracstack.orders.service.PageResult;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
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

    // BEGIN EDITABLE: get-page
    // GET /api/orders
    // TODO (task "Read the query parameters"): read the optional query parameters page,
    // pageSize, sort and direction (as text), pass them to the service, and answer
    // 400 with { "errors": { parameter: [messages] } } when they are invalid.
    @GetMapping
    public ResponseEntity<?> getPage() {
        return switch (orders.getPage(null, null, null, null)) {
            case PageResult.Found found -> ResponseEntity.ok(found.page());
            case PageResult.Invalid invalid -> ResponseEntity.internalServerError().build();
        };
    }
    // END EDITABLE: get-page
}
