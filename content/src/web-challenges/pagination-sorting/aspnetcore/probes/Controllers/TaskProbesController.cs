using Microsoft.AspNetCore.Mvc;
using OrderHistory.Services;

namespace OrderHistory.Controllers;

/// <summary>
/// Test-only endpoint added by PracStack for task tests (not part of the
/// assignment): it calls OrderService.GetPage directly with the raw query
/// values, so the service tasks can be checked before the controller passes
/// its parameters on.
/// </summary>
[ApiController]
[Route("__probe")]
public class TaskProbesController(OrderService orders) : ControllerBase
{
    [HttpGet("page")]
    public IActionResult Page(
        [FromQuery] string? page,
        [FromQuery] string? pageSize,
        [FromQuery] string? sort,
        [FromQuery] string? direction) =>
        orders.GetPage(page, pageSize, sort, direction) switch
        {
            PageResult.Found found => Ok(found.Page),
            PageResult.Invalid invalid => BadRequest(new { errors = invalid.Errors }),
            _ => StatusCode(500),
        };
}
