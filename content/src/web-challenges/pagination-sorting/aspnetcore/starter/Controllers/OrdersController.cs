// BEGIN EDITABLE: imports
using OrderHistory.Services;
using Microsoft.AspNetCore.Mvc;
// END EDITABLE: imports

namespace OrderHistory.Controllers;

[ApiController]
[Route("api/orders")]
public class OrdersController(OrderService orders) : ControllerBase
{
    // BEGIN EDITABLE: get-page
    // GET /api/orders
    // TODO (task "Read the query parameters"): read the optional query parameters page,
    // pageSize, sort and direction (as text), pass them to the service, and answer
    // 400 with { "errors": { parameter: [messages] } } when they are invalid.
    [HttpGet]
    public IActionResult GetPage() =>
        orders.GetPage(null, null, null, null) switch
        {
            PageResult.Found found => Ok(found.Page),
            _ => throw new InvalidOperationException(),
        };
    // END EDITABLE: get-page
}
