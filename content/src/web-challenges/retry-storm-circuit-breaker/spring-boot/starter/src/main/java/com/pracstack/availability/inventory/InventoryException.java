package com.pracstack.availability.inventory;

/**
 * A failed call to the inventory service (provided): an HTTP error status, or a
 * timeout (no answer within the client's 1-second timeout; {@code status()} is 0).
 */
public class InventoryException extends RuntimeException {
    private final int status;
    private final boolean timeout;
    private final String sku;

    public InventoryException(int status, boolean timeout, String sku, String message) {
        super(message);
        this.status = status;
        this.timeout = timeout;
        this.sku = sku;
    }

    /** The HTTP status the inventory service answered with (400, 404, 500, 502, 503, 504), or 0 for a timeout. */
    public int status() {
        return status;
    }

    /** True when the call timed out (no answer at all). */
    public boolean isTimeout() {
        return timeout;
    }

    public String sku() {
        return sku;
    }
}
