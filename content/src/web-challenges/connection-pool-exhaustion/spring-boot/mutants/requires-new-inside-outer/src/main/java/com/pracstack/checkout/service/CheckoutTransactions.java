package com.pracstack.checkout.service;

// BEGIN EDITABLE: imports
import com.pracstack.checkout.data.OrderRepository;
import com.pracstack.checkout.data.ProductRepository;
import com.pracstack.checkout.model.CustomerOrder;
import com.pracstack.checkout.model.Product;
import com.pracstack.checkout.payment.PaymentResult;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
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
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Reservation reserve(CheckoutRequest request) {
        Product product = products.findById(request.productId())
                .orElseThrow(() -> new UnknownProductException(request.productId()));
        if (products.takeStock(product.getId(), request.quantity()) == 0) {
            throw new OutOfStockException(product.getId());
        }
        BigDecimal amount = product.getUnitPrice().multiply(BigDecimal.valueOf(request.quantity()));
        CustomerOrder order = orders.save(new CustomerOrder(product.getId(), request.quantity(), amount));
        return new Reservation(order.getId(), amount);
    }
    // END EDITABLE: reserve

    // BEGIN EDITABLE: complete
    /**
     * Step 3: records the gateway's answer on the order: PAID with the payment
     * reference, or PAYMENT_FAILED with the stock given back. Returns the order.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public OrderView complete(long orderId, PaymentResult payment) {
        CustomerOrder order = orders.findById(orderId).orElseThrow();
        if (payment.approved()) {
            order.markPaid(payment.reference());
        } else {
            order.markPaymentFailed();
            products.giveBackStock(order.getProductId(), order.getQuantity());
        }
        return OrderView.of(order);
    }
    // END EDITABLE: complete
}
