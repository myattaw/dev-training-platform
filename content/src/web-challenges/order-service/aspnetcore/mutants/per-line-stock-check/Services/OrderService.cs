// BEGIN EDITABLE: imports
using OrderApi.Data;
using OrderApi.Models;
// END EDITABLE: imports

namespace OrderApi.Services;

/// <summary>Business rules for orders.</summary>
public class OrderService(ShopStore store)
{
    /// <summary>A subtotal of this much or more gets the volume discount.</summary>
    public const decimal DiscountThreshold = 200.00m;
    public const decimal DiscountRate = 0.10m;
    public const int MaxCustomerIdLength = 50;
    public const int MinQuantity = 1;
    public const int MaxQuantity = 100;

    public Order? Find(int id) => store.FindOrder(id);

    /// <summary>
    /// Every problem with the input, in the shape of OrderResult.Invalid (see there):
    /// "customerId" → messages; "lines" → messages, or one error object per line.
    /// Empty when the input is valid. <paramref name="customerId"/> is already trimmed
    /// ("" when missing); <paramref name="lines"/> is never null (empty when missing).
    /// </summary>
    internal Dictionary<string, object> Validate(string customerId, List<OrderLineRequest?> lines)
    {
        // BEGIN EDITABLE: validate
        var errors = new Dictionary<string, object>();
        if (customerId.Length == 0 || customerId.Length > MaxCustomerIdLength)
            errors["customerId"] = new[] { "Customer id is required (1-50 characters)." };
        if (lines.Count == 0)
        {
            errors["lines"] = new[] { "An order needs at least one line." };
            return errors;
        }
        var lineErrors = new List<Dictionary<string, string[]>>();
        foreach (var line in lines)
        {
            var lineError = new Dictionary<string, string[]>();
            if (line?.ProductId is not { } productId || store.FindProduct(productId) is null)
                lineError["productId"] = ["Unknown product."];
            if (line?.Quantity is not { } quantity || quantity < MinQuantity || quantity > MaxQuantity)
                lineError["quantity"] = ["Quantity must be from 1 to 100."];
            lineErrors.Add(lineError);
        }
        if (lineErrors.Any(e => e.Count > 0)) errors["lines"] = lineErrors;
        return errors;
        // END EDITABLE: validate
    }

    /// <summary>The volume discount for a subtotal: 10% rounded half-up to cents from 200.00, else 0.00.</summary>
    internal static decimal DiscountFor(decimal subtotal)
    {
        // BEGIN EDITABLE: discount
        return subtotal >= DiscountThreshold
            ? Math.Round(subtotal * DiscountRate, 2, MidpointRounding.AwayFromZero)
            : 0.00m;
        // END EDITABLE: discount
    }

    /// <summary>Places an order: Created, Invalid (with every problem) or InsufficientStock.</summary>
    public OrderResult Place(CreateOrderRequest request)
    {
        // BEGIN EDITABLE: place
        var customerId = request.CustomerId?.Trim() ?? "";
        var lines = request.Lines ?? [];
        var errors = Validate(customerId, lines);
        if (errors.Count > 0) return new OrderResult.Invalid(errors);

        var requested = lines.Select(l => (ProductId: l!.ProductId!.Value, Quantity: l.Quantity!.Value)).ToList();
        lock (store.Gate)
        {
            // Check the whole order first: quantities of the same product add up.
            var needed = new Dictionary<int, int>();
            foreach (var (productId, quantity) in requested)
                needed[productId] = needed.GetValueOrDefault(productId) + quantity;
            foreach (var (productId, _) in requested)
            {
                if (store.FindProduct(productId)!.Stock < requested.First(r => r.ProductId == productId).Quantity)
                    return new OrderResult.InsufficientStock(productId);
            }

            var orderLines = requested
                .Select(r =>
                {
                    var product = store.FindProduct(r.ProductId)!;
                    return new OrderLine(product.Id, product.Name, r.Quantity, product.UnitPrice,
                        product.UnitPrice * r.Quantity);
                })
                .ToList();
            var subtotal = orderLines.Sum(l => l.LineTotal);
            var discount = DiscountFor(subtotal);
            var total = subtotal - discount;

            // Only now change anything: every check has passed.
            foreach (var (productId, quantity) in needed)
                store.SetStock(productId, store.FindProduct(productId)!.Stock - quantity);
            return new OrderResult.Created(store.AddOrder(customerId, orderLines, subtotal, discount, total));
        }
        // END EDITABLE: place
    }
}
