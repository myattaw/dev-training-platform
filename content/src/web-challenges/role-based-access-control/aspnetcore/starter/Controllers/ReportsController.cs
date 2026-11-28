// BEGIN EDITABLE: imports
using ExpenseApi.Data;
using ExpenseApi.Models;
using ExpenseApi.Security;
using Microsoft.AspNetCore.Mvc;
// END EDITABLE: imports

namespace ExpenseApi.Controllers;

[ApiController]
[Route("api/reports")]
public class ReportsController(ReportRepository reports) : ControllerBase
{
    /// <summary>
    /// The authenticated user, set by BearerTokenMiddleware. Once the middleware
    /// answers 401 for unauthenticated requests, it is never missing here.
    /// </summary>
    private AppUser Caller =>
        CurrentUser.Get(HttpContext)
        ?? throw new InvalidOperationException(
            "No authenticated user: BearerTokenMiddleware must answer 401 first.");

    /// <summary>GET /api/reports</summary>
    [HttpGet]
    public IReadOnlyList<ExpenseReport> GetAll()
    {
        // BEGIN EDITABLE: list-reports
        // TODO (task "List only the reports the caller may see").
        return reports.All();
        // END EDITABLE: list-reports
    }

    /// <summary>GET /api/reports/{id}</summary>
    [HttpGet("{id:int}")]
    public IActionResult Get(int id)
    {
        // BEGIN EDITABLE: read-report
        // TODO (task "Hide other people's reports"): owner or admin only; anyone else gets 404.
        var report = reports.Find(id);
        return report is null ? NotFound() : Ok(report);
        // END EDITABLE: read-report
    }

    /// <summary>POST /api/reports (validation is provided: see Validate below)</summary>
    [HttpPost]
    public IActionResult Create(CreateReportRequest request)
    {
        // BEGIN EDITABLE: create-report
        // TODO (task "Own new reports by the caller"): the owner is the caller, never the body.
        var errors = Validate(request);
        if (errors.Count > 0) return BadRequest(new { errors });
        var report = reports.Add(request.Owner ?? "unknown", request.Title!.Trim(), request.AmountCents!.Value);
        return Created($"/api/reports/{report.Id}", report);
        // END EDITABLE: create-report
    }

    /// <summary>POST /api/reports/{id}/approve</summary>
    [HttpPost("{id:int}/approve")]
    public IActionResult Approve(int id)
    {
        // BEGIN EDITABLE: approve-report
        // TODO (task "Let only admins approve"): admins only (403 for everyone else).
        var report = reports.Find(id);
        if (report is null) return NotFound();
        if (report.Status == "approved")
            return Conflict(new { error = "The report is already approved." });
        return Ok(reports.Approve(id, "unknown"));
        // END EDITABLE: approve-report
    }

    /// <summary>Provided: title required, trimmed, at most 100 characters; amount 1–1000000 cents.</summary>
    private static Dictionary<string, string[]> Validate(CreateReportRequest request)
    {
        var errors = new Dictionary<string, string[]>();
        var title = request.Title?.Trim();
        if (string.IsNullOrEmpty(title)) errors["title"] = ["Title is required."];
        else if (title.Length > 100) errors["title"] = ["Title must be at most 100 characters."];
        if (request.AmountCents is not (>= 1 and <= 1_000_000))
            errors["amountCents"] = ["Amount must be between 1 and 1000000 cents."];
        return errors;
    }
}
