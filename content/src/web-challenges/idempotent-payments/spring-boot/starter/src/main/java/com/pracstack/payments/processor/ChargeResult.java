package com.pracstack.payments.processor;

/** What the payment processor answered: approved with a reference, or declined with a reason. */
public record ChargeResult(boolean approved, String reference, String declineReason) {
}
