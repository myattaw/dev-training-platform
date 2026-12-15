package com.pracstack.checkout.payment;

import com.pracstack.checkout.tracing.CorrelationId;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Calls the payment service over HTTP (provided, read-only) with the RestClient built in
 * PaymentClientConfig. Throws PaymentUnavailableException when the call fails.
 */
@Component
public class PaymentClient {
    private final RestClient paymentRestClient;
    private final PaymentCallLog calls;

    public PaymentClient(@Qualifier("paymentRestClient") RestClient paymentRestClient, PaymentCallLog calls) {
        this.paymentRestClient = paymentRestClient;
        this.calls = calls;
    }

    public ChargeResponse charge(String orderRef, long amountMinor, String currency) {
        calls.caller(orderRef, MDC.get(CorrelationId.MDC_KEY));
        try {
            return paymentRestClient.post()
                    .uri("/payment-service/charges")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new ChargeRequest(orderRef, amountMinor, currency))
                    .retrieve()
                    .body(ChargeResponse.class);
        } catch (RestClientException e) {
            throw new PaymentUnavailableException(e.getMessage());
        }
    }
}
