import { TestBed } from '@angular/core/testing';
import { provideMockStore } from '@ngrx/store/testing';
import { Store } from '@ngrx/store';
import { ConsentBanner } from './consent-banner';
import { ConsentActions } from './consent.actions';
import { BannerReason, ConsentDecision } from './consent.models';
import { ConsentState, initialState } from './consent.reducer';

describe('consent banner explanations', () => {
  function render(reason: BannerReason, state: Partial<ConsentState> = {}): HTMLElement {
    const decision: ConsentDecision = {
      showBanner: true,
      reason,
      categories: { necessary: true, preferences: false, statistics: false, marketing: false },
    };
    TestBed.configureTestingModule({
      imports: [ConsentBanner],
      providers: [
        provideMockStore({
          initialState: { consent: { ...initialState, status: 'loaded', decision, ...state } },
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
    expect(banner.querySelector('details')!.open).toBe(false);
    banner.querySelector('summary')!.click();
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

  it('disables the controls and announces a save in progress', () => {
    const banner = render('no-consent', { saving: true });

    expect(banner.querySelector('[role="dialog"]')?.getAttribute('aria-busy')).toBe('true');
    const controls = Array.from(banner.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button'));
    expect(controls.every((control) => control.disabled)).toBe(true);
    expect(banner.textContent).toContain('Saving…');
  });

  it('shows save errors without dismissing the visitor’s choices', () => {
    const message = 'Could not save your choice. Please try again.';
    const banner = render('no-consent', { error: message });

    expect(banner.querySelector('[role="alert"]')?.textContent).toBe(message);
    expect(banner.querySelector<HTMLInputElement>('input[aria-label="Marketing"]')?.disabled).toBe(false);
  });

  it('saves the native toggle selection including withdrawn categories', () => {
    const banner = render('no-consent');
    const dispatch = vi.spyOn(TestBed.inject(Store), 'dispatch');

    banner.querySelector('summary')!.click();
    banner.querySelector<HTMLInputElement>('input[aria-label="Statistics"]')!.click();
    const save = Array.from(banner.querySelectorAll('button')).find((button) => button.textContent?.trim() === 'Save choices');
    save!.click();

    expect(dispatch).toHaveBeenCalledWith(ConsentActions.save({
      categories: { necessary: true, preferences: false, statistics: true, marketing: false },
    }));
  });

  it('starts collapsed and preserves unsaved choices when collapsed and reopened', () => {
    const banner = render('no-consent');
    const details = banner.querySelector('details')!;
    const summary = banner.querySelector('summary')!;
    const statistics = banner.querySelector<HTMLInputElement>('input[aria-label="Statistics"]')!;
    const dispatch = vi.spyOn(TestBed.inject(Store), 'dispatch');

    expect(details.open).toBe(false);
    expect(banner.querySelectorAll('.banner__actions button')).toHaveLength(3);
    summary.click();
    expect(details.open).toBe(true);
    statistics.click();
    summary.click();
    expect(details.open).toBe(false);
    summary.click();
    expect(statistics.checked).toBe(true);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
