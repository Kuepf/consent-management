import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ConsentBanner } from './consent-banner';
import { BannerReason, createConsentChoices } from './consent.models';
import { ConsentStore } from './consent.store';

describe('consent banner', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ConsentBanner], providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function render(reason = BannerReason.NoConsent) {
    TestBed.inject(ConsentStore).load();
    http.expectOne((request) => request.method === 'GET').flush({
      showBanner: true, reason, categories: createConsentChoices(),
    });
    const fixture = TestBed.createComponent(ConsentBanner);
    fixture.detectChanges();
    return fixture;
  }

  it.each([
    [BannerReason.NoConsent, 'We use cookies'],
    [BannerReason.PolicyChanged, 'Our cookie policy has changed'],
    [BannerReason.ConsentExpired, 'Please renew your cookie consent'],
  ])('explains %s and starts necessary-only', (reason, heading) => {
    const element: HTMLElement = render(reason).nativeElement;
    expect(element.querySelector('h2')?.textContent).toBe(heading);
    expect(element.textContent?.includes('every 12 months')).toBe(reason === BannerReason.ConsentExpired);
    const inputs = Array.from(element.querySelectorAll<HTMLInputElement>('input'));
    expect(inputs).toHaveLength(4);
    expect(inputs[0].checked && inputs[0].disabled).toBe(true);
    expect(inputs.slice(1).every((input) => !input.checked && !input.disabled)).toBe(true);
    expect(element.querySelector('[aria-label="Close preferences"]')).toBeNull();
  });

  it('saves native toggle choices and disables controls until the request finishes', () => {
    const fixture = render();
    const element: HTMLElement = fixture.nativeElement;
    element.querySelector<HTMLInputElement>('input[aria-label="Statistics"]')!.click();
    Array.from(element.querySelectorAll('button')).find((button) => button.textContent?.trim() === 'Save choices')!.click();
    fixture.detectChanges();
    const request = http.expectOne((request) => request.method === 'PUT');
    expect(request.request.body.categories).toEqual({ necessary: true, preferences: false, statistics: true, marketing: false });
    expect(element.querySelector('[role="dialog"]')?.getAttribute('aria-busy')).toBe('true');
    expect(Array.from(element.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button')).every((control) => control.disabled)).toBe(true);
    request.flush(null);
    fixture.detectChanges();
    expect(element.querySelector('[role="dialog"]')).toBeNull();
  });

  it('shows a save failure while preserving the selected toggle', () => {
    const fixture = render();
    const element: HTMLElement = fixture.nativeElement;
    element.querySelector<HTMLInputElement>('input[aria-label="Marketing"]')!.click();
    TestBed.inject(ConsentStore).saveChoices();
    http.expectOne((request) => request.method === 'PUT').flush(null, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Could not save');
    expect(element.querySelector<HTMLInputElement>('input[aria-label="Marketing"]')!.checked).toBe(true);
    expect(element.querySelector<HTMLInputElement>('input[aria-label="Marketing"]')!.disabled).toBe(false);
  });
});
