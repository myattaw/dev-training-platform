// BEGIN EDITABLE: imports
using ProductCatalog.Data;
using ProductCatalog.Models;
using ProductCatalog.Validation;
// END EDITABLE: imports

namespace ProductCatalog.Services;

/// <summary>Searches the product catalog.</summary>
public class ProductSearchService(IProductRepository repository)
{
    public Product? Find(int id) => repository.Find(id);

    /// <summary>Provided: trims a value; a missing or blank value counts as missing (null).</summary>
    internal static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    /// <summary>
    /// Reads one price parameter (<paramref name="name"/> is minPrice or maxPrice,
    /// <paramref name="raw"/> its query-string value or null). Returns the price, or null
    /// when the parameter is missing, blank or invalid; an invalid one also gets an
    /// entry in <paramref name="errors"/>.
    /// </summary>
    internal static decimal? ParsePrice(string name, string? raw, Dictionary<string, string[]> errors)
    {
        // BEGIN EDITABLE: parse-price
        // TODO (task "Read a price parameter"): clean the value, parse it, reject what is invalid.
        return null;
        // END EDITABLE: parse-price
    }

    /// <summary>
    /// Filters the catalog. Every argument is the raw query-string value, or null
    /// when the parameter is missing.
    /// </summary>
    public SearchResult Search(string? q, string? category, string? minPrice, string? maxPrice)
    {
        // BEGIN EDITABLE: search
        // TODO (tasks "Validate the price range", "Filter the catalog").
        return new SearchResult.Found(repository.All());
        // END EDITABLE: search
    }
}
