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
        Map<String, Object> errors = new LinkedHashMap<>();
        if (customerId.isEmpty() || customerId.length() > MAX_CUSTOMER_ID_LENGTH) {
            errors.put("customerId", List.of("Customer id is required (1-50 characters)."));
        }
        if (lines.isEmpty()) {
            errors.put("lines", List.of("An order needs at least one line."));
            return errors;
        }
        List<Map<String, List<String>>> lineErrors = new ArrayList<>();
        boolean anyLineInvalid = false;
        for (OrderLineRequest line : lines) {
            Map<String, List<String>> lineError = new LinkedHashMap<>();
            if (line == null || line.productId() == null || store.findProduct(line.productId()).isEmpty()) {
                lineError.put("productId", List.of("Unknown product."));
            }
            if (line == null || line.quantity() == null || line.quantity() < MIN_QUANTITY || line.quantity() > MAX_QUANTITY) {
                lineError.put("quantity", List.of("Quantity must be from 1 to 100."));
            }
            anyLineInvalid |= !lineError.isEmpty();
            lineErrors.add(lineError);
        }
        if (anyLineInvalid) errors.put("lines", lineErrors);
        return errors;
        // END EDITABLE: validate
    }

    /** The volume discount for a subtotal: 10% rounded half-up to cents from 200.00, else 0.00. */
    static BigDecimal discountFor(BigDecimal subtotal) {
        // BEGIN EDITABLE: discount
        return subtotal.compareTo(DISCOUNT_THRESHOLD) >= 0
                ? subtotal.multiply(DISCOUNT_RATE).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2);
        // END EDITABLE: discount
    }

    /** Places an order: Created, Invalid (with every problem) or InsufficientStock. */
    public OrderResult place(CreateOrderRequest request) {
        // BEGIN EDITABLE: place
        String customerId = request.customerId() == null ? "" : request.customerId().strip();
        List<OrderLineRequest> lines = request.lines() == null ? List.of() : request.lines();
        Map<String, Object> errors = validate(customerId, lines);
        if (!errors.isEmpty()) return new OrderResult.Invalid(errors);

        synchronized (store) {
            // Check the whole order first: quantities of the same product add up.
            Map<Long, Integer> needed = new LinkedHashMap<>();
            for (OrderLineRequest line : lines) needed.merge(line.productId(), line.quantity(), Integer::sum);
            for (OrderLineRequest line : lines) {
                if (store.findProduct(line.productId()).orElseThrow().stock() < needed.get(line.productId())) {
                    return new OrderResult.InsufficientStock(line.productId());
                }
            }

            List<OrderLine> orderLines = new ArrayList<>();
            BigDecimal subtotal = BigDecimal.ZERO.setScale(2);
            for (OrderLineRequest line : lines) {
                Product product = store.findProduct(line.productId()).orElseThrow();
                BigDecimal lineTotal = BigDecimal.valueOf(product.unitPrice().doubleValue() * line.quantity());
                orderLines.add(new OrderLine(product.id(), product.name(), line.quantity(), product.unitPrice(), lineTotal));
                subtotal = subtotal.add(lineTotal);
            }
            BigDecimal discount = discountFor(subtotal);
            BigDecimal total = subtotal.subtract(discount);

            // Only now change anything: every check has passed.
            needed.forEach((productId, quantity) ->
                    store.setStock(productId, store.findProduct(productId).orElseThrow().stock() - quantity));
            return new OrderResult.Created(store.addOrder(customerId, orderLines, subtotal, discount, total));
        }
        // END EDITABLE: place
    }
}
