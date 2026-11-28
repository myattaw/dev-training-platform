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
        // TODO (tasks "Validate the parameters", "Sort with a stable tie-breaker",
        // "Take the page and compute the totals").
        // For now: always the first ten orders by id, with placeholder totals.
        var all = repository.All();
        var first = all.OrderBy(o => o.Id).Take(DefaultPageSize).ToList();
        return new PageResult.Found(new PagedResult<Order>(first, 1, DefaultPageSize, all.Count, 1));
        // END EDITABLE: get-page
    }
}
