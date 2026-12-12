package com.pracstack.checkout.service;

import java.math.BigDecimal;

/** A stored PENDING_PAYMENT order whose stock is taken, and the amount to charge. */
public record Reservation(long orderId, BigDecimal amount) {}
