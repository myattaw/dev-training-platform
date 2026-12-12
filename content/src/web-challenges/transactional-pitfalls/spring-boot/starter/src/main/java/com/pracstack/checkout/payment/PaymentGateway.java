package com.pracstack.checkout.payment;

import java.math.BigDecimal;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * A fake card processor (provided, read-only). The test card tokens:
 * "tok_declined" is declined with reason "card-declined", "tok_no_funds" with
 * "insufficient-funds"; every other token is charged successfully.
 */
@Component
public class PaymentGateway {
    private static final Logger log = LoggerFactory.getLogger(PaymentGateway.class);

    public void charge(String paymentToken, BigDecimal amount) throws PaymentDeclinedException {
        switch (paymentToken) {
            case "tok_declined" -> throw new PaymentDeclinedException("card-declined");
            case "tok_no_funds" -> throw new PaymentDeclinedException("insufficient-funds");
            default -> log.info("Charged {} to card {}", amount, paymentToken);
        }
    }
}
