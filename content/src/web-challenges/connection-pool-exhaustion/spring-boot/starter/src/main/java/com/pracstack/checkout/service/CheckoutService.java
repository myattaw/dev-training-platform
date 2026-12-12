package com.pracstack.checkout.service;

// BEGIN EDITABLE: imports
import com.pracstack.checkout.data.OrderRepository;
import com.pracstack.checkout.data.ProductRepository;
import com.pracstack.checkout.model.CustomerOrder;
import com.pracstack.checkout.model.Product;
import com.pracstack.checkout.payment.PaymentGateway;
import com.pracstack.checkout.payment.PaymentResult;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

/** Checkout: reserve the stock, charge the card, record the outcome. */
@Service
public class CheckoutService {
    private final ProductRepository products;
    private final OrderRepository orders;
    private final PaymentGateway gateway;
    private final CheckoutTransactions transactions;

    public CheckoutService(ProductRepository products, OrderRepository orders, PaymentGateway gateway,
            CheckoutTransactions transactions) {
        this.products = products;
        this.orders = orders;
        this.gateway = gateway;
        this.transactions = transactions;
    }

    // BEGIN EDITABLE: checkout
    @Transactional
    public CheckoutResult checkout(CheckoutRequest request) {
        Product product = products.findById(request.productId())
                .orElseThrow(() -> new UnknownProductException(request.productId()));
        if (products.takeStock(product.getId(), request.quantity()) == 0) {
            throw new OutOfStockException(product.getId());
        }
        BigDecimal amount = product.getUnitPrice().multiply(BigDecimal.valueOf(request.quantity()));
        CustomerOrder order = orders.save(new CustomerOrder(product.getId(), request.quantity(), amount));

        // The payment provider answers in about 800 ms.
        PaymentResult payment = gateway.charge(order.getId(), amount, request.cardToken());

        if (payment.approved()) {
            order.markPaid(payment.reference());
            return new CheckoutResult.Paid(OrderView.of(order));
        }
        order.markPaymentFailed();
        products.giveBackStock(product.getId(), request.quantity());
        return new CheckoutResult.Declined(OrderView.of(order));
    }
    // END EDITABLE: checkout
}
