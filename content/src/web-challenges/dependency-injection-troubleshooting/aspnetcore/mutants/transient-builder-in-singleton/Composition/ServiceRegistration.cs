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
        // Wrong: a transient builder is still captured once by the singleton service.
        services.AddTransient<QuoteBuilder>();
        services.AddSingleton<QuoteService>();

        services.AddSingleton<IDiscountPolicy, VolumeDiscountPolicy>();

        services.AddSingleton<INotificationSender, EmailNotificationSender>();
        // END EDITABLE: registrations

        return services;
    }
}
