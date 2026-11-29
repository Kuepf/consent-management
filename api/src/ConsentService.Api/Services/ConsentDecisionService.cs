using ConsentService.Api.Common;
using ConsentService.Api.Data;
using ConsentService.Api.Domain;

namespace ConsentService.Api.Services;

public sealed class ConsentDecisionService(IConsentStore consents, IDomainConfigs domains, IClock clock)
{
    private const int ConsentValidityMonths = 12;

    /// <summary>Works out whether to show the banner and which categories are allowed. Null if the domain is unknown.</summary>
    public async Task<ConsentDecision?> DecideAsync(string domainId, string visitorId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        var domain = await domains.FindAsync(domainId, ct);
        ct.ThrowIfCancellationRequested();
        if (domain is null)
        {
            return null;
        }

        var record = await consents.FindAsync(domainId, visitorId, ct);
        ct.ThrowIfCancellationRequested();
        if (record is null)
        {
            return ConsentDecision.NecessaryOnly(BannerReason.NoConsent);
        }

        if (record.PolicyVersion != domain.PolicyVersion)
        {
            return ConsentDecision.NecessaryOnly(BannerReason.PolicyChanged);
        }

        if (record.RecordedAt is not { } recordedAt
            || ConsentDates.HasElapsed(recordedAt, ConsentValidityMonths, clock.UtcNow))
        {
            return ConsentDecision.NecessaryOnly(BannerReason.ConsentExpired);
        }

        var categories = Normalize(record.Categories);
        return new ConsentDecision(false, BannerReason.None, categories);
    }

    /// <summary>Stores the visitor's choice. Returns false if the domain is unknown.</summary>
    public async Task<bool> SaveAsync(
        string domainId,
        string visitorId,
        IReadOnlyDictionary<ConsentCategory, bool> choices,
        CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(choices);
        if (choices.Keys.Any(category => !Enum.IsDefined(category)))
        {
            throw new ArgumentException("Unknown consent category.", nameof(choices));
        }
        ct.ThrowIfCancellationRequested();
        var domain = await domains.FindAsync(domainId, ct);
        ct.ThrowIfCancellationRequested();
        if (domain is null)
        {
            return false;
        }

        // A save replaces the selection; omitted optional categories are withdrawn.
        var categories = Normalize(choices);

        await consents.UpsertAsync(new ConsentRecord
        {
            DomainId = domainId,
            VisitorId = visitorId,
            Categories = categories,
            PolicyVersion = domain.PolicyVersion,
            RecordedAt = clock.UtcNow,
        }, ct);
        return true;
    }

    private static Dictionary<ConsentCategory, bool> Normalize(IReadOnlyDictionary<ConsentCategory, bool> choices) =>
        Enum.GetValues<ConsentCategory>().ToDictionary(category => category,
            category => category == ConsentCategory.Necessary || choices.GetValueOrDefault(category));
}
