import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Actions } from '@ngrx/effects';
import { firstValueFrom, of } from 'rxjs';
import { ConsentActions } from './consent.actions';
import { ConsentApiService } from './consent-api.service';
import { saveConsent } from './consent.effects';
import { ConsentChoices } from './consent.models';

describe('saving consent', () => {
  let http: HttpTestingController;
  let api: ConsentApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ConsentApiService);
  });

  afterEach(() => http.verify());

  it.each([
    { necessary: true, preferences: true, statistics: true, marketing: false },
    { necessary: true, preferences: false, statistics: false, marketing: false },
    { necessary: true, preferences: true, statistics: true, marketing: true },
  ] satisfies ConsentChoices[])('sends every selected and withdrawn category: %j', async (categories) => {
    const result = firstValueFrom(saveConsent(new Actions(of(ConsentActions.save({ categories }))), api));
    const request = http.expectOne((request) => request.method === 'PUT');

    expect(request.request.body).toEqual({ categories });
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(await result).toEqual(ConsentActions.saveSuccess({ categories }));
  });
});
