package com.pracstack.payments.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

/**
 * One Idempotency-Key and the outcome of the first request that used it.
 *
 * The table has a UNIQUE constraint on idempotency_key: the database refuses a
 * second row with the same key, even when two requests insert it at the same
 * moment. Saving this record (and flushing it) before charging is what makes
 * the "charge at most once" guarantee hold under concurrency; the duplicate
 * insert fails with a DataIntegrityViolationException, answered with 409 by
 * ApiExceptionHandler.
 *
 * While the first request is still running, responseStatus and paymentId are
 * null ("in progress"); complete(...) stores the outcome.
 */
@Entity
@Table(name = "idempotency_records",
        uniqueConstraints = @UniqueConstraint(name = "uk_idempotency_key", columnNames = "idempotency_key"))
public class IdempotencyRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "idempotency_key", nullable = false, length = 255)
    private String idempotencyKey;

    /** SHA-256 of the request body (see RequestFingerprint). */
    @Column(nullable = false, length = 64)
    private String requestFingerprint;

    /** The HTTP status of the stored response; null while the first request is in progress. */
    private Integer responseStatus;

    /** The payment the stored response shows; null while in progress. */
    private Long paymentId;

    @Column(nullable = false)
    private Instant createdAt;

    protected IdempotencyRecord() {
    }

    /** A new, in-progress record for a key and a request fingerprint. */
    public IdempotencyRecord(String idempotencyKey, String requestFingerprint) {
        this.idempotencyKey = idempotencyKey;
        this.requestFingerprint = requestFingerprint;
        this.createdAt = Instant.now();
    }

    /** Stores the outcome of the first request: its HTTP status and the payment it returned. */
    public void complete(int responseStatus, long paymentId) {
        this.responseStatus = responseStatus;
        this.paymentId = paymentId;
    }

    /** True once complete(...) was called. */
    public boolean isCompleted() {
        return responseStatus != null;
    }

    public Long getId() {
        return id;
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public String getRequestFingerprint() {
        return requestFingerprint;
    }

    public Integer getResponseStatus() {
        return responseStatus;
    }

    public Long getPaymentId() {
        return paymentId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
