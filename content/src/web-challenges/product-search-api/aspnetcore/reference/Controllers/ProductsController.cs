// BEGIN EDITABLE: imports
using ProductCatalog.Models;
using ProductCatalog.Services;
using Microsoft.AspNetCore.Mvc;
// END EDITABLE: imports

namespace ProductCatalog.Controllers;

[ApiController]
[Route("api/products")]
public class ProductsController(ProductSearchService products) : ControllerBase
{
    // BEGIN EDITABLE: search
    [HttpGet]
    public IActionResult Search(
        [FromQuery] string? q,
        [FromQuery] string? category,
        [FromQuery] string? minPrice,
        [FromQuery] string? maxPrice) =>
        products.Search(q, category, minPrice, maxPrice) switch
        {
            SearchResult.Found found => Ok(found.Products),
            SearchResult.Invalid invalid => BadRequest(new { errors = invalid.Errors }),
            _ => throw new InvalidOperationException(),
        };
    // END EDITABLE: search

    // BEGIN EDITABLE: get-by-id
    [HttpGet("{id:int}")]
    public ActionResult<Product> GetById(int id) =>
        products.Find(id) is { } product ? product : NotFound();
    // END EDITABLE: get-by-id
}
