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
        // QuoteBuilder keeps per-quote state, so it is scoped (one per request). A
        // service that depends on it must not live longer than it: a singleton
        // QuoteService captured the first request's builder for the application's
        // whole lifetime (a captive dependency).
        services.AddScoped<QuoteBuilder>();
        services.AddScoped<QuoteService>();

        // One implementation per service: with several registrations, the container
        // injects the LAST one. The pilot policy is not part of the current rules.
        services.AddSingleton<IDiscountPolicy, VolumeDiscountPolicy>();

        // The notifications controller needs a sender: register the email channel.
        services.AddSingleton<INotificationSender, EmailNotificationSender>();
        // END EDITABLE: registrations

        return services;
    }
}
