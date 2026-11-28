// BEGIN EDITABLE: imports
using QuoteApi.Services;
// END EDITABLE: imports

namespace QuoteApi.Composition;

/// <summary>
/// Registers the application services with the dependency injection container.
/// Called from Program.cs (which registers the infrastructure: the product
/// catalog and the outbox, both singletons).
/// </summary>
public static class ServiceRegistration
{
    public static IServiceCollection AddQuoteApplication(this IServiceCollection services)
    {
        // BEGIN EDITABLE: registrations
        // TODO (task "Give each quote its own builder"): a second quote "remembers"
        // the lines of earlier quotes.
        services.AddScoped<QuoteBuilder>();
        services.AddSingleton<QuoteService>();

        // TODO (task "Inject the volume discount"): large orders never get the volume discount.
        services.AddSingleton<IDiscountPolicy, VolumeDiscountPolicy>();
        services.AddSingleton<IDiscountPolicy, PilotNoDiscountPolicy>();

        // TODO (task "Register the notification sender"): POST /api/notifications
        // answers 500 Internal Server Error.
        // END EDITABLE: registrations

        return services;
    }
}
