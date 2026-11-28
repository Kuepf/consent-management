import { TestBed } from '@angular/core/testing';
import { provideMockStore } from '@ngrx/store/testing';
import { ConsentBanner } from './consent-banner';
import { BannerReason, ConsentDecision } from './consent.models';
import { initialState } from './consent.reducer';

describe('consent banner explanations', () => {
  function render(reason: BannerReason): HTMLElement {
    const decision: ConsentDecision = {
      showBanner: true,
      reason,
      categories: { necessary: true, preferences: false, statistics: false, marketing: false },
    };
    TestBed.configureTestingModule({
      imports: [ConsentBanner],
      providers: [
        provideMockStore({
          initialState: { consent: { ...initialState, status: 'loaded', decision } },
        }),
      ],
    });
    const fixture = TestBed.createComponent(ConsentBanner);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('explains the annual renewal and starts with only necessary cookies selected', () => {
    const banner = render('consent-expired');

    expect(banner.querySelector('h2')?.textContent).toBe('Please renew your cookie consent');
    expect(banner.textContent).toContain('every 12 months');
    const checkboxes = Array.from(banner.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
    expect(checkboxes).toHaveLength(4);
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[0].disabled).toBe(true);
    expect(checkboxes.slice(1).every((checkbox) => !checkbox.checked && !checkbox.disabled)).toBe(true);
  });

  it('keeps the policy-change explanation', () => {
    const banner = render('policy-changed');

    expect(banner.querySelector('h2')?.textContent).toBe('Our cookie policy has changed');
    expect(banner.textContent).not.toContain('every 12 months');
  });

  it('keeps the first-visit explanation', () => {
    const banner = render('no-consent');

    expect(banner.querySelector('h2')?.textContent).toBe('We use cookies');
    expect(banner.textContent).not.toContain('every 12 months');
  });
});
