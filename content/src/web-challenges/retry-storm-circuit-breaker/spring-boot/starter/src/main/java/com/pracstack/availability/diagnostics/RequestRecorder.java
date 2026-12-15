package com.pracstack.availability.diagnostics;

import com.pracstack.availability.inventory.FakeInventory;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/** Diagnostics (provided): the inventory calls and backoff sleeps of the request running on this thread. */
@Component
public class RequestRecorder {
    /** What one request did. */
    public record Recording(String method, String path, List<FakeInventory.Call> calls, List<Long> sleepsMs) {}

    private final ThreadLocal<Recording> current = new ThreadLocal<>();
    private volatile Recording last;

    void start(String method, String path) {
        current.set(new Recording(method, path, new ArrayList<>(), new ArrayList<>()));
    }

    void end() {
        last = current.get();
        current.remove();
    }

    public void inventoryCall(FakeInventory.Call call) {
        Recording r = current.get();
        if (r != null) r.calls().add(call);
    }

    public void sleep(long ms) {
        Recording r = current.get();
        if (r != null) r.sleepsMs().add(ms);
    }

    public Recording last() {
        return last;
    }

    void clear() {
        last = null;
    }
}
