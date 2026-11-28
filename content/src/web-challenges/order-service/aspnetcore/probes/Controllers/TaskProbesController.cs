using Microsoft.AspNetCore.Mvc;
using OrderApi.Models;
using OrderApi.Services;

namespace OrderApi.Controllers;

/// <summary>
/// Test-only endpoints added by PracStack for task tests (not part of the
/// assignment): they call one piece of OrderService directly, so each task can
/// be checked before the POST endpoint that uses it is written.
/// </summary>
[ApiController]
[Route("__probe")]
public class TaskProbesController(OrderService service) : ControllerBase
{
    public record DiscountInput(string Subtotal);

    /// <summary>Validate(…) with the customer id trimmed ("" when missing) and the lines as given.</summary>
    [HttpPost("validate")]
    public IActionResult Validate(CreateOrderRequest request) =>
        Ok(new { errors = service.Validate(request.CustomerId?.Trim() ?? "", request.Lines ?? []) ?? new Dictionary<string, object>() });

    /// <summary>DiscountFor(subtotal).</summary>
    [HttpPost("discount")]
    public IActionResult Discount(DiscountInput body) =>
        Ok(new { discount = OrderService.DiscountFor(decimal.Parse(body.Subtotal, System.Globalization.CultureInfo.InvariantCulture)) });

    /// <summary>Place(request), reported as { result, order | errors | productId }.</summary>
    [HttpPost("place")]
    public IActionResult Place(CreateOrderRequest request) =>
        service.Place(request) switch
        {
            OrderResult.Created created => Ok(new { result = "created", order = created.Order }),
            OrderResult.Invalid invalid => Ok(new { result = "invalid", errors = invalid.Errors }),
            OrderResult.InsufficientStock stock => Ok(new { result = "insufficient-stock", productId = stock.ProductId }),
            _ => Ok(new { result = "none" }),
        };
}
