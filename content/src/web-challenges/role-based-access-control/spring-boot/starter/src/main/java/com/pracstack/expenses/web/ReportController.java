package com.pracstack.expenses.web;

// BEGIN EDITABLE: imports
import com.pracstack.expenses.data.ReportRepository;
import com.pracstack.expenses.model.CreateReportRequest;
import com.pracstack.expenses.model.ExpenseReport;
import com.pracstack.expenses.security.AppUser;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
// END EDITABLE: imports

/**
 * The report endpoints. The authenticated user (set by BearerTokenInterceptor)
 * is available as a parameter:
 * {@code @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser caller}.
 */
@RestController
@RequestMapping("/api/reports")
public class ReportController {
    private final ReportRepository reports;

    public ReportController(ReportRepository reports) {
        this.reports = reports;
    }

    // BEGIN EDITABLE: list-reports
    // TODO (task "List only the reports the caller may see").
    @GetMapping
    public List<ExpenseReport> getAll() {
        return reports.findAll();
    }
    // END EDITABLE: list-reports

    // BEGIN EDITABLE: read-report
    // TODO (task "Hide other people's reports"): owner or admin only; anyone else gets 404.
    @GetMapping("/{id}")
    public ResponseEntity<ExpenseReport> get(@PathVariable int id) {
        return ResponseEntity.of(reports.findById(id));
    }
    // END EDITABLE: read-report

    // BEGIN EDITABLE: create-report
    // TODO (task "Own new reports by the caller"): the owner is the caller, never the body.
    @PostMapping
    public ResponseEntity<?> create(@RequestBody CreateReportRequest request) {
        Map<String, List<String>> errors = validate(request);
        if (!errors.isEmpty()) return ResponseEntity.badRequest().body(Map.of("errors", errors));
        String owner = request.owner() == null ? "unknown" : request.owner();
        ExpenseReport report = reports.add(owner, request.title().trim(), request.amountCents());
        return ResponseEntity.created(URI.create("/api/reports/" + report.id())).body(report);
    }
    // END EDITABLE: create-report

    // BEGIN EDITABLE: approve-report
    // TODO (task "Let only admins approve"): admins only (403 for everyone else).
    @PostMapping("/{id}/approve")
    public ResponseEntity<?> approve(
            @PathVariable int id,
            @RequestAttribute(name = AppUser.REQUEST_ATTRIBUTE, required = false) AppUser caller) {
        Optional<ExpenseReport> report = reports.findById(id);
        if (report.isEmpty()) return ResponseEntity.notFound().build();
        if ("approved".equals(report.get().status())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "The report is already approved."));
        }
        String approver = caller == null ? "unknown" : caller.username();
        return ResponseEntity.ok(reports.approve(id, approver).orElseThrow());
    }
    // END EDITABLE: approve-report

    /** Provided: title required, trimmed, at most 100 characters; amount 1-1000000 cents. */
    private static Map<String, List<String>> validate(CreateReportRequest request) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        String title = request.title() == null ? "" : request.title().trim();
        if (title.isEmpty()) errors.put("title", List.of("Title is required."));
        else if (title.length() > 100) errors.put("title", List.of("Title must be at most 100 characters."));
        Long amount = request.amountCents();
        if (amount == null || amount < 1 || amount > 1_000_000) {
            errors.put("amountCents", List.of("Amount must be between 1 and 1000000 cents."));
        }
        return errors;
    }
}
