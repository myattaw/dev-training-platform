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
        services.AddScoped<QuoteBuilder>();
        services.AddScoped<QuoteService>();

        // Wrong: the last registration wins, so the pilot policy is still injected.
        services.AddSingleton<IDiscountPolicy, VolumeDiscountPolicy>();
        services.AddSingleton<IDiscountPolicy, PilotNoDiscountPolicy>();

        services.AddSingleton<INotificationSender, EmailNotificationSender>();
        // END EDITABLE: registrations

        return services;
    }
}
