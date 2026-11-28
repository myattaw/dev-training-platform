using EmployeeApi.Models;
using EmployeeApi.Services;
using Microsoft.AspNetCore.Mvc;

namespace EmployeeApi.Controllers;

/// <summary>
/// Test-only endpoints added by PracStack for task tests (not part of the
/// assignment): they call one piece of EmployeeService directly, so each task
/// can be checked before the HTTP endpoints that use it are written.
/// </summary>
[ApiController]
[Route("__probe")]
public class TaskProbesController(EmployeeService service) : ControllerBase
{
    public record ValidateInput(string? Name, string? Email, string? Department);

    /// <summary>Validate(name, email, department) with the values as given.</summary>
    [HttpPost("validate")]
    public IActionResult Validate(ValidateInput body) =>
        Ok(new { errors = EmployeeService.Validate(body.Name ?? "", body.Email ?? "", body.Department ?? "") ?? new Dictionary<string, string[]>() });

    /// <summary>Create(request), reported as { result, employee | errors }.</summary>
    [HttpPost("create")]
    public IActionResult Create(CreateEmployeeRequest request) =>
        service.Create(request) switch
        {
            CreateResult.Created created => Ok(new { result = "created", employee = created.Employee }),
            CreateResult.Invalid invalid => Ok(new { result = "invalid", errors = invalid.Errors }),
            CreateResult.Duplicate => Ok(new { result = "duplicate" }),
            _ => Ok(new { result = "none" }),
        };
}
