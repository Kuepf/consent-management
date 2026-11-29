using ConsentService.Api.Domain;

namespace ConsentService.Api.Data;

public interface IConsentStore
{
    /// <summary>
    /// Returns the visitor's stored consent, or null if they have never saved a choice.
    /// Callers require a new choice and allow only necessary cookies when no record exists.
    /// </summary>
    Task<ConsentRecord?> FindAsync(string domainId, string visitorId, CancellationToken ct = default);

    Task<IReadOnlyList<ConsentRecord>> FindRecordedBeforeAsync(DateTimeOffset cutoff, CancellationToken ct = default);

    Task UpsertAsync(ConsentRecord record, CancellationToken ct = default);
}

public interface IDomainConfigs
{
    Task<DomainConfig?> FindAsync(string domainId, CancellationToken ct = default);
}
