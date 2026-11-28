using System.Globalization;
using System.Text.Json;
using ConsentService.Api.Domain;
using ConsentService.Api.Services;
using ConsentService.Api.Tests.Fakes;

namespace ConsentService.Api.Tests;

public class ConsentExpiryTests
{
    private const string Domain = InMemoryDomainConfigs.DomainId;
    private const string Visitor = "returning-visitor";

    [Theory]
    [InlineData("2025-11-28T12:00:00Z", "2026-11-28T11:59:59.9999999Z", false)]
    [InlineData("2025-11-28T12:00:00Z", "2026-11-28T12:00:00Z", true)]
    [InlineData("2025-11-28T12:00:00Z", "2026-11-28T12:00:00.0000001Z", true)]
    [InlineData("2024-02-29T12:00:00Z", "2025-02-28T11:59:59.9999999Z", false)]
    [InlineData("2024-02-29T12:00:00Z", "2025-02-28T12:00:00Z", true)]
    [InlineData("2023-03-01T12:00:00Z", "2024-02-29T12:00:00Z", false)]
    [InlineData("2023-03-01T12:00:00Z", "2024-03-01T12:00:00Z", true)]
    [InlineData("2025-11-28T14:00:00+02:00", "2026-11-28T07:00:00-05:00", true)]
    [InlineData("2025-11-28T14:00:00+02:00", "2026-11-28T06:59:59-05:00", false)]
    [InlineData("2024-03-01T00:30:00+02:00", "2025-02-28T22:30:00Z", true)]
    [InlineData("2024-03-01T00:30:00+02:00", "2025-02-28T22:29:59Z", false)]
    [InlineData("2026-12-01T12:00:00Z", "2026-11-28T12:00:00Z", false)]
    public async Task Consent_expires_at_the_utc_calendar_anniversary(
        string recordedAt, string now, bool expired)
    {
        var record = Record(Parse(recordedAt));
        var service = new ConsentDecisionService(
            new InMemoryConsentStore([record]), new InMemoryDomainConfigs(), new FakeClock(Parse(now)));

        var decision = Assert.IsType<ConsentDecision>(await service.DecideAsync(Domain, Visitor));

        Assert.Equal(expired, decision.ShowBanner);
        Assert.Equal(expired ? BannerReason.ConsentExpired : BannerReason.None, decision.Reason);
        foreach (var category in Enum.GetValues<ConsentCategory>())
        {
            Assert.Equal(!expired || category == ConsentCategory.Necessary, decision.Categories[category]);
        }
    }

    [Fact]
    public async Task Undated_legacy_consent_requires_renewal_and_blocks_optional_categories()
    {
        var service = new ConsentDecisionService(
            new InMemoryConsentStore([Record(null)]), new InMemoryDomainConfigs(),
            new FakeClock(Parse("2026-11-28T12:00:00Z")));

        var decision = Assert.IsType<ConsentDecision>(await service.DecideAsync(Domain, Visitor));

        Assert.True(decision.ShowBanner);
        Assert.Equal(BannerReason.ConsentExpired, decision.Reason);
        foreach (var category in Enum.GetValues<ConsentCategory>())
        {
            Assert.Equal(category == ConsentCategory.Necessary, decision.Categories[category]);
        }
    }

    [Theory]
    [InlineData("2024-01-01T12:00:00Z")]
    [InlineData(null)]
    public async Task Policy_change_keeps_precedence_over_expired_or_undated_consent(string? recordedAt)
    {
        var record = Record(recordedAt is null ? null : Parse(recordedAt), policyVersion: "old-policy");
        var service = new ConsentDecisionService(
            new InMemoryConsentStore([record]), new InMemoryDomainConfigs(),
            new FakeClock(Parse("2026-11-28T12:00:00Z")));

        var decision = Assert.IsType<ConsentDecision>(await service.DecideAsync(Domain, Visitor));

        Assert.True(decision.ShowBanner);
        Assert.Equal(BannerReason.PolicyChanged, decision.Reason);
        Assert.False(decision.Categories[ConsentCategory.Marketing]);
    }

