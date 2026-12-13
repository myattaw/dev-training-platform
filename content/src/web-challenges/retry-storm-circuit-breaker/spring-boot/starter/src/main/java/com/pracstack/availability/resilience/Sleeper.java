package com.pracstack.availability.resilience;

import java.time.Duration;

/** Waits between attempts (provided). Use this instead of Thread.sleep. */
public interface Sleeper {
    void sleep(Duration duration);
}
