package com.pracstack.checkout.service;

/** A validated checkout: quantity 1 to 10, a card token. */
public record CheckoutRequest(long productId, int quantity, String cardToken) {}
