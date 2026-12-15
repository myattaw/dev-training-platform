package com.pracstack.checkout.service;

// BEGIN EDITABLE: imports
import com.pracstack.checkout.data.OrderRepository;
import com.pracstack.checkout.data.ProductRepository;
import com.pracstack.checkout.payment.PaymentGateway;
import com.pracstack.checkout.payment.PaymentResult;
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
        Reservation reservation = transactions.reserve(request);

        // The payment provider answers in about 800 ms.
        PaymentResult payment = gateway.charge(reservation.orderId(), reservation.amount(), request.cardToken());

        OrderView order = transactions.complete(reservation.orderId(), payment);
        return payment.approved() ? new CheckoutResult.Paid(order) : new CheckoutResult.Declined(order);
    }
    // END EDITABLE: checkout
}
