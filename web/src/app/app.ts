import { Component, computed, inject } from '@angular/core';
import { ConsentBanner } from './consent/consent-banner';
import { CONSENT_CATEGORY_OPTIONS } from './consent/consent-content';
import { ConsentCategory, ConsentStatus } from './consent/consent.models';
import { ConsentStore } from './consent/consent.store';

@Component({
  selector: 'app-root',
  imports: [ConsentBanner],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly store = inject(ConsentStore);
  protected readonly categories = CONSENT_CATEGORY_OPTIONS;
  protected readonly categoryTypes = ConsentCategory;
  protected readonly statuses = ConsentStatus;
  protected readonly statusLabel = computed(() => {
    switch (this.store.status()) {
      case ConsentStatus.Idle:
      case ConsentStatus.Loading: return 'Loading preferences';
      case ConsentStatus.Error: return 'Connection unavailable';
      default:
        if (this.store.saving()) return 'Saving your choices';
        if (this.store.decision()?.showBanner) return 'Your choice is needed';
        return this.store.preferencesOpen() ? 'Reviewing preferences' : 'Preferences ready';
    }
  });

  constructor() {
    this.store.load();
  }
}
