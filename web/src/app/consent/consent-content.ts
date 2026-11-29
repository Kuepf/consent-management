import { ConsentCategory } from './consent.models';

export const CONSENT_CATEGORY_OPTIONS: ReadonlyArray<{
  id: ConsentCategory;
  label: string;
  description: string;
}> = [
  { id: ConsentCategory.Necessary, label: 'Necessary', description: 'Keep the site secure and working.' },
  { id: ConsentCategory.Preferences, label: 'Preferences', description: 'Remember the little things, like your language.' },
  { id: ConsentCategory.Statistics, label: 'Statistics', description: 'Help us understand how the site is used.' },
  { id: ConsentCategory.Marketing, label: 'Marketing', description: 'Allow more relevant ads and offers.' },
];
