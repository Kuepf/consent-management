using ConsentService.Api.Domain;
using ConsentService.Api.Services;
using MongoDB.Driver;

namespace ConsentService.Api.Endpoints;

public sealed record SaveConsentRequest(Dictionary<ConsentCategory, bool>? Categories);

public static class ConsentEndpoints
{
    public static void MapConsentEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/domains/{domainId}/consents")
            .RequireRateLimiting(RateLimiting.ConsentPolicy);

        group.MapGet("/{visitorId}", async (string domainId, string visitorId, ConsentDecisionService service, CancellationToken ct) =>
            await service.DecideAsync(domainId, visitorId, ct) is { } decision
                ? Results.Ok(decision)
                : Results.NotFound());

        group.MapPut("/{visitorId}", SaveAsync);
    }

    private static async Task<IResult> SaveAsync(
        string domainId, string visitorId, SaveConsentRequest request,
        ConsentDecisionService service, CancellationToken ct)
    {
        if (request.Categories is null || request.Categories.Keys.Any(category => !Enum.IsDefined(category)))
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["categories"] = ["Provide a categories object containing only known cookie categories."],
            });
        }

        try
        {
            return await service.SaveAsync(domainId, visitorId, request.Categories, ct)
                ? Results.NoContent()
                : Results.NotFound();
        }
        catch (MongoWriteException exception) when (exception.WriteError.Category == ServerErrorCategory.DuplicateKey)
        {
            // A concurrent upsert or an ambiguous legacy id must never overwrite another visitor.
            return Results.Problem(statusCode: StatusCodes.Status409Conflict,
                title: "The consent could not be saved. Please retry or use another visitor identifier.");
        }
    }
}
