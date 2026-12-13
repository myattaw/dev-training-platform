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
        // "The inventory service is flaky": try again right away, up to 5 times.
        InventoryException failure = null;
        for (int attempt = 1; attempt <= 5; attempt++) {
            try {
                return inventory.fetchStock(sku);
            } catch (InventoryException e) {
                failure = e;
                log.warn("Inventory attempt {} for {} failed: {}", attempt, sku, e.getMessage());
            }
        }
        throw failure;
        // END EDITABLE: retry-loop
    }
}
