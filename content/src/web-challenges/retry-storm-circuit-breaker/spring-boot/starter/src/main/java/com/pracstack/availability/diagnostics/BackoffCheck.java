package com.pracstack.availability.diagnostics;

import com.pracstack.availability.resilience.RetryPolicy;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Diagnostics (provided): GET /api/_diagnostics/backoff-check asks RetryPolicy.backoffDelay
 * for retries 1 to 7, 200 times each, and checks the delays against the contract:
 * min(MAX_DELAY, BASE_DELAY x 2^(retry-1)) x a random factor from 1 - JITTER to 1 + JITTER.
 */
class BackoffCheck {
    private static final int RETRIES = 7;
    private static final int SAMPLES = 200;

    private final RetryPolicy policy;

    BackoffCheck(RetryPolicy policy) {
        this.policy = policy;
    }

    /** The delay without jitter. */
    static long nominalMs(int retry) {
        long base = RetryPolicy.BASE_DELAY.toMillis();
        long cap = RetryPolicy.MAX_DELAY.toMillis();
        return retry > 20 ? cap : Math.min(cap, base << (retry - 1));
    }

    static boolean inRange(int retry, long ms) {
        double nominal = nominalMs(retry);
        return ms >= Math.floor(nominal * (1 - RetryPolicy.JITTER)) - 1
                && ms <= Math.ceil(nominal * (1 + RetryPolicy.JITTER)) + 1;
    }

    Map<String, Object> run() {
        List<Long> nominal = new ArrayList<>();
        List<Long> min = new ArrayList<>();
        List<Long> max = new ArrayList<>();
        List<Double> average = new ArrayList<>();
        boolean withinRange = true;
        boolean jittered = true;
        String error = null;
        try {
            for (int retry = 1; retry <= RETRIES; retry++) {
                long lo = Long.MAX_VALUE;
                long hi = Long.MIN_VALUE;
                long sum = 0;
                Set<Long> distinct = new HashSet<>();
                for (int i = 0; i < SAMPLES; i++) {
                    long ms = policy.backoffDelay(retry).toMillis();
                    lo = Math.min(lo, ms);
                    hi = Math.max(hi, ms);
                    sum += ms;
                    distinct.add(ms);
                    withinRange &= inRange(retry, ms);
                }
                nominal.add(nominalMs(retry));
                min.add(lo);
                max.add(hi);
                average.add((double) sum / SAMPLES);
                jittered &= distinct.size() >= 5;
            }
        } catch (RuntimeException e) {
            error = e.getClass().getSimpleName() + ": " + e.getMessage();
        }
        boolean complete = error == null;
        boolean increasing = complete;
        for (int i = 0; complete && i < 4; i++) increasing &= average.get(i) < average.get(i + 1);
        boolean capped = complete;
        long ceiling = (long) Math.ceil(RetryPolicy.MAX_DELAY.toMillis() * (1 + RetryPolicy.JITTER)) + 1;
        for (int i = 4; complete && i < RETRIES; i++) capped &= max.get(i) <= ceiling;
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("nominalMs", nominal);
        body.put("minMs", min);
        body.put("maxMs", max);
        body.put("increasing", increasing);
        body.put("capped", capped);
        body.put("jittered", complete && jittered);
        body.put("withinRange", complete && withinRange);
        body.put("ok", complete && increasing && capped && jittered && withinRange);
        if (error != null) body.put("error", error);
        return body;
    }
}
