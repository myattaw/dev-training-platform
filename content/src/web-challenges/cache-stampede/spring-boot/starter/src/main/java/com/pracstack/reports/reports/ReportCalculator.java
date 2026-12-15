package com.pracstack.reports.reports;

import com.pracstack.reports.data.SaleOrderRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;

/**
 * The expensive part (provided, read-only): computes a region's sales report.
 * In production this is a set of heavy queries that take seconds; here it reads
 * the database and then takes {@link #COMPUTE_MILLIS} ms. Every computation is
 * recorded (region, start, end) for the diagnostics and printed to the Output tab.
 * It is safe to call from many threads.
 */
@Component
public class ReportCalculator {
    public static final long COMPUTE_MILLIS = 300;

    /** One computation: when it ran (System.nanoTime) and whether it failed. */
    public record Computation(String region, long startNanos, long endNanos, boolean failed) {}

    private final SaleOrderRepository orders;
    private final FakeClock clock;
    private final List<Computation> computations = new ArrayList<>();
    private final Set<String> failNext = ConcurrentHashMap.newKeySet();
    private final AtomicInteger running = new AtomicInteger();

    public ReportCalculator(SaleOrderRepository orders, FakeClock clock) {
        this.orders = orders;
        this.clock = clock;
    }

    /**
     * Computes the report of the region, generated "now" by the cache clock.
     * Throws ReportUnavailableException when the database times out (which the
     * diagnostics can simulate for the next computation of a region).
     */
    public SalesReport compute(String region) {
        long start = System.nanoTime();
        int now = running.incrementAndGet();
        System.out.println("[report] computing " + region + " (" + now + " computation(s) running)");
        boolean failed = true;
        try {
            long count = orders.countByRegion(region);
            BigDecimal total = orders.totalByRegion(region);
            Thread.sleep(COMPUTE_MILLIS);
            if (failNext.remove(region)) {
                throw new ReportUnavailableException(
                        "The sales database timed out while computing the " + region + " report.");
            }
            failed = false;
            return new SalesReport(region, count, total.setScale(2), clock.now().toString());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ReportUnavailableException("The " + region + " report was interrupted.");
        } finally {
            running.decrementAndGet();
            long end = System.nanoTime();
            synchronized (computations) {
                computations.add(new Computation(region, start, end, failed));
            }
            System.out.println("[report] " + region + (failed ? " FAILED" : " done") + " after "
                    + (end - start) / 1_000_000 + " ms");
        }
    }

    /** The figures a report of the region must show right now (diagnostics: instant, not recorded). */
    public SalesReport expected(String region) {
        return new SalesReport(region, orders.countByRegion(region), orders.totalByRegion(region).setScale(2),
                clock.now().toString());
    }

    /** Makes the next computation of the region fail (diagnostics). */
    public void failNextComputation(String region) {
        failNext.add(region);
    }

    /** How many computations have finished (diagnostics). */
    public int finished() {
        synchronized (computations) {
            return computations.size();
        }
    }

    /** The computations that finished after the first {@code index} (diagnostics). */
    public List<Computation> finishedSince(int index) {
        synchronized (computations) {
            return List.copyOf(computations.subList(Math.min(index, computations.size()), computations.size()));
        }
    }
}
