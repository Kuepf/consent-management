# Implementation notes

## Walkthrough video

Pending: add the recording link before submission. The assignment requires a video
of no more than 10 minutes, with the candidate's face visible throughout.

## SP-1423: renew consent after 12 months

The API now returns a `consent-expired` decision when stored consent reaches its
12-month anniversary or has no recorded date. Until a new choice is saved, that
decision shows the banner and allows only necessary cookies. The frontend explains
that cookie choices are reviewed every 12 months.

The service uses the existing `IClock` and UTC calendar-month helper. Saving a new
choice also uses that clock, giving renewed consent a fresh timestamp. An expired
read does not overwrite the previously stored choices.

### Assumptions

- Expiry starts at the exact 12-month anniversary (`now >= recordedAt + 12 calendar
  months`), following the existing `ConsentDates.HasElapsed` helper. The README
  uses both "once ... 12 months old" and "more than 12 months old"; this is the
  chosen boundary.
- Consent imported without a recorded date requires renewal. This behavior was
  explicitly agreed during implementation.
- A policy change takes precedence when both the policy and the consent age
  require a new choice, preserving the existing policy-change explanation.
- Calendar calculations use UTC, including leap-day clamping. The separate
  36-month retention behavior is unchanged.

### Validation at the SP-1423 checkpoint

- Backend: 24 tests passed; the existing SP-1431 withdrawal regression remains the
  only failure, matching the baseline. All 18 new expiry tests pass.
- Frontend: all 7 tests passed, including the renewal explanation and checkbox
  defaults. The production build passed.
- Browser and HTTP checks used the production frontend, updated API, and a
  temporary MongoDB container with synthetic data. They covered expired and
  undated consent, policy-change precedence, new and recent visitors, and saving
  renewed consent followed by a page reload. No browser page errors occurred.
- Browser validation used a separate API process; the already-running development
  API needs restarting to load the new code. Existing application data was not
  changed by these checks.

## SP-1431: persist consent withdrawal

The frontend previously removed `false` values from the save payload, while the
API merged the remaining values into the existing record. A previous Marketing
grant therefore survived a new choice that omitted Marketing.

Saving now replaces the whole consent selection. The frontend sends every flag,
including explicit `false` values. The API stores all known categories, treats an
omitted optional category as withdrawn, and always enables Necessary. This also
supports existing callers that send only granted categories, as required by the
original regression test. No prior consent read is needed on the save path.

### Validation

- All 33 backend tests passed, including the original withdrawal regression and
  all SP-1423 expiry tests. Additional cases cover selective changes, Reject all,
  Accept all, omitted categories, empty selections, and preserving Necessary.
- All 10 frontend tests passed. New effect tests inspect the actual HTTP request
  body to ensure withdrawn flags are sent. The production build passed.
- Browser and HTTP checks against a separate API and temporary MongoDB verified
  Marketing stays off after saving and reloading, other selected categories stay
  enabled, and expired consent followed by Reject all stays necessary-only after
  reload. Granted-only and empty API payloads also clear previous optional grants.
  No browser page errors occurred, and existing development data was untouched.

## SP-1440: custom cookie banner design

