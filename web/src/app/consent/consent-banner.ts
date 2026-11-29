import { Component, computed, inject } from '@angular/core';
import { CONSENT_CATEGORY_OPTIONS } from './consent-content';
import { BannerReason, ConsentCategory } from './consent.models';
import { ConsentStore } from './consent.store';

@Component({
  selector: 'app-consent-banner',
  templateUrl: './consent-banner.html',
  styleUrls: [
    './consent-banner.scss',
    './styles/consent-frame.scss',
    './styles/consent-actions.scss',
    './styles/consent-categories.scss',
    './styles/consent-responsive.scss',
  ],
})
export class ConsentBanner {
  protected readonly store = inject(ConsentStore);
  protected readonly categories = CONSENT_CATEGORY_OPTIONS;
  protected readonly categoryTypes = ConsentCategory;
  protected readonly reasons = BannerReason;

  protected readonly heading = computed(() => {
    switch (this.store.bannerReason()) {
      case BannerReason.PolicyChanged:
        return 'Our cookie policy has changed';
      case BannerReason.ConsentExpired:
        return 'Please renew your cookie consent';
      default:
        return this.store.canCloseBanner() ? 'Your cookie preferences' : 'We use cookies';
    }
  });
}
