package com.pracstack.reports.diagnostics;

import com.pracstack.reports.reports.FakeClock;
import com.pracstack.reports.reports.Regions;
import com.pracstack.reports.reports.ReportCalculator;
import com.pracstack.reports.reports.ReportCalculator.Computation;
import com.pracstack.reports.reports.ReportService;
import com.pracstack.reports.reports.SalesReport;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Diagnostics (provided).
 *
 * <ul>
 *   <li>GET /api/_diagnostics/computations/last-request: report computations
 *       during the last request;</li>
 *   <li>POST /api/_diagnostics/load?requests=12&amp;regions=emea,apac: the top of
 *       the hour. Moves the cache clock 60 minutes (every cached report expires),
 *       then calls ReportService.getReport from that many threads at the same
 *       moment (regions taken in turn) and reports what happened;</li>
 *   <li>POST /api/_diagnostics/clock/advance?minutes=61: moves the cache clock;</li>
 *   <li>POST /api/_diagnostics/fail-next-computation?region=emea: the next
 *       computation of the region fails like a database timeout.</li>
 * </ul>
 */
@RestController
public class DiagnosticsController {
    private static final long WAIT_MILLIS = 4000;

    private final ReportService reports;
    private final ReportCalculator calculator;
    private final FakeClock clock;

    public DiagnosticsController(ReportService reports, ReportCalculator calculator, FakeClock clock) {
        this.reports = reports;
        this.calculator = calculator;
        this.clock = clock;
    }

    @GetMapping("/api/_diagnostics/computations/last-request")
    public ResponseEntity<Map<String, Object>> lastRequest() {
        ComputationsFilter.LastRequest last = ComputationsFilter.last();
        if (last == null) {
            return ResponseEntity.status(404).body(Map.of("message", "No request has been measured yet."));
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("method", last.method());
        body.put("path", last.path());
        body.put("computations", last.computations());
        body.put("servedFromCache", last.computations() == 0);
        return ResponseEntity.ok(body);
    }

    @PostMapping("/api/_diagnostics/clock/advance")
    public Map<String, Object> advance(@RequestParam(defaultValue = "61") int minutes) {
        int bounded = Math.max(1, Math.min(24 * 60, minutes));
        return Map.of("clock", clock.advance(Duration.ofMinutes(bounded)).toString());
    }

    @PostMapping("/api/_diagnostics/fail-next-computation")
    public ResponseEntity<Map<String, Object>> failNext(@RequestParam(defaultValue = "") String region) {
        String code = region.strip().toLowerCase(Locale.ROOT);
        if (!Regions.ALL.contains(code)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Unknown region.", "regions", Regions.ALL));
        }
        calculator.failNextComputation(code);
        return ResponseEntity.ok(Map.of("region", code, "nextComputationFails", true));
    }

    @PostMapping("/api/_diagnostics/load")
    public ResponseEntity<Map<String, Object>> load(@RequestParam(defaultValue = "12") int requests,
            @RequestParam(defaultValue = "emea") String regions) throws InterruptedException {
        int n = Math.max(1, Math.min(24, requests));
        List<String> codes = new ArrayList<>(new LinkedHashSet<>(Arrays.stream(regions.split(","))
                .map(r -> r.strip().toLowerCase(Locale.ROOT)).filter(r -> !r.isEmpty()).toList()));
        if (codes.isEmpty() || !Regions.ALL.containsAll(codes)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Unknown region.", "regions", Regions.ALL));
        }
        String now = clock.advance(Duration.ofMinutes(60)).toString();
        System.out.println("[load] top of the hour (" + now + "): " + n + " simultaneous requests for " + codes);
        int before = calculator.finished();

        ExecutorService threads = Executors.newFixedThreadPool(n);
        CountDownLatch ready = new CountDownLatch(n);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<SalesReport>> results = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            String region = codes.get(i % codes.size());
            results.add(threads.submit(() -> {
                ready.countDown();
                go.await();
                return reports.getReport(region);
            }));
        }
        ready.await();
        go.countDown();

        long deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(WAIT_MILLIS);
        Map<String, SalesReport> expected = new LinkedHashMap<>();
        int failed = 0;
        boolean allCorrect = true;
        Set<String> errors = new LinkedHashSet<>();
        for (int i = 0; i < n; i++) {
            String region = codes.get(i % codes.size());
            try {
                SalesReport report = results.get(i).get(Math.max(0, deadline - System.nanoTime()), TimeUnit.NANOSECONDS);
                SalesReport want = expected.computeIfAbsent(region, calculator::expected);
                if (!matches(report, want)) {
                    allCorrect = false;
                    errors.add("A " + region + " caller got " + report + "; expected " + want);
                }
            } catch (TimeoutException e) {
                failed++;
                errors.add("No answer within " + WAIT_MILLIS + " ms");
            } catch (Exception e) {
                failed++;
                Throwable cause = NestedExceptionUtils.getMostSpecificCause(e);
                errors.add(cause.getClass().getSimpleName() + ": " + cause.getMessage());
            }
        }
        threads.shutdownNow();

        List<Computation> made = calculator.finishedSince(before);
        Map<String, Integer> perRegion = new LinkedHashMap<>();
        for (String code : codes) perRegion.put(code, 0);
        for (Computation c : made) perRegion.merge(c.region(), 1, Integer::sum);
        int maxPerRegion = 0;
        for (String code : codes) {
            maxPerRegion = Math.max(maxPerRegion, maxOverlap(made.stream().filter(c -> c.region().equals(code)).toList()));
        }
        boolean regionsConcurrent = false;
        for (Computation a : made) {
            for (Computation b : made) {
                if (!a.region().equals(b.region()) && a.startNanos() < b.endNanos() && b.startNanos() < a.endNanos()) {
                    regionsConcurrent = true;
                }
            }
        }
        boolean singleFlight = maxPerRegion <= 1 && perRegion.values().stream().allMatch(count -> count == 1);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("requests", n);
        body.put("regions", codes);
        body.put("clock", now);
        body.put("succeeded", n - failed);
        body.put("failed", failed);
        body.put("errors", List.copyOf(errors));
        body.put("computations", made.size());
        body.put("computationsPerRegion", perRegion);
        body.put("maxConcurrentComputations", maxOverlap(made));
        body.put("maxConcurrentPerRegion", maxPerRegion);
        body.put("regionsComputedConcurrently", regionsConcurrent);
        body.put("singleFlight", singleFlight);
        body.put("allCorrect", allCorrect && failed == 0);
        System.out.println("[load] " + body);
        return ResponseEntity.ok(body);
    }

    private static boolean matches(SalesReport got, SalesReport want) {
        return got != null && got.region().equals(want.region()) && got.orders() == want.orders()
                && got.totalSales().compareTo(want.totalSales()) == 0 && got.generatedAt().equals(want.generatedAt());
    }

    /** The largest number of computations that were running at the same moment. */
    private static int maxOverlap(List<Computation> computations) {
        int max = 0;
        for (Computation a : computations) {
            int running = 0;
            for (Computation b : computations) {
                if (b.startNanos() <= a.startNanos() && a.startNanos() < b.endNanos()) running++;
            }
            max = Math.max(max, running);
        }
        return max;
    }
}
