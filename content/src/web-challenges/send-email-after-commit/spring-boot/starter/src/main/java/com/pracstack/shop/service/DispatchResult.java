package com.pracstack.shop.service;

/** What one relay run did: messages sent, and messages that failed (still pending). */
public record DispatchResult(int sent, int failed) {
}
