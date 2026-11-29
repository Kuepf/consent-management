export enum ConsentCategory {
  Necessary = 'necessary',
  Preferences = 'preferences',
  Statistics = 'statistics',
  Marketing = 'marketing',
}

export const CONSENT_CATEGORIES: readonly ConsentCategory[] = Object.values(ConsentCategory);

export type ConsentChoices = Record<ConsentCategory, boolean>;

export enum BannerReason {
  None = 'none',
  NoConsent = 'no-consent',
  PolicyChanged = 'policy-changed',
  ConsentExpired = 'consent-expired',
}

export enum ConsentStatus {
  Idle = 'idle',
  Loading = 'loading',
  Loaded = 'loaded',
  Error = 'error',
}

export function createConsentChoices(optionalAllowed = false): ConsentChoices {
  return {
    [ConsentCategory.Necessary]: true,
    [ConsentCategory.Preferences]: optionalAllowed,
    [ConsentCategory.Statistics]: optionalAllowed,
    [ConsentCategory.Marketing]: optionalAllowed,
  };
}

export interface ConsentDecision {
  showBanner: boolean;
  reason: BannerReason;
  categories: ConsentChoices;
}
