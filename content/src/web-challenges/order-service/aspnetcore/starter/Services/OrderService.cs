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
        // TODO (task "Validate the order").
        var errors = new Dictionary<string, object>();
        return errors;
        // END EDITABLE: validate
    }

    /// <summary>The volume discount for a subtotal: 10% rounded half-up to cents from 200.00, else 0.00.</summary>
    internal static decimal DiscountFor(decimal subtotal)
    {
        // BEGIN EDITABLE: discount
        // TODO (task "Compute the discount").
        return 0.00m;
        // END EDITABLE: discount
    }

    /// <summary>Places an order: Created, Invalid (with every problem) or InsufficientStock.</summary>
    public OrderResult Place(CreateOrderRequest request)
    {
        // BEGIN EDITABLE: place
        // TODO (tasks "Check stock for the whole order", "Compute the amounts",
        // "Store the order, all or nothing"): trim the customer id, call Validate,
        // then check and change stock in one step (see ShopStore about the lock).
        throw new NotImplementedException("Not implemented yet: OrderService.Place");
        // END EDITABLE: place
    }
}
