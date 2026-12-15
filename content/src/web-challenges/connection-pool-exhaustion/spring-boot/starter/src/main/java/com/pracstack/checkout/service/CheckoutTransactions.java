package com.pracstack.checkout.service;

// BEGIN EDITABLE: imports
import com.pracstack.checkout.data.OrderRepository;
import com.pracstack.checkout.data.ProductRepository;
import com.pracstack.checkout.payment.PaymentResult;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/**
 * The short database steps of a checkout. This is a separate bean, so calls from
 * CheckoutService go through the Spring proxy and a @Transactional on these
 * methods takes effect (a call to a method of the same class would bypass it).
 */
@Service
public class CheckoutTransactions {
    private final ProductRepository products;
    private final OrderRepository orders;

    public CheckoutTransactions(ProductRepository products, OrderRepository orders) {
        this.products = products;
        this.orders = orders;
    }

    // BEGIN EDITABLE: reserve
    /**
     * Step 1: checks the product, takes the stock and stores a PENDING_PAYMENT order.
     * Throws UnknownProductException or OutOfStockException (and changes nothing).
     */
    public Reservation reserve(CheckoutRequest request) {
        // TODO (task "Reserve the stock in a short transaction")
        throw new UnsupportedOperationException("Not implemented yet.");
    }
    // END EDITABLE: reserve

    // BEGIN EDITABLE: complete
    /**
     * Step 3: records the gateway's answer on the order: PAID with the payment
     * reference, or PAYMENT_FAILED with the stock given back. Returns the order.
     */
    public OrderView complete(long orderId, PaymentResult payment) {
        // TODO (task "Record the outcome in a second short transaction")
        throw new UnsupportedOperationException("Not implemented yet.");
    }
    // END EDITABLE: complete
}
