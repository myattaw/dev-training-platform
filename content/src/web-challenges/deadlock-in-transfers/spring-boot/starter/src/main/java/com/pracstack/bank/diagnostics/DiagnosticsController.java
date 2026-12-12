package com.pracstack.bank.diagnostics;

import com.pracstack.bank.data.AccountRepository;
import com.pracstack.bank.service.TransferResult;
import com.pracstack.bank.service.TransferService;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only diagnostics used by the tests (provided; you can call them from
 * the HTTP client too).
 *
 * <p>{@code POST /api/_diagnostics/concurrent-transfers} runs two transfers at
 * the same time on two threads, in opposite directions: A to B and B to A,
 * each through {@link TransferService#transfer}, with the worst timing forced
 * by {@link LockRecorder}. It answers with each transfer's outcome, the order
 * in which it locked accounts, the final balances, and a verdict.
 *
 * <p>{@code GET /api/_diagnostics/ledger} sums all balances (money must be
 * conserved) and counts negative balances.
 */
@RestController
@RequestMapping("/api/_diagnostics")
public class DiagnosticsController {
    /** How long a transfer waits after its first lock for the other one to take its first lock. */
    private static final long FIRST_LOCK_WAIT_MS = 800;
    private static final long RUN_TIMEOUT_MS = 4500;

    public record ConcurrentTransfersRequest(Long accountA, Long accountB, BigDecimal amountAToB, BigDecimal amountBToA) {
    }

    private final TransferService transfers;
    private final AccountRepository accounts;
    private final LockRecorder recorder;

    public DiagnosticsController(TransferService transfers, AccountRepository accounts, LockRecorder recorder) {
        this.transfers = transfers;
        this.accounts = accounts;
        this.recorder = recorder;
    }

    @PostMapping("/concurrent-transfers")
    public ResponseEntity<?> concurrentTransfers(@RequestBody ConcurrentTransfersRequest request) throws Exception {
        if (request.accountA() == null || request.accountB() == null || request.accountA().equals(request.accountB())
                || request.amountAToB() == null || request.amountBToA() == null
                || request.amountAToB().signum() <= 0 || request.amountBToA().signum() <= 0) {
            return ResponseEntity.badRequest().body(Map.of("message",
                    "Send { accountA, accountB, amountAToB, amountBToA }: two different accounts and two positive amounts."));
        }
        long a = request.accountA();
        long b = request.accountB();
        CyclicBarrier firstLocks = new CyclicBarrier(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<Map<String, Object>> first = pool.submit(() -> run(start, firstLocks, a, b, request.amountAToB()));
            Future<Map<String, Object>> second = pool.submit(() -> run(start, firstLocks, b, a, request.amountBToA()));
            start.countDown();
            List<Map<String, Object>> results = new ArrayList<>();
            long deadline = System.currentTimeMillis() + RUN_TIMEOUT_MS;
            for (Future<Map<String, Object>> future : List.of(first, second)) {
                try {
                    results.add(future.get(Math.max(1, deadline - System.currentTimeMillis()), TimeUnit.MILLISECONDS));
                } catch (TimeoutException e) {
                    results.add(Map.of("outcome", "timed-out", "lockOrder", List.of(), "lockedInAscendingOrder", false));
                }
            }
            long lockFailures = results.stream().filter(r -> !isFinished(r)).count();
            boolean ascending = results.stream().allMatch(r -> Boolean.TRUE.equals(r.get("lockedInAscendingOrder")));
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("transfers", results);
            body.put("accounts", List.of(balance(a), balance(b)));
            body.put("lockFailures", lockFailures);
            body.put("locksInAscendingOrder", ascending);
            body.put("deadlockFree", lockFailures == 0 && ascending);
            return ResponseEntity.ok(body);
        } finally {
            pool.shutdownNow();
        }
    }

    @GetMapping("/ledger")
    public Map<String, Object> ledger() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("accounts", accounts.count());
        body.put("total", accounts.totalBalance());
        body.put("negativeBalances", accounts.countByBalanceLessThan(BigDecimal.ZERO));
        return body;
    }

    private Map<String, Object> run(CountDownLatch start, CyclicBarrier firstLocks, long from, long to, BigDecimal amount)
            throws InterruptedException {
        start.await();
        recorder.begin(firstLocks, FIRST_LOCK_WAIT_MS);
        long started = System.nanoTime();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("from", from);
        out.put("to", to);
        out.put("amount", amount);
        try {
            TransferResult result = transfers.transfer(from, to, amount);
            out.put("outcome", switch (result) {
                case TransferResult.Completed completed -> "completed";
                case TransferResult.InsufficientFunds insufficient -> "insufficient-funds";
                case TransferResult.AccountNotFound notFound -> "account-not-found";
            });
            out.put("error", null);
        } catch (RuntimeException e) {
            out.put("outcome", "failed");
            out.put("error", e.getClass().getSimpleName());
        } finally {
            List<Long> order = recorder.end();
            out.put("lockOrder", order);
            out.put("lockedInAscendingOrder", ascending(order, out.get("outcome"), from, to));
            out.put("elapsedMs", (System.nanoTime() - started) / 1_000_000);
        }
        return out;
    }

    /** Strictly ascending ids; a completed transfer must have locked both of its accounts. */
    private static boolean ascending(List<Long> order, Object outcome, long from, long to) {
        for (int i = 1; i < order.size(); i++) {
            if (order.get(i) <= order.get(i - 1)) return false;
        }
        if ("completed".equals(outcome)) return order.contains(from) && order.contains(to);
        return true;
    }

    private static boolean isFinished(Map<String, Object> result) {
        Object outcome = result.get("outcome");
        return !"failed".equals(outcome) && !"timed-out".equals(outcome);
    }

    private Map<String, Object> balance(long id) {
        Map<String, Object> account = new LinkedHashMap<>();
        account.put("id", id);
        account.put("balance", accounts.findById(id).map(x -> x.getBalance()).orElse(null));
        return account;
    }
}
