package com.pracstack.availability.inventory;

import com.pracstack.availability.diagnostics.RequestRecorder;
import com.pracstack.availability.resilience.AdjustableClock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * The inventory service (provided, read-only): a fake of the warehouse's HTTP API
 * whose failures can be scripted from the diagnostics endpoints. Products SKU-100
 * to SKU-199 exist; another SKU-number answers 404 and a malformed SKU 400.
 * Every call is logged with the time of the application's clock.
 */
@Component
public class FakeInventory {
    /** One call to the inventory service. */
    public record Call(long atMs, String sku, String outcome) {}

    private static final Logger log = LoggerFactory.getLogger("inventory");
    private static final Pattern SKU = Pattern.compile("SKU-\\d{3,6}");

    private final AdjustableClock clock;
    private final RequestRecorder recorder;
    private final List<Call> calls = new ArrayList<>();
    private final AtomicInteger total = new AtomicInteger();
    private int failNext;
    private boolean down;
    private String failure = "503";
    private volatile long answerDelayMs;

    public FakeInventory(AdjustableClock clock, RequestRecorder recorder) {
        this.clock = clock;
        this.recorder = recorder;
    }

    /** GET /stock/{sku} on the inventory service. Throws InventoryException for an error status or a timeout. */
    public StockLevel fetchStock(String sku) {
        String outcome;
        synchronized (this) {
            if (down) {
                outcome = failure;
            } else if (failNext > 0) {
                failNext--;
                outcome = failure;
            } else {
                outcome = "ok";
            }
        }
        if (outcome.equals("ok")) {
            if (!SKU.matcher(sku).matches()) {
                outcome = "400";
            } else if (stockOf(sku) < 0) {
                outcome = "404";
            }
        }
        if (outcome.equals("timeout")) clock.advance(Duration.ofSeconds(1)); // the client waited 1 s
        Call call = new Call(clock.elapsedMillis(), sku, outcome);
        synchronized (this) {
            calls.add(call);
        }
        total.incrementAndGet();
        recorder.inventoryCall(call);
        log.info("t={} ms GET /stock/{} -> {}", call.atMs(), sku, outcome);
        if (outcome.equals("ok")) {
            long delay = answerDelayMs;
            if (delay > 0) {
                try {
                    Thread.sleep(delay);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }
            return new StockLevel(sku, stockOf(sku));
        }
        if (outcome.equals("timeout")) {
            throw new InventoryException(0, true, sku, "inventory call timed out after 1 s");
        }
        int status = Integer.parseInt(outcome);
        throw new InventoryException(status, false, sku, "inventory service answered HTTP " + status);
    }

    /** Units in stock for SKU-100 to SKU-199, -1 for an unknown product. */
    static int stockOf(String sku) {
        int n = Integer.parseInt(sku.substring(4));
        return n >= 100 && n <= 199 ? (n * 7) % 23 : -1;
    }

    // ---- scripting (diagnostics) ----

    public synchronized void script(Integer failNext, Boolean down, String failure) {
        if (failure != null) this.failure = failure;
        if (failNext != null) this.failNext = failNext;
        if (down != null) this.down = down;
        log.info("Inventory script: failNext={}, down={}, failure={}", this.failNext, this.down, this.failure);
    }

    public synchronized Object[] settings() {
        return new Object[] {failNext, down, failure};
    }

    public void setAnswerDelayMs(long ms) {
        answerDelayMs = ms;
    }

    public synchronized void reset() {
        failNext = 0;
        down = false;
        failure = "503";
        answerDelayMs = 0;
        calls.clear();
        total.set(0);
    }

    public int totalCalls() {
        return total.get();
    }
}
