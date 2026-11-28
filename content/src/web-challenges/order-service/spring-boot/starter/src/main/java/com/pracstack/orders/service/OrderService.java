package com.pracstack.orders.service;

// BEGIN EDITABLE: imports
import com.pracstack.orders.data.ShopStore;
import com.pracstack.orders.model.CreateOrderRequest;
import com.pracstack.orders.model.CreateOrderRequest.OrderLineRequest;
import com.pracstack.orders.model.Order;
import com.pracstack.orders.model.OrderLine;
import com.pracstack.orders.model.Product;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/** Business rules for orders. */
@Service
public class OrderService {
    /** A subtotal of this much or more gets the volume discount. */
    public static final BigDecimal DISCOUNT_THRESHOLD = new BigDecimal("200.00");
    public static final BigDecimal DISCOUNT_RATE = new BigDecimal("0.10");
    public static final int MAX_CUSTOMER_ID_LENGTH = 50;
    public static final int MIN_QUANTITY = 1;
    public static final int MAX_QUANTITY = 100;

    private final ShopStore store;

    public OrderService(ShopStore store) {
        this.store = store;
    }

    public Optional<Order> findById(long id) {
        return store.findOrder(id);
    }

    /**
     * Every problem with the input, in the shape of OrderResult.Invalid (see there):
     * "customerId" → messages; "lines" → messages, or one error object per line.
     * Empty when the input is valid. {@code customerId} is already trimmed ("" when missing);
     * {@code lines} is never null (empty when missing).
     */
    Map<String, Object> validate(String customerId, List<OrderLineRequest> lines) {
        // BEGIN EDITABLE: validate
        // TODO (task "Validate the order").
        Map<String, Object> errors = new LinkedHashMap<>();
        return errors;
        // END EDITABLE: validate
    }

    /** The volume discount for a subtotal: 10% rounded half-up to cents from 200.00, else 0.00. */
    static BigDecimal discountFor(BigDecimal subtotal) {
        // BEGIN EDITABLE: discount
        // TODO (task "Compute the discount").
        return BigDecimal.ZERO.setScale(2);
        // END EDITABLE: discount
    }

    /** Places an order: Created, Invalid (with every problem) or InsufficientStock. */
    public OrderResult place(CreateOrderRequest request) {
        // BEGIN EDITABLE: place
        // TODO (tasks "Check stock for the whole order", "Compute the amounts",
        // "Store the order, all or nothing"): trim the customer id, call validate,
        // then check and change stock in one step (see ShopStore about the lock).
        throw new UnsupportedOperationException("Not implemented yet: OrderService.place");
        // END EDITABLE: place
    }
}
