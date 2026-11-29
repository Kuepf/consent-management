import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BannerReason, ConsentCategory, ConsentStatus, createConsentChoices } from './consent.models';
import { ConsentStore } from './consent.store';

describe('ConsentStore', () => {
  let store: InstanceType<typeof ConsentStore>;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(ConsentStore);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify({ ignoreCancelled: true }));
  function load(showBanner = true, allAllowed = false) {
    store.load();
    http.expectOne((request) => request.method === 'GET').flush({
      showBanner, reason: showBanner ? BannerReason.NoConsent : BannerReason.None,
      categories: createConsentChoices(allAllowed),
    });
  }

  it('fails closed before loading and on errors, then retries', () => {
    expect(store.categories()).toEqual(createConsentChoices());
    store.load();
    expect(store.status()).toBe(ConsentStatus.Loading);
    http.expectOne((request) => request.method === 'GET').flush(null, { status: 503, statusText: 'Unavailable' });
    expect(store.status()).toBe(ConsentStatus.Error);
    expect(store.categories()).toEqual(createConsentChoices());
    expect(store.showBanner()).toBe(false);
    load(false, true);
    expect(store.error()).toBeNull();
    expect(store.enabledCount()).toBe(4);
  });

  it('cancels an older load instead of applying a stale decision', () => {
    store.load();
    const older = http.expectOne((request) => request.method === 'GET');
    store.load();
    expect(older.cancelled).toBe(true);
    http.expectOne((request) => request.method === 'GET').flush({
      showBanner: false, reason: BannerReason.None, categories: createConsentChoices(true),
    });
    expect(store.enabledCount()).toBe(4);
  });

  it('keeps drafts separate and can discard a reopened edit', () => {
    load(false, true);
    store.openPreferences();
    store.setCategory(ConsentCategory.Marketing, false);
    store.setCategory(ConsentCategory.Necessary, false);
    expect(store.draft().marketing).toBe(false);
    expect(store.draft().necessary).toBe(true);
    expect(store.categories().marketing).toBe(true);
    expect(store.canCloseBanner()).toBe(true);
    store.closePreferences();
    expect(store.showBanner()).toBe(false);
    expect(store.draft().marketing).toBe(true);
    http.expectNone((request) => request.method === 'PUT');
  });

  it('cannot close a required consent request', () => {
    load();
    store.closePreferences();
    expect(store.showBanner()).toBe(true);
    expect(store.canCloseBanner()).toBe(false);
  });

  it('persists every flag and ignores duplicate saves and loads while saving', () => {
    load();
    store.setCategory(ConsentCategory.Statistics, true);
    store.saveChoices();
    store.acceptAll();
    store.load();
    const requests = http.match(() => true);
    expect(requests).toHaveLength(1);
    expect(requests[0].request.body.categories).toEqual({ necessary: true, preferences: false, statistics: true, marketing: false });
    expect(store.saving()).toBe(true);
    requests[0].flush(null);
    expect(store.saving()).toBe(false);
    expect(store.showBanner()).toBe(false);
    expect(store.categories().statistics).toBe(true);
    expect(store.enabledCount()).toBe(2);
  });

  it('preserves drafts and saved choices on failure, and allows retry', () => {
    load(false, true);
    store.openPreferences();
    store.setCategory(ConsentCategory.Marketing, false);
    store.saveChoices();
    http.expectOne((request) => request.method === 'PUT').flush(null, { status: 503, statusText: 'Unavailable' });
    expect(store.saving()).toBe(false);
    expect(store.error()).toContain('Could not save');
    expect(store.categories().marketing).toBe(true);
    expect(store.draft().marketing).toBe(false);
    store.saveChoices();
    http.expectOne((request) => request.method === 'PUT').flush(null);
    expect(store.categories().marketing).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.showBanner()).toBe(false);
  });

  it.each([true, false])('saves all flags for all-allowed=%s', (allAllowed) => {
    load();
    if (allAllowed) store.acceptAll(); else store.rejectAll();
    const request = http.expectOne((request) => request.method === 'PUT');
    expect(request.request.body.categories).toEqual(createConsentChoices(allAllowed));
    request.flush(null);
    expect(store.categories()).toEqual(createConsentChoices(allAllowed));
  });

  it('does not save before a decision has loaded', () => {
    store.acceptAll();
    store.saveChoices();
    http.expectNone(() => true);
  });
});
