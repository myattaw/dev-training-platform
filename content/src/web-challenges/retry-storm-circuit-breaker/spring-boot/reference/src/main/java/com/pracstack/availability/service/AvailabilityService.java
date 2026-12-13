package com.pracstack.availability.service;

// BEGIN EDITABLE: imports
import com.pracstack.availability.inventory.FakeInventory;
import com.pracstack.availability.inventory.InventoryException;
import com.pracstack.availability.inventory.StockLevel;
import com.pracstack.availability.resilience.CircuitBreaker;
import com.pracstack.availability.resilience.CircuitOpenException;
import com.pracstack.availability.resilience.InventoryCircuit;
import com.pracstack.availability.resilience.RetryPolicy;
import com.pracstack.availability.resilience.Sleeper;
// END EDITABLE: imports
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/** Product availability for the product page, from the inventory service. */
@Service
public class AvailabilityService {
    private static final Logger log = LoggerFactory.getLogger(AvailabilityService.class);

    private final FakeInventory inventory;
    private final RetryPolicy policy;
    private final Sleeper sleeper;
    private final InventoryCircuit circuit;

    public AvailabilityService(FakeInventory inventory, RetryPolicy policy, Sleeper sleeper,
            InventoryCircuit circuit) {
        this.inventory = inventory;
        this.policy = policy;
        this.sleeper = sleeper;
        this.circuit = circuit;
    }

    /**
     * The stock of one product. Throws InventoryException when the inventory
     * service fails, or CircuitOpenException when the circuit is open.
     */
    public StockLevel availability(String sku) {
        // BEGIN EDITABLE: retry-loop
        CircuitBreaker breaker = circuit.current();
        for (int attempt = 1; ; attempt++) {
            if (!breaker.allowRequest()) {
                throw new CircuitOpenException(breaker.retryAfterSeconds());
            }
            try {
                StockLevel stock = inventory.fetchStock(sku);
                breaker.onSuccess();
                return stock;
            } catch (InventoryException e) {
                if (!policy.isRetryable(e)) {
                    breaker.onSuccess(); // the service answered: it is up
                    throw e;
                }
                breaker.onFailure();
                log.warn("Inventory attempt {} of {} for {} failed: {}", attempt, RetryPolicy.MAX_ATTEMPTS, sku,
                        e.getMessage());
                if (attempt >= RetryPolicy.MAX_ATTEMPTS) throw e;
                sleeper.sleep(policy.backoffDelay(attempt));
            }
        }
        // END EDITABLE: retry-loop
    }
}
