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
    // TODO (task "Read the query parameters"): GET /api/products?q=&category=&minPrice=&maxPrice=
    // Pass the four optional parameters (as text) to products.Search(...); answer 400 with
    // { "errors": ... } for Invalid. (For now it lists every product.)
    [HttpGet]
    public IActionResult Search() =>
        products.Search(null, null, null, null) switch
        {
            SearchResult.Found found => Ok(found.Products),
            _ => throw new InvalidOperationException(),
        };
    // END EDITABLE: search

    // BEGIN EDITABLE: get-by-id
    // TODO (task "Read one product"): GET /api/products/{id}: 200 with the product, or 404.
    // END EDITABLE: get-by-id
}
