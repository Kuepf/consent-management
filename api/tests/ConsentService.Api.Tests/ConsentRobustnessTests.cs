using System.Text.Json;
using ConsentService.Api.Common;
using ConsentService.Api.Data;
using ConsentService.Api.Domain;
using ConsentService.Api.Endpoints;
using ConsentService.Api.Services;
using ConsentService.Api.Tests.Fakes;

namespace ConsentService.Api.Tests;

public class ConsentRobustnessTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 29, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task Missing_stored_categories_are_denied_and_necessary_is_always_enabled()
    {
        var record = new ConsentRecord
        {
            DomainId = InMemoryDomainConfigs.DomainId, VisitorId = "visitor",
            PolicyVersion = InMemoryDomainConfigs.PolicyVersion, RecordedAt = Now,
            Categories = new() { [ConsentCategory.Necessary] = false, [ConsentCategory.Statistics] = true },
        };
        var service = new ConsentDecisionService(new InMemoryConsentStore([record]),
            new InMemoryDomainConfigs(), new FakeClock(Now));
        var result = Assert.IsType<ConsentDecision>(await service.DecideAsync(record.DomainId, record.VisitorId));
        Assert.Equal(4, result.Categories.Count);
        Assert.True(result.Categories[ConsentCategory.Necessary]);
        Assert.True(result.Categories[ConsentCategory.Statistics]);
        Assert.False(result.Categories[ConsentCategory.Marketing]);
        Assert.False(result.Categories[ConsentCategory.Preferences]);
    }

    [Fact]
    public async Task Unknown_domain_does_not_write()
    {
        var store = new TrackingStore();
        var service = new ConsentDecisionService(store, new InMemoryDomainConfigs(), new FakeClock(Now));
        Assert.False(await service.SaveAsync("unknown", "visitor", new Dictionary<ConsentCategory, bool>()));
        Assert.False(store.Written);
    }

    [Fact]
    public async Task Invalid_categories_are_rejected_before_storage()
    {
        var store = new TrackingStore();
        var service = new ConsentDecisionService(store, new InMemoryDomainConfigs(), new FakeClock(Now));
        await Assert.ThrowsAsync<ArgumentException>(() => service.SaveAsync("domain", "visitor",
            new Dictionary<ConsentCategory, bool> { [(ConsentCategory)99] = true }));
        Assert.False(store.Written);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Precancelled_requests_do_not_touch_storage(bool saving)
    {
        using var cancellation = new CancellationTokenSource();
        cancellation.Cancel();
        var store = new TrackingStore();
        var domains = new TrackingDomains();
        var service = new ConsentDecisionService(store, domains, new FakeClock(Now));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => saving
            ? service.SaveAsync("domain", "visitor", new Dictionary<ConsentCategory, bool>(), cancellation.Token)
            : (Task)service.DecideAsync("domain", "visitor", cancellation.Token));
        Assert.Null(domains.ReceivedToken);
        Assert.False(store.Written);
        Assert.Null(store.ReadToken);
    }

    [Fact]
    public async Task Cancellation_after_domain_lookup_prevents_a_write_even_if_a_store_ignores_it()
    {
        using var cancellation = new CancellationTokenSource();
        var store = new TrackingStore();
        var domains = new TrackingDomains { OnRead = cancellation.Cancel };
        var service = new ConsentDecisionService(store, domains, new FakeClock(Now));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => service.SaveAsync("domain", "visitor",
            new Dictionary<ConsentCategory, bool>(), cancellation.Token));
        Assert.Equal(cancellation.Token, domains.ReceivedToken);
        Assert.False(store.Written);
    }

    [Fact]
    public async Task Request_token_reaches_domain_reads_consent_reads_writes_and_retention_queries()
    {
        using var cancellation = new CancellationTokenSource();
        var store = new TrackingStore();
        var domains = new TrackingDomains();
        var clock = new FakeClock(Now);
        var service = new ConsentDecisionService(store, domains, clock);
        await service.DecideAsync("domain", "visitor", cancellation.Token);
        await service.SaveAsync("domain", "visitor", new Dictionary<ConsentCategory, bool>(), cancellation.Token);
        await new RetentionService(store, clock).RecordsPastRetentionAsync(cancellation.Token);
        Assert.Equal(cancellation.Token, domains.ReceivedToken);
        Assert.Equal(cancellation.Token, store.ReadToken);
        Assert.Equal(cancellation.Token, store.WriteToken);
        Assert.Equal(cancellation.Token, store.RetentionToken);
        Assert.Equal(Now.AddMonths(-36), store.Cutoff);
    }

    [Theory]
    [InlineData("{\"categories\":{\"unexpected\":true}}")]
    [InlineData("{\"categories\":{\"99\":true}}")]
    [InlineData("{\"categories\":{\"0\":true}}")]
    public void Unknown_json_category_keys_are_rejected(string json)
    {
        var options = JsonDefaults.Configure(new JsonSerializerOptions(JsonSerializerDefaults.Web));
        Assert.Throws<JsonException>(() => JsonSerializer.Deserialize<SaveConsentRequest>(json, options));
    }

    private sealed class TrackingDomains : IDomainConfigs
    {
        public CancellationToken? ReceivedToken { get; private set; }
        public Action? OnRead { get; init; }
        public Task<DomainConfig?> FindAsync(string domainId, CancellationToken ct = default)
        {
            ReceivedToken = ct;
            OnRead?.Invoke();
            return Task.FromResult<DomainConfig?>(new(domainId, "Domain", "v1"));
        }
    }

    private sealed class TrackingStore : IConsentStore
    {
        public bool Written { get; private set; }
        public CancellationToken? ReadToken { get; private set; }
        public CancellationToken? WriteToken { get; private set; }
        public CancellationToken? RetentionToken { get; private set; }
        public DateTimeOffset? Cutoff { get; private set; }
        public Task<ConsentRecord?> FindAsync(string domainId, string visitorId, CancellationToken ct = default)
        {
            ReadToken = ct;
            return Task.FromResult<ConsentRecord?>(null);
        }
        public Task UpsertAsync(ConsentRecord record, CancellationToken ct = default)
        {
            Written = true;
            WriteToken = ct;
            return Task.CompletedTask;
        }
        public Task<IReadOnlyList<ConsentRecord>> FindRecordedBeforeAsync(DateTimeOffset cutoff, CancellationToken ct = default)
        {
            RetentionToken = ct;
            Cutoff = cutoff;
            return Task.FromResult<IReadOnlyList<ConsentRecord>>([]);
        }
    }
}
