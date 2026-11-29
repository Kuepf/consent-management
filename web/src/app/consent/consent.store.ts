import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, exhaustMap, filter, finalize, pipe, switchMap, tap } from 'rxjs';
import { ConsentApiService } from './consent-api.service';
import {
  BannerReason, CONSENT_CATEGORIES, ConsentCategory, ConsentChoices, ConsentDecision,
  ConsentStatus, createConsentChoices,
} from './consent.models';

interface ConsentState {
  decision: ConsentDecision | null;
  status: ConsentStatus;
  saving: boolean;
  error: string | null;
  preferencesOpen: boolean;
  draft: ConsentChoices;
}

const initialState: ConsentState = {
  decision: null,
  status: ConsentStatus.Idle,
  saving: false,
  error: null,
  preferencesOpen: false,
  draft: createConsentChoices(),
};

export const ConsentStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => {
    const categories = computed(() => store.status() === ConsentStatus.Loaded
      ? { ...createConsentChoices(), ...store.decision()?.categories, [ConsentCategory.Necessary]: true }
      : createConsentChoices());
    return {
      categories,
      enabledCount: computed(() => CONSENT_CATEGORIES.filter((category) => categories()[category]).length),
      showBanner: computed(() => store.status() === ConsentStatus.Loaded
        && (store.preferencesOpen() || (store.decision()?.showBanner ?? false))),
      bannerReason: computed(() => store.decision()?.reason ?? BannerReason.None),
      canCloseBanner: computed(() => store.preferencesOpen() && store.decision()?.showBanner === false),
    };
  }),
  withMethods((store, api = inject(ConsentApiService)) => {
    const load = rxMethod<void>(pipe(
      filter(() => !store.saving()),
      tap(() => patchState(store, { status: ConsentStatus.Loading, error: null, preferencesOpen: false })),
      switchMap(() => api.load().pipe(
        tap((decision) => patchState(store, {
          decision,
          draft: { ...createConsentChoices(), ...decision.categories, [ConsentCategory.Necessary]: true },
          status: ConsentStatus.Loaded,
        })),
        catchError(() => {
          patchState(store, {
            status: ConsentStatus.Error, decision: null, draft: createConsentChoices(),
            error: 'Could not load your cookie settings. Only necessary cookies are allowed. Please try again.',
          });
          return EMPTY;
        }),
      )),
    ));

    const save = rxMethod<ConsentChoices>(pipe(
      filter(() => !store.saving() && store.status() === ConsentStatus.Loaded),
      exhaustMap((selection) => {
        const categories = { ...selection, [ConsentCategory.Necessary]: true };
        patchState(store, { saving: true, error: null });
        return api.save(categories).pipe(
          tap(() => patchState(store, {
            decision: { showBanner: false, reason: BannerReason.None, categories },
            draft: categories, preferencesOpen: false,
          })),
          catchError(() => {
            patchState(store, { error: 'Could not save your choice. Please try again.' });
            return EMPTY;
          }),
          finalize(() => patchState(store, { saving: false })),
        );
      }),
    ));

    return {
      load,
      setCategory(category: ConsentCategory, allowed: boolean): void {
        if (category !== ConsentCategory.Necessary && store.showBanner() && !store.saving()) {
          patchState(store, { draft: { ...store.draft(), [category]: allowed } });
        }
      },
      saveChoices(): void { save({ ...store.draft() }); },
      acceptAll(): void { save(createConsentChoices(true)); },
      rejectAll(): void { save(createConsentChoices()); },
      openPreferences(): void {
        if (store.status() === ConsentStatus.Loaded && !store.saving()) {
          patchState(store, { preferencesOpen: true, draft: { ...store.categories() }, error: null });
        }
      },
      closePreferences(): void {
        if (store.canCloseBanner() && !store.saving()) {
          patchState(store, { preferencesOpen: false, draft: { ...store.categories() }, error: null });
        }
      },
    };
  }),
);
