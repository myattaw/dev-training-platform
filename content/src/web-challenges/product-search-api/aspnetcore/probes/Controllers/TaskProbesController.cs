using Microsoft.AspNetCore.Mvc;
using ProductCatalog.Services;

namespace ProductCatalog.Controllers;

/// <summary>
/// Test-only endpoints added by PracStack for task tests (not part of the
/// assignment): they call one piece of ProductSearchService directly, so each
/// task can be checked before the HTTP endpoint that uses it is written.
/// </summary>
[ApiController]
[Route("__probe")]
public class TaskProbesController(ProductSearchService service) : ControllerBase
{
    public record PriceInput(string? Name, string? Raw);

    public record SearchInput(string? Q, string? Category, string? MinPrice, string? MaxPrice);

    /// <summary>ParsePrice(name, raw, errors), reported as { price, errors }.</summary>
    [HttpPost("parse-price")]
    public IActionResult ParsePrice(PriceInput body)
    {
        var errors = new Dictionary<string, string[]>();
        var price = ProductSearchService.ParsePrice(body.Name ?? "minPrice", body.Raw, errors);
        return Ok(new { price, errors });
    }

    /// <summary>Search(q, category, minPrice, maxPrice), reported as { result, ids | errors }.</summary>
    [HttpPost("search")]
    public IActionResult Search(SearchInput body) =>
        service.Search(body.Q, body.Category, body.MinPrice, body.MaxPrice) switch
        {
            SearchResult.Found found => Ok(new { result = "found", ids = found.Products.Select(p => p.Id) }),
            SearchResult.Invalid invalid => Ok(new { result = "invalid", errors = invalid.Errors }),
            _ => Ok(new { result = "none" }),
        };
}