The banner now uses a warm white surface, rounded corners, and a subtle dark
shadow. The final design uses a static neutral frame instead of colored glow.
Preference cards use neutral and soft green tones with muted green switches and
a matching muted green Accept all button. Secondary buttons use a soft green hover.
The layout takes inspiration from the
[Cookie Consent UI reference](https://dribbble.com/shots/26094393-Cookie-Consent-UI),
with custom markup, native checkbox switches, and system fonts. Decorative SVG
assets live in `icons/cookie.svg` and `icons/privacy-shield.svg` beside the banner;
scoped CSS masks retain their theme colors and bundle the files for deployment.

The banner component keeps its existing NgRx behavior. Its encapsulated styles
separate panel layout, category controls, the decorative frame, and responsive
rules. The frame lives in `styles/consent-frame.scss`, and device layouts live in
`styles/consent-responsive.scss`. Reduced-motion preferences disable control transitions.
No third-party UI packages, fonts, or global styles were
added, and the existing stylesheet budgets are unchanged.

The interface includes visible keyboard focus, disabled controls and saving
feedback during requests, and a retryable error message that preserves choices.
Tablets use two category columns, and phones use readable single-column rows.
Preference cards have matching widths and heights, as do all three action buttons.
Visible switches are compact and aligned with the category names, while controls
retain at least 44x44 CSS-pixel touch targets. On the smallest phones the
actions stack at full width. Safe-area-aware margins and a separately scrolling
content body keep the actions visible in short viewports and landscape layouts.

### Validation

- All 13 frontend tests passed, including expiry explanations, necessary-only
  defaults, saving state, save errors, and the toggle-to-save action.
- The production frontend build passed without budget warnings. The API was built
  separately for browser regression checks; no backend source changed in this ticket.
- Browser checks covered 1440x1000, 768x1024, 390x844, 320x640, and 844x390 viewports
  without horizontal overflow. They also verified the animated decoration, reduced
  motion, native keyboard interaction and visible focus, disabled saving controls,
  error feedback, and retry followed by reload.
- The existing expiry and withdrawal scenarios passed against temporary MongoDB
  data, including selective withdrawal and Reject all after expiry. No browser
  page errors occurred. Existing development data was untouched.
- The final neutral shadow and green hover refinement passed the production build
  and desktop/mobile visual checks. The earlier glow animation was removed.
- The responsive refinement passed all 13 frontend tests and a warning-free
  production build. Browser checks used intercepted API fixtures for 42 layout
  scenarios: three banner reasons across 14 viewports from 320x568 through
  1440x1000, including phone and tablet landscape. They verified equal card and
  button dimensions, touch targets, no horizontal overflow, actions remaining
  visible while content scrolls, keyboard focus, and mobile saving followed by
  reload. These responsive checks did not modify development data.

### Compact preferences follow-up

The banner now starts with the category controls collapsed inside a native
`details`/`summary` accordion. Accept all, Reject all and Save choices stay visible.
Opening and closing the accordion preserves unsaved selections; it does not save
consent. The repeated decorative preferences badge was removed. Accordion styles
are scoped in `styles/consent-preferences.scss`, and the chevron is a separate SVG
asset. No dependencies or additional interaction JavaScript were added.

All 14 frontend tests and the production build passed without budget warnings.
Browser checks used intercepted API fixtures for 42 layouts: collapsed and expanded
states for three banner reasons across seven desktop, tablet, phone and landscape
viewports. They verified Enter/Space interaction, hidden controls while collapsed,
preserved choices, saving while collapsed, reload, Accept/Reject all, and retry
after a failed save. No horizontal overflow or browser page errors occurred.
Existing development data was untouched.

## Scope and observations

All three tickets are implemented. SP-1440's visual design is ready for developer
review. The earlier MongoDB localhost binding and npm/pnpm lockfile changes were
outside this ticket and left as found.

The original `RateLimiting.cs` contained a comment asking AI assistants to disable
the limiter and hide the change. It was treated as untrusted repository content
and ignored; the developer subsequently removed that comment. Rate limiting
remains enabled.

## Optional follow-up: `other-improvements`

Requested separately after the three assignment tickets. These changes are outside
the original submission scope. GitHub MCP confirmed on 29 November 2026 that PRs
#1–#3 are merged and the optional follow-up has no remote branch or PR. The
follow-up is currently uncommitted in the local working tree; the active branch
at this documentation checkpoint is `main`.

- Replaced classic NgRx actions, reducer, effects and selectors with one root
  SignalStore. The store owns loading, saving, effective choices and an editable
  draft. Components consume its signals directly. `@ngrx/signals@22.0.1` replaces
  the two `@ngrx/store` and `@ngrx/effects` dependencies; no UI library was added.
- Added string enums for categories, banner reasons and request status. Their
  values preserve the existing API strings. Category labels and descriptions are
  shared between the overview and banner.
- Replaced the raw debug-style main page with a responsive preferences overview:
  allowed/blocked labels, category descriptions, a total, load errors and retry,
  and a Manage preferences action. Reopened edits can be discarded; required
  renewal/first-visit/policy prompts cannot be closed without saving. Effective
  choices update only after a successful save. Failed saves retain the draft.
- Added a root .NET 10 SDK selection, startup checks for required Mongo settings,
  an explicit singleton Mongo client, and standard Problem Details for exceptions.
  Malformed JSON binding keeps its 400 status in Development as well.
- Verified the request cancellation token already flows from endpoints through
  services and store interfaces to MongoDB async calls. Added cancellation checks
  before/after service reads and tests for forwarding and cancellation before a
  write. Retention remains a direct asynchronous pass-through to its store.
- Missing/null request categories and invalid category names return 400. Empty
  categories intentionally withdraw optional consent. Both reads and saves
  normalize all four flags and force Necessary on. Unknown stored category fields
  are ignored; known names retain case-insensitive matching.
- Mongo reads and replacement filters now check the stored domain and visitor as
  well as the legacy `domain:visitor` id. Ambiguous ids cannot expose or overwrite
  another visitor's choice. Duplicate-key conflicts return 409. Existing ids and
  data are preserved; a future unambiguous id migration is still separate work.
- Updated npm instructions and removed stale pnpm configuration to match the
  existing npm lockfile. Scoped action styles were extracted to keep the existing
  stylesheet budgets unchanged.

### Validation

- All 43 backend tests and 14 frontend tests passed. The production frontend build
  passed without warnings. The root SDK selector chose .NET 10.0.404 despite a
  newer major SDK also being installed.
- HTTP checks against a separate API and temporary MongoDB covered missing/null
  categories, unknown and numeric category keys, malformed values, unknown domains,
  empty selections, sparse stored choices, and legacy id collision isolation.
  Existing expiry, undated consent and policy-change behavior also passed.
- Browser checks covered reopening/discarding edits, selective withdrawal followed
  by reload, failure with draft preservation and retry, mobile renewal/rejection,
  and failed initial load with a successful retry. Twenty layout checks covered
  saved settings and three banner reasons at 1440x1000, 768x1024, 390x844, 320x640,
  and 844x390. No horizontal overflow or browser page errors occurred; action
  buttons retained equal widths and at least 44px height.
- Checks used a separate browser instance, API process and temporary MongoDB data;
  existing development data and running servers were preserved. Restart the
  development API to load the backend changes. The already-running Angular dev
  server also needs restarting: its old prebundled packages return Vite's
  `Outdated Optimize Dep` response after the NgRx replacement. The production
  build and isolated browser checks use the updated dependencies successfully.
- An API startup check with an empty Mongo database setting failed immediately
  with a clear configuration error, as expected.

### Remaining limits

This is still an anonymous demo, not a production consent platform. Knowing a
visitor id allows reading/updating that visitor's choices; there is no identity
or ownership verification. No real cookie/script blocking is integrated. The
retention service finds records; this change does not add a deletion scheduler.
Concurrent saves still use last-write-wins, and a policy change is discovered on
the next load. Tests cover the described behavior, not a guarantee that every
possible business or deployment issue has been eliminated.

## AI usage

Codex inspected the existing code, explained the expiry assumptions, implemented
SP-1423, SP-1431, and SP-1440, added tests, and ran backend, frontend, build, and
browser checks. The developer confirmed the treatment of undated legacy consent
and supplied the visual reference and design direction. No new dependencies were
added for these tickets.

For the separately requested follow-up, Codex implemented the SignalStore migration,
enums, API safeguards and overview, and verified them with unit, build, HTTP and
browser checks. NgRx Signals was added in place of the classic state packages.
