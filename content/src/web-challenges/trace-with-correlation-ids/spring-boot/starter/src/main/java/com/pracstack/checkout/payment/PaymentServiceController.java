package com.pracstack.checkout.payment;

import com.pracstack.checkout.tracing.CorrelationId;
import java.math.BigDecimal;
import java.util.Currency;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/**
 * The payment service (provided, read-only). In production it is another team's service; here
 * it runs in the same application, and the checkout calls it over HTTP like any other service
 * (POST http://127.0.0.1:8080/payment-service/charges), so its requests go through your filter
 * too. It logs under the logger "payment-service".
 *
 * Amounts are in the currency's minor unit, as with most card processors: 1999 is 19.99 USD,
 * 1999 is 1,999 JPY (the yen has no minor unit), 1999 is 1.999 KWD (the dinar has three decimals).
 * A charge over the per-charge limit is declined.
 */
@RestController
public class PaymentServiceController {
    private static final Logger log = LoggerFactory.getLogger("payment-service");

    /** The largest amount of one charge, per currency (major units). */
    private static final Map<String, BigDecimal> LIMITS = Map.of(
            "USD", new BigDecimal("5000"),
            "EUR", new BigDecimal("4600"),
            "GBP", new BigDecimal("4000"),
            "JPY", new BigDecimal("750000"),
            "KWD", new BigDecimal("1500"));

    private final PaymentCallLog calls;

    public PaymentServiceController(PaymentCallLog calls) {
        this.calls = calls;
    }

    @PostMapping("/payment-service/charges")
    public ChargeResponse charge(@RequestBody ChargeRequest request,
            @RequestHeader(value = CorrelationId.HEADER, required = false) String received) {
        int digits = Currency.getInstance(request.currency()).getDefaultFractionDigits();
        BigDecimal amount = BigDecimal.valueOf(request.amountMinor(), digits);
        log.info("Charge request for order {}: {} minor units of {} = {} {}", request.orderRef(),
                request.amountMinor(), request.currency(), amount.toPlainString(), request.currency());
        BigDecimal limit = LIMITS.get(request.currency());
        ChargeResponse response;
        if (request.amountMinor() <= 0) {
            log.warn("Order {} declined: the amount must be positive", request.orderRef());
            response = new ChargeResponse(request.orderRef(), "DECLINED", "invalid-amount");
        } else if (amount.compareTo(limit) > 0) {
            log.warn("Order {} declined: {} {} is over the per-charge limit of {} {}", request.orderRef(),
                    amount.toPlainString(), request.currency(), limit.toPlainString(), request.currency());
            response = new ChargeResponse(request.orderRef(), "DECLINED", "amount-over-limit");
        } else {
            log.info("Order {} approved: {} {}", request.orderRef(), amount.toPlainString(), request.currency());
            response = new ChargeResponse(request.orderRef(), "APPROVED", null);
        }
        calls.received(request.orderRef(), request.amountMinor(), request.currency(), response.status(), received);
        return response;
    }
}
