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
        var text = Clean(raw);
        if (text is null) return null;
        if (!DecimalText.TryParse(text, out var value))
        {
            errors[name] = [$"{name} must be a number."];
            return null;
        }
        if (value < 0)
        {
            errors[name] = [$"{name} must not be negative."];
            return null;
        }
        return value;
        // END EDITABLE: parse-price
    }

    /// <summary>
    /// Filters the catalog. Every argument is the raw query-string value, or null
    /// when the parameter is missing.
    /// </summary>
    public SearchResult Search(string? q, string? category, string? minPrice, string? maxPrice)
    {
        // BEGIN EDITABLE: search
        var errors = new Dictionary<string, string[]>();
        var min = ParsePrice("minPrice", minPrice, errors);
        var max = ParsePrice("maxPrice", maxPrice, errors);
        if (min is not null && max is not null && min > max)
            errors["maxPrice"] = ["maxPrice must be greater than or equal to minPrice."];
        if (errors.Count > 0) return new SearchResult.Invalid(errors);

        var text = Clean(q);
        var exactCategory = Clean(category);
        IEnumerable<Product> results = repository.All();
        if (text is not null)
            results = results.Where(p => p.Name.Contains(text, StringComparison.OrdinalIgnoreCase));
        if (exactCategory is not null)
            results = results.Where(p => p.Category == exactCategory);
        if (min is not null) results = results.Where(p => p.Price >= min);
        if (max is not null) results = results.Where(p => p.Price <= max);
        return new SearchResult.Found(results.OrderBy(p => p.Id).ToList());
        // END EDITABLE: search
    }
}
