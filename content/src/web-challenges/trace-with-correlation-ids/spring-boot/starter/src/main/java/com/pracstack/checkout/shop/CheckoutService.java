package com.pracstack.checkout.shop;

import com.pracstack.checkout.payment.ChargeResponse;
import com.pracstack.checkout.payment.PaymentClient;
import java.math.BigDecimal;
import java.util.concurrent.atomic.AtomicInteger;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/** The checkout (provided, read-only): prices the cart, converts it, and charges it. Logs under "checkout". */
@Service
public class CheckoutService {
    private static final Logger log = LoggerFactory.getLogger("checkout");

    private final Catalog catalog;
    private final ExchangeRates rates;
    private final MoneyConverter money;
    private final PaymentClient payments;
    private final AtomicInteger orderNumbers = new AtomicInteger(1000);

    public CheckoutService(Catalog catalog, ExchangeRates rates, MoneyConverter money, PaymentClient payments) {
        this.catalog = catalog;
        this.rates = rates;
        this.money = money;
        this.payments = payments;
    }

    public CheckoutResult checkout(CheckoutRequest request) {
        int itemCount = request.items() == null ? 0 : request.items().size();
        log.info("Checkout started for {}: {} item(s), currency {}", request.customerEmail(), itemCount,
                request.currency());
        validate(request);
        BigDecimal totalUsd = BigDecimal.ZERO.setScale(2);
        for (CheckoutRequest.Item item : request.items()) {
            totalUsd = totalUsd.add(catalog.priceUsd(item.sku()).multiply(BigDecimal.valueOf(item.quantity())));
        }
        String currency = request.currency();
        BigDecimal amount = rates.convert(totalUsd, currency);
        log.info("Cart total {} USD = {} {} at {} {} per USD", totalUsd.toPlainString(), amount.toPlainString(),
                currency, rates.rate(currency).toPlainString(), currency);
        long amountMinor = money.toMinorUnits(amount, currency);
        String orderRef = "ord-" + orderNumbers.incrementAndGet();
        log.info("Order {}: charging {} minor units of {}", orderRef, amountMinor, currency);
        ChargeResponse charge = payments.charge(orderRef, amountMinor, currency);
        if (!"APPROVED".equals(charge.status())) {
            log.warn("Order {}: payment declined ({})", orderRef, charge.reason());
            throw new PaymentDeclinedException(charge.reason());
        }
        log.info("Order {} paid: {} {}", orderRef, amount.toPlainString(), currency);
        return new CheckoutResult(orderRef, "PAID", currency, amount.toPlainString(), amountMinor);
    }

    private void validate(CheckoutRequest request) {
        String email = request.customerEmail();
        if (email == null || !email.contains("@") || email.length() > 100) {
            throw new InvalidCheckoutException("customerEmail must be an email address.");
        }
        if (!rates.supports(request.currency())) {
            throw new InvalidCheckoutException("currency must be one of USD, EUR, GBP, JPY, KWD.");
        }
        if (request.items() == null || request.items().isEmpty() || request.items().size() > 20) {
            throw new InvalidCheckoutException("items must list 1 to 20 products.");
        }
        for (CheckoutRequest.Item item : request.items()) {
            if (item == null || catalog.priceUsd(item.sku()) == null) {
                throw new InvalidCheckoutException("Unknown product " + (item == null ? null : item.sku()) + ".");
            }
            if (item.quantity() == null || item.quantity() < 1 || item.quantity() > 10) {
                throw new InvalidCheckoutException("quantity must be 1 to 10.");
            }
        }
    }
}
