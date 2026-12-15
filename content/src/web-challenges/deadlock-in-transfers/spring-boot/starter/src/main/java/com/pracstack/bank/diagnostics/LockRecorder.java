package com.pracstack.bank.diagnostics;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.BrokenBarrierException;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.stereotype.Component;

/**
 * Test support for the concurrency diagnostics (provided, not part of the
 * fix). Outside a diagnostics run it does nothing.
 *
 * <p>During {@code POST /api/_diagnostics/concurrent-transfers} each of the two
 * transfer threads is recorded: the ids of the accounts it locked, in order.
 * After its FIRST lock, each thread waits (at most {@code maxWaitMs}) until the
 * other thread has taken its first lock too. That forces the worst timing a
 * production system eventually hits by chance: both transfers hold one lock
 * before either asks for its second. If the other thread cannot take its first
 * lock (because it is waiting for the same row), the wait simply times out and
 * the transfer continues.
 */
@Component
public class LockRecorder {
    private static final class Session {
        final List<Long> locked = new ArrayList<>();
        final CyclicBarrier firstLocks;
        final long maxWaitMs;
        boolean waited;

        Session(CyclicBarrier firstLocks, long maxWaitMs) {
            this.firstLocks = firstLocks;
            this.maxWaitMs = maxWaitMs;
        }
    }

    private final ThreadLocal<Session> current = new ThreadLocal<>();

    /** Starts recording the current thread. */
    void begin(CyclicBarrier firstLocks, long maxWaitMs) {
        current.set(new Session(firstLocks, maxWaitMs));
    }

    /** Stops recording the current thread and returns the ids it locked, in order. */
    List<Long> end() {
        Session session = current.get();
        current.remove();
        return session == null ? List.of() : List.copyOf(session.locked);
    }

    /** Called by AccountLocks after every lock it acquired. */
    public void locked(long accountId) {
        Session session = current.get();
        if (session == null) return;
        session.locked.add(accountId);
        if (session.waited) return;
        session.waited = true;
        try {
            session.firstLocks.await(session.maxWaitMs, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (BrokenBarrierException | TimeoutException e) {
            // The other transfer could not take its first lock in time: carry on.
        }
    }
}
