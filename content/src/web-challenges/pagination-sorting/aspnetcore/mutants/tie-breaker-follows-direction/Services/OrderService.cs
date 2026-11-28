// BEGIN EDITABLE: imports
using OrderHistory.Data;
using OrderHistory.Models;
// END EDITABLE: imports

namespace OrderHistory.Services;

/// <summary>Pages through the order history.</summary>
public class OrderService(IOrderRepository repository)
{
    public const int DefaultPage = 1;
    public const int DefaultPageSize = 10;
    public const int MaxPageSize = 50;
    public const string DefaultSort = "id";
    public const string DefaultDirection = "asc";

    /// <summary>The only accepted sort fields (exact spelling and case).</summary>
    public static readonly string[] SortFields = ["id", "customer", "total", "orderDate"];

    /// <summary>
    /// One page of orders. Every argument is the raw query-string value, or null
    /// when the parameter is missing. Returns Found with the page, or Invalid with
    /// every invalid parameter (page, pageSize, sort, direction) and its messages.
    /// </summary>
    public PageResult GetPage(string? page, string? pageSize, string? sort, string? direction)
    {
        // BEGIN EDITABLE: get-page
        var errors = new Dictionary<string, string[]>();
        var pageNumber = DefaultPage;
        var pageText = QueryValues.Clean(page);
        if (pageText is not null)
        {
            if (QueryValues.WholeNumber(pageText) is int value && value >= 1) pageNumber = value;
            else errors["page"] = ["page must be a whole number of at least 1."];
        }
        var size = DefaultPageSize;
        var sizeText = QueryValues.Clean(pageSize);
        if (sizeText is not null)
        {
            if (QueryValues.WholeNumber(sizeText) is int value && value >= 1 && value <= MaxPageSize) size = value;
            else errors["pageSize"] = [$"pageSize must be a whole number from 1 to {MaxPageSize}."];
        }
        var field = QueryValues.Clean(sort) ?? DefaultSort;
        if (!SortFields.Contains(field))
            errors["sort"] = [$"sort must be one of: {string.Join(", ", SortFields)}."];
        var order = QueryValues.Clean(direction) ?? DefaultDirection;
        if (order is not ("asc" or "desc"))
            errors["direction"] = ["direction must be asc or desc."];
        if (errors.Count > 0) return new PageResult.Invalid(errors);

        var descending = order == "desc";
        var all = repository.All();
        var sorted = field switch
        {
            "customer" => By(o => o.Customer),
            "total" => By(o => o.Total),
            "orderDate" => By(o => o.OrderDate),
            _ => By(o => o.Id),
        };
        var skip = (long)(pageNumber - 1) * size;
        var items = skip >= all.Count
            ? new List<Order>()
            : (descending ? sorted.ThenByDescending(o => o.Id) : sorted.ThenBy(o => o.Id)).Skip((int)skip).Take(size).ToList();
        var totalPages = (all.Count + size - 1) / size;
        return new PageResult.Found(new PagedResult<Order>(items, pageNumber, size, all.Count, totalPages));

        IOrderedEnumerable<Order> By<TKey>(Func<Order, TKey> key) =>
            descending ? all.OrderByDescending(key) : all.OrderBy(key);
        // END EDITABLE: get-page
    }
}
