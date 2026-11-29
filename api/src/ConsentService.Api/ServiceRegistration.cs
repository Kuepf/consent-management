using System.Text.Json;
using System.Text.Json.Serialization;
using ConsentService.Api.Common;
using ConsentService.Api.Data;
using ConsentService.Api.Services;
using Microsoft.Extensions.Options;
using MongoDB.Bson.Serialization.Conventions;
using MongoDB.Driver;

namespace ConsentService.Api;

public static class JsonDefaults
{
    public static JsonSerializerOptions Configure(JsonSerializerOptions options)
    {
        options.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.KebabCaseLower, allowIntegerValues: false));
        options.DictionaryKeyPolicy = JsonNamingPolicy.CamelCase;
        return options;
    }
}

public static class ServiceRegistration
{
    public static IServiceCollection AddConsentServices(this IServiceCollection services)
    {
        MongoConventions.EnsureRegistered();

        services.AddOptions<MongoOptions>()
            .BindConfiguration(MongoOptions.SectionName)
            .Validate(options => !string.IsNullOrWhiteSpace(options.ConnectionString), "Mongo:ConnectionString is required.")
            .Validate(options => !string.IsNullOrWhiteSpace(options.Database), "Mongo:Database is required.")
            .ValidateOnStart();
        services.AddSingleton<IMongoClient>(sp =>
            new MongoClient(sp.GetRequiredService<IOptions<MongoOptions>>().Value.ConnectionString));
        services.AddSingleton<IMongoDatabase>(sp => sp.GetRequiredService<IMongoClient>()
            .GetDatabase(sp.GetRequiredService<IOptions<MongoOptions>>().Value.Database));

        services.AddSingleton<IClock, SystemClock>();
        services.AddSingleton<IDomainConfigs, MongoDomainConfigs>();
        services.AddSingleton<IConsentStore, MongoConsentStore>();
        services.AddSingleton<ConsentDecisionService>();
        services.AddSingleton<RetentionService>();
        return services;
    }
}

internal static class MongoConventions
{
    static MongoConventions() =>
        ConventionRegistry.Register(
            "consent-conventions",
            new ConventionPack { new CamelCaseElementNameConvention(), new IgnoreExtraElementsConvention(true) },
            _ => true);

    // Calling this runs the static constructor, which registers the conventions exactly once.
    public static void EnsureRegistered()
    {
    }
}
