package com.pracstack.billing.diagnostics;

import com.pracstack.billing.schedule.BillingSchedule;
import com.pracstack.billing.schedule.ScheduledJobs;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only diagnostics (provided): runs the scheduler on a fake clock.
 * GET /api/_diagnostics/simulate-scheduler?job=nightly-billing&from=2026-10-31T04:00:00Z&to=2026-11-03T05:00:00Z
 * ticks every 5 minutes from `from` (inclusive) to `to` (exclusive), calls
 * BillingSchedule.isDue(jobTime, tick, lastRun) at each tick, and remembers a
 * run whenever it returns true. Returns { "job", "time", "zone", "count",
 * "runs": [{ "instant": "2026-11-01T05:30:00Z", "local": "2026-11-01T01:30:00-04:00" }] }.
 */
@RestController
@RequestMapping("/api/_diagnostics")
public class SchedulerSimulationController {
    private static final DateTimeFormatter LOCAL = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssxxx");
    private final BillingSchedule schedule;

    public SchedulerSimulationController(BillingSchedule schedule) {
        this.schedule = schedule;
    }

    @GetMapping("/simulate-scheduler")
    public ResponseEntity<Map<String, Object>> simulate(
            @RequestParam String job, @RequestParam String from, @RequestParam String to) {
        LocalTime time = ScheduledJobs.TIMES.get(job);
        if (time == null) {
            return error("Unknown job. Jobs: " + String.join(", ", ScheduledJobs.TIMES.keySet()));
        }
        Instant start;
        Instant end;
        try {
            start = Instant.parse(from);
            end = Instant.parse(to);
        } catch (DateTimeParseException e) {
            return error("from and to must be UTC instants such as 2026-11-01T04:00:00Z.");
        }
        if (start.getEpochSecond() % ScheduledJobs.TICK.toSeconds() != 0 || start.getNano() != 0) {
            return error("from must be on a 5-minute boundary.");
        }
        if (!end.isAfter(start) || Duration.between(start, end).compareTo(Duration.ofDays(14)) > 0) {
            return error("to must be after from, at most 14 days later.");
        }
        List<Map<String, String>> runs = new ArrayList<>();
        Instant lastRun = null;
        for (Instant now = start; now.isBefore(end); now = now.plus(ScheduledJobs.TICK)) {
            if (schedule.isDue(time, now, lastRun)) {
                Map<String, String> run = new LinkedHashMap<>();
                run.put("instant", now.toString());
                run.put("local", LOCAL.format(now.atZone(ScheduledJobs.ZONE)));
                runs.add(run);
                lastRun = now;
            }
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("job", job);
        body.put("time", time.toString());
        body.put("zone", ScheduledJobs.ZONE.getId());
        body.put("count", runs.size());
        body.put("runs", runs);
        return ResponseEntity.ok(body);
    }

    private static ResponseEntity<Map<String, Object>> error(String message) {
        return ResponseEntity.badRequest().body(Map.of("error", message));
    }
}
