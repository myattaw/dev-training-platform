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
    // Employees see their own reports; admins see every report.
    @GetMapping
    public List<ExpenseReport> getAll(@RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser caller) {
        return reports.findAll().stream()
                .filter(r -> caller.isAdmin() || r.owner().equals(caller.username()))
                .toList();
    }
    // END EDITABLE: list-reports

    // BEGIN EDITABLE: read-report
    // 404 (not 403) for someone else's report, so ids of other people's reports are not revealed.
    @GetMapping("/{id}")
    public ResponseEntity<ExpenseReport> get(
            @PathVariable int id, @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser caller) {
        return ResponseEntity.of(reports.findById(id)
                .filter(r -> caller.isAdmin() || r.owner().equals(caller.username())));
    }
    // END EDITABLE: read-report

    // BEGIN EDITABLE: create-report
    // The owner is the authenticated caller, whatever the body says.
    @PostMapping
    public ResponseEntity<?> create(
            @RequestBody CreateReportRequest request,
            @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser caller) {
        Map<String, List<String>> errors = validate(request);
        if (!errors.isEmpty()) return ResponseEntity.badRequest().body(Map.of("errors", errors));
        ExpenseReport report = reports.add(caller.username(), request.title().trim(), request.amountCents());
        return ResponseEntity.created(URI.create("/api/reports/" + report.id())).body(report);
    }
    // END EDITABLE: create-report

    // BEGIN EDITABLE: approve-report
    // The role is checked first, so employees get 403 whether or not the report exists.
    @PostMapping("/{id}/approve")
    public ResponseEntity<?> approve(
            @PathVariable int id, @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser caller) {
        if (!caller.isAdmin() && !reports.findById(id).map(r -> r.owner().equals(caller.username())).orElse(false)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Only admins can approve reports."));
        }
        Optional<ExpenseReport> report = reports.findById(id);
        if (report.isEmpty()) return ResponseEntity.notFound().build();
        if ("approved".equals(report.get().status())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "The report is already approved."));
        }
        return ResponseEntity.ok(reports.approve(id, caller.username()).orElseThrow());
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
