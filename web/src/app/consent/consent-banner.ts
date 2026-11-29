import { Component, computed, effect, inject, signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { ConsentActions } from './consent.actions';
import { ConsentCategory, ConsentChoices } from './consent.models';
import { selectBannerReason, selectDecision, selectError, selectSaving, selectShowBanner } from './consent.selectors';

@Component({
  selector: 'app-consent-banner',
  templateUrl: './consent-banner.html',
  styleUrls: [
    './consent-banner.scss',
    './styles/consent-frame.scss',
    './styles/consent-categories.scss',
    './styles/consent-preferences.scss',
    './styles/consent-responsive.scss',
  ],
})
export class ConsentBanner {
  private readonly store = inject(Store);

  protected readonly visible = this.store.selectSignal(selectShowBanner);
  protected readonly saving = this.store.selectSignal(selectSaving);
  protected readonly error = this.store.selectSignal(selectError);
  protected readonly reason = this.store.selectSignal(selectBannerReason);
  private readonly decision = this.store.selectSignal(selectDecision);

  protected readonly categories: ReadonlyArray<{ id: ConsentCategory; label: string; description: string }> = [
    { id: 'necessary', label: 'Necessary', description: 'Keep the site secure and working.' },
    { id: 'preferences', label: 'Preferences', description: 'Remember the little things, like your language.' },
    { id: 'statistics', label: 'Statistics', description: 'Help us understand how the site is used.' },
    { id: 'marketing', label: 'Marketing', description: 'Allow more relevant ads and offers.' },
  ];
  protected readonly choices = signal<ConsentChoices>(allSetTo(false));

  protected readonly heading = computed(() => {
    switch (this.reason()) {
      case 'policy-changed':
        return 'Our cookie policy has changed';
      case 'consent-expired':
        return 'Please renew your cookie consent';
      default:
        return 'We use cookies';
    }
  });

  constructor() {
    // Start the toggles from whatever the visitor chose last time.
    effect(() => {
      const decision = this.decision();
      if (decision) {
        this.choices.set({ ...decision.categories });
      }
    });
  }

  protected toggle(category: ConsentCategory, checked: boolean): void {
    this.choices.update((current) => ({ ...current, [category]: checked }));
  }

  protected acceptAll(): void {
    this.save(allSetTo(true));
  }

  protected rejectAll(): void {
    this.save(allSetTo(false));
  }

  protected saveChoices(): void {
    this.save(this.choices());
  }

  private save(categories: ConsentChoices): void {
    this.store.dispatch(ConsentActions.save({ categories: { ...categories, necessary: true } }));
  }
}

function allSetTo(value: boolean): ConsentChoices {
  return { necessary: true, preferences: value, statistics: value, marketing: value };
}
