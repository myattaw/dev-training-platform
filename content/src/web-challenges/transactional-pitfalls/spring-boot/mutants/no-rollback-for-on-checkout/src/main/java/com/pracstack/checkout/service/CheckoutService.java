package com.pracstack.checkout.service;

// BEGIN EDITABLE: imports
import com.pracstack.checkout.data.ProductRepository;
import com.pracstack.checkout.data.PurchaseOrderRepository;
import com.pracstack.checkout.model.OrderLine;
import com.pracstack.checkout.model.Product;
import com.pracstack.checkout.model.PurchaseOrder;
import com.pracstack.checkout.payment.PaymentDeclinedException;
import com.pracstack.checkout.payment.PaymentGateway;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

/**
 * Checkout: reserves stock, stores the order, charges the card and awards
 * loyalty points. CheckoutController calls {@link #checkout}; nothing else does.
 * Every change must be all or nothing: a checkout that fails leaves stock and
 * orders exactly as they were.
 */
@Service
public class CheckoutService {
    private static final Logger log = LoggerFactory.getLogger(CheckoutService.class);

    private final ProductRepository products;
    private final PurchaseOrderRepository orders;
    private final PaymentGateway payments;
    private final AttemptLog attemptLog;
    private final LoyaltyService loyalty;

    public CheckoutService(ProductRepository products, PurchaseOrderRepository orders, PaymentGateway payments,
            AttemptLog attemptLog, LoyaltyService loyalty) {
        this.products = products;
        this.orders = orders;
        this.payments = payments;
        this.attemptLog = attemptLog;
        this.loyalty = loyalty;
    }

    // BEGIN EDITABLE: transaction-boundary
    /**
     * The entry point: CheckoutController calls this method on the CheckoutService bean,
     * so it goes through the transactional proxy. One transaction for the whole checkout,
     * rolled back for runtime exceptions and for the checked PaymentDeclinedException.
     */
    // Wrong: the rule is on the outer method; LoyaltyService.award has already marked the
    // transaction rollback-only when its exception crossed its own proxy.
    @Transactional(rollbackFor = PaymentDeclinedException.class, noRollbackFor = LoyaltyAccountMissingException.class)
    public OrderView checkout(CheckoutRequest request) throws PaymentDeclinedException {
        return placeOrder(request);
    }

    // Called on this (self-invocation): runs inside the transaction of checkout.
    // END EDITABLE: transaction-boundary
    public OrderView placeOrder(CheckoutRequest request) throws PaymentDeclinedException {
        List<OrderLine> lines = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO.setScale(2);
        for (CheckoutRequest.Line line : request.lines()) {
            Product product = products.findById(line.productId())
                    .orElseThrow(() -> new UnknownProductException(line.productId()));
            if (product.getStock() < line.quantity()) {
                throw new OutOfStockException(product.getId());
            }
            product.setStock(product.getStock() - line.quantity());
            products.save(product);
            lines.add(new OrderLine(product.getId(), line.quantity(), product.getPrice()));
            total = total.add(product.getPrice().multiply(BigDecimal.valueOf(line.quantity())));
        }
        PurchaseOrder order = orders.save(new PurchaseOrder(request.customerId(), lines, total));

        try {
            payments.charge(request.paymentToken(), total);
        } catch (PaymentDeclinedException declined) {
            // The fraud team needs every declined payment, even though the order is not placed.
            attemptLog.recordDeclined(request.customerId(), declined.reason());
            throw declined;
        }
        order.markPaid();
        order = orders.save(order);

        // Loyalty points are best effort: a customer without a loyalty account still gets the order.
        try {
            loyalty.award(request.customerId(), total.intValue());
        } catch (LoyaltyAccountMissingException missing) {
            log.info("No loyalty account for {}: no points awarded", request.customerId());
        }
        return OrderView.of(order);
    }
}
