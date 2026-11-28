// BEGIN EDITABLE: imports
using Microsoft.AspNetCore.Mvc;
using OrderApi.Models;
using OrderApi.Services;
// END EDITABLE: imports

namespace OrderApi.Controllers;

[ApiController]
[Route("api/orders")]
public class OrdersController(OrderService orders) : ControllerBase
{
    // BEGIN EDITABLE: get-by-id
    // TODO (task "Read one order"): GET /api/orders/{id}: 200 with the order, or 404.
    // END EDITABLE: get-by-id

    // BEGIN EDITABLE: create
    // TODO (task "Answer POST /api/orders"): call orders.Place(request) and map its result:
    // Created -> 201 with a Location header and the order, Invalid -> 400 { "errors": ... },
    // InsufficientStock -> 409 { "message", "productId" }.
    // END EDITABLE: create
}
