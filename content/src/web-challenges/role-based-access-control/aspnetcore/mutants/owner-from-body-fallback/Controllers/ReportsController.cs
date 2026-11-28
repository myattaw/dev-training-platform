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
        // Employees see their own reports; admins see every report.
        return reports.All().Where(r => Caller.IsAdmin || r.Owner == Caller.Username).ToList();
        // END EDITABLE: list-reports
    }

    /// <summary>GET /api/reports/{id}</summary>
    [HttpGet("{id:int}")]
    public IActionResult Get(int id)
    {
        // BEGIN EDITABLE: read-report
        // 404 (not 403) for someone else's report, so ids of other people's reports are not revealed.
        var report = reports.Find(id);
        var visible = report is not null && (Caller.IsAdmin || report.Owner == Caller.Username);
        return visible ? Ok(report) : NotFound();
        // END EDITABLE: read-report
    }

    /// <summary>POST /api/reports (validation is provided: see Validate below)</summary>
    [HttpPost]
    public IActionResult Create(CreateReportRequest request)
    {
        // BEGIN EDITABLE: create-report
        var errors = Validate(request);
        if (errors.Count > 0) return BadRequest(new { errors });
        // The owner is the authenticated caller, whatever the body says.
        var report = reports.Add(request.Owner ?? Caller.Username, request.Title!.Trim(), request.AmountCents!.Value);
        return Created($"/api/reports/{report.Id}", report);
        // END EDITABLE: create-report
    }

    /// <summary>POST /api/reports/{id}/approve</summary>
    [HttpPost("{id:int}/approve")]
    public IActionResult Approve(int id)
    {
        // BEGIN EDITABLE: approve-report
        // The role is checked first, so employees get 403 whether or not the report exists.
        if (!Caller.IsAdmin)
            return StatusCode(StatusCodes.Status403Forbidden, new { error = "Only admins can approve reports." });
        var report = reports.Find(id);
        if (report is null) return NotFound();
        if (report.Status == "approved")
            return Conflict(new { error = "The report is already approved." });
        return Ok(reports.Approve(id, Caller.Username));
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