    [Fact]
    public async Task Reading_expired_consent_does_not_change_the_stored_record()
    {
        var record = Record(Parse("2024-01-01T12:00:00Z"));
        var store = new InMemoryConsentStore([record]);
        var service = new ConsentDecisionService(
            store, new InMemoryDomainConfigs(), new FakeClock(Parse("2026-11-28T12:00:00Z")));

        await service.DecideAsync(Domain, Visitor);

        var stored = Assert.IsType<ConsentRecord>(await store.FindAsync(Domain, Visitor));
        Assert.Equal(record.RecordedAt, stored.RecordedAt);
        Assert.True(stored.Categories[ConsentCategory.Marketing]);
    }

    [Fact]
    public async Task Saving_a_new_choice_starts_a_new_twelve_month_period()
    {
        var store = new InMemoryConsentStore([Record(Parse("2024-01-01T12:00:00Z"))]);
        var clock = new FakeClock(Parse("2030-06-15T10:00:00Z"));
        var service = new ConsentDecisionService(store, new InMemoryDomainConfigs(), clock);
        var choices = new Dictionary<ConsentCategory, bool>
        {
            [ConsentCategory.Necessary] = true,
            [ConsentCategory.Preferences] = true,
            [ConsentCategory.Statistics] = false,
            [ConsentCategory.Marketing] = false,
        };

        Assert.True(await service.SaveAsync(Domain, Visitor, choices));

        var stored = Assert.IsType<ConsentRecord>(await store.FindAsync(Domain, Visitor));
        Assert.Equal(clock.UtcNow, stored.RecordedAt);
        var renewed = Assert.IsType<ConsentDecision>(await service.DecideAsync(Domain, Visitor));
        Assert.False(renewed.ShowBanner);
        Assert.Equal(BannerReason.None, renewed.Reason);
        Assert.True(renewed.Categories[ConsentCategory.Preferences]);
        Assert.False(renewed.Categories[ConsentCategory.Statistics]);
        Assert.False(renewed.Categories[ConsentCategory.Marketing]);

        clock.UtcNow = Parse("2031-06-15T09:59:59Z");
        Assert.False((await service.DecideAsync(Domain, Visitor))!.ShowBanner);

        clock.UtcNow = Parse("2031-06-15T10:00:00Z");
        var expiredAgain = Assert.IsType<ConsentDecision>(await service.DecideAsync(Domain, Visitor));
        Assert.True(expiredAgain.ShowBanner);
        Assert.Equal(BannerReason.ConsentExpired, expiredAgain.Reason);
    }

    [Fact]
    public void Expiry_reason_uses_the_public_json_contract()
    {
        var options = JsonDefaults.Configure(new JsonSerializerOptions(JsonSerializerDefaults.Web));
        var decision = ConsentDecision.NecessaryOnly(BannerReason.ConsentExpired);

        using var json = JsonDocument.Parse(JsonSerializer.Serialize(decision, options));

        Assert.Equal("consent-expired", json.RootElement.GetProperty("reason").GetString());
        Assert.True(json.RootElement.GetProperty("showBanner").GetBoolean());
        Assert.False(json.RootElement.GetProperty("categories").GetProperty("marketing").GetBoolean());
    }

    private static DateTimeOffset Parse(string value) =>
        DateTimeOffset.Parse(value, CultureInfo.InvariantCulture);

    private static ConsentRecord Record(DateTimeOffset? recordedAt,
        string policyVersion = InMemoryDomainConfigs.PolicyVersion) => new()
    {
        DomainId = Domain,
        VisitorId = Visitor,
        PolicyVersion = policyVersion,
        RecordedAt = recordedAt,
        Categories = Enum.GetValues<ConsentCategory>().ToDictionary(category => category, _ => true),
    };
}
