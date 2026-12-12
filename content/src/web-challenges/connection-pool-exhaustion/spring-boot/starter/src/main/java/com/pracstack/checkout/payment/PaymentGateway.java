package com.pracstack.checkout.payment;

import com.pracstack.checkout.diagnostics.GatewayCallLog;
import java.math.BigDecimal;
import org.springframework.stereotype.Component;

/**
 * The external payment provider (a fake, provided). Like the real one, it answers
 * in about 800 ms. The card token "tok_declined" is declined; every other token is
 * approved with the reference "PAY-" + orderId.
 *
 * <p>For diagnostics, every call records whether the calling thread had a database
 * transaction open and how many pooled connections were in use (GatewayCallLog).
 */
@Component
public class PaymentGateway {
    public static final long LATENCY_MILLIS = 800;
    public static final String DECLINED_TOKEN = "tok_declined";

    private final GatewayCallLog log;

    public PaymentGateway(GatewayCallLog log) {
        this.log = log;
    }

    public PaymentResult charge(long orderId, BigDecimal amount, String cardToken) {
        log.record(orderId, amount);
        try {
            Thread.sleep(LATENCY_MILLIS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return DECLINED_TOKEN.equals(cardToken) ? PaymentResult.declined() : PaymentResult.approved("PAY-" + orderId);
    }
}
