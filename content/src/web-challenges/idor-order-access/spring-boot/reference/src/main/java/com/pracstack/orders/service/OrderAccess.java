package com.pracstack.orders.service;

// BEGIN EDITABLE: imports
import com.pracstack.orders.data.OrderRepository;
import com.pracstack.orders.model.CustomerOrder;
import com.pracstack.orders.security.AppUser;
import java.util.Optional;
import org.springframework.stereotype.Component;
// END EDITABLE: imports

/**
 * Object-level authorization for orders: which orders a user may read or change.
 * Every endpoint that takes an order id goes through here (or should).
 */
@Component
public class OrderAccess {
    private final OrderRepository orders;

    public OrderAccess(OrderRepository orders) {
        this.orders = orders;
    }

    /**
     * The order with this id if {@code user} may read it: customers their own orders,
     * support agents every order. Empty otherwise, exactly as for an id that does not exist.
     */
    public Optional<CustomerOrder> findReadable(AppUser user, long orderId) {
        // BEGIN EDITABLE: read-access-check
        // Support agents read every order; customers only their own. Another customer's order is
        // "not found", exactly like an id that does not exist.
        return orders.findById(orderId)
                .filter(order -> user.isSupport() || order.getCustomer().equals(user.username()));
        // END EDITABLE: read-access-check
    }

    /** Like findReadable, but a missing or hidden order throws OrderNotFoundException (404). */
    public CustomerOrder requireReadable(AppUser user, long orderId) {
        return findReadable(user, orderId).orElseThrow(OrderNotFoundException::new);
    }

    /**
     * The order with this id if {@code user} may change it (update or cancel). Throws
     * OrderNotFoundException (404) when the user may not see it, and
     * ChangeNotAllowedException (403) when they may see it but not change it.
     */
    public CustomerOrder requireModifiable(AppUser user, long orderId) {
        // BEGIN EDITABLE: write-access-check
        // 404 first: a customer may not learn that someone else's order exists.
        CustomerOrder order = requireReadable(user, orderId);
        if (user.isSupport()) {
            // Support can see the order anyway, so 403 reveals nothing new.
            throw new ChangeNotAllowedException("Support agents can view orders but not change them.");
        }
        return order;
        // END EDITABLE: write-access-check
    }
}
