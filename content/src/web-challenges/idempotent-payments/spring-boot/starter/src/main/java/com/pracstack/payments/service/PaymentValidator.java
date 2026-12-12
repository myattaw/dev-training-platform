package com.pracstack.payments.service;

import com.pracstack.payments.web.PaymentRequest;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Validates a payment body: orderId (1-50 characters), amount (a positive
 * decimal string with exactly two decimals, e.g. "25.00"), currency (three
 * capital letters) and cardToken (1-100 characters) are required.
 */
@Component
public class PaymentValidator {
    public Map<String, List<String>> validate(PaymentRequest request) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        if (request.orderId() == null || request.orderId().isBlank() || request.orderId().length() > 50) {
            errors.put("orderId", List.of("orderId is required (1-50 characters)."));
        }
        if (request.amount() == null || !request.amount().matches("\\d{1,8}\\.\\d{2}")
                || new BigDecimal(request.amount()).signum() <= 0) {
            errors.put("amount", List.of("amount must be a positive decimal string with two decimals, e.g. \"25.00\"."));
        }
        if (request.currency() == null || !request.currency().matches("[A-Z]{3}")) {
            errors.put("currency", List.of("currency must be a three-letter code such as USD."));
        }
        if (request.cardToken() == null || request.cardToken().isBlank() || request.cardToken().length() > 100) {
            errors.put("cardToken", List.of("cardToken is required."));
        }
        return errors;
    }
}
