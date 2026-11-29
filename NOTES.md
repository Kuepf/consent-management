# Implementation notes

## Walkthrough video

[Cookie Banner Fixes and Expiration Logic Walkthrough — Loom (8:39)](https://www.loom.com/share/06f1c28b4eac47d7b1012d6af7777d34)

The share link was checked without signing in on 30 November 2026.

## What changed and why

- **SP-1423 — consent renewal:** consent expires at its 12-month anniversary.
  Missing recorded dates also require renewal. Until a new choice is saved, the
  API allows only necessary cookies and the banner explains why it is asking again.
  Saving uses the existing injectable clock and starts a fresh consent period;
  reading expired consent does not modify the stored record.
- **SP-1431 — withdrawal:** the frontend sends all category flags, including
  explicit `false` values. The API replaces the selection instead of merging
  previous grants, treats omitted optional categories as withdrawn, and always
  enables Necessary. Marketing therefore stays off after saving and reloading.
- **SP-1440 — banner UI:** custom, scoped styles provide a warm white surface,
  neutral shadow, soft green controls, native checkbox switches, keyboard focus,
  saving feedback and retryable errors. Preferences start collapsed in a native
  accordion; opening/closing it preserves unsaved choices. The three action buttons
  stay visible. Layouts support phones, tablets, desktops and short landscape
  screens. SVGs are separate assets; system fonts are used. No dependencies were
  added for the assignment.

## Assumptions

- Expiry begins at `now >= recordedAt + 12 calendar months`, following the existing
  calendar-month helper. Calculations use UTC, including leap-day clamping.
- Undated legacy consent requires a new choice rather than retaining optional grants.
- Policy-change messaging takes precedence when both the policy and consent age
  require renewal.
- A save is a complete replacement selection; omitted optional categories mean
  withdrawal, while Necessary cannot be disabled.

## Validation

- **33 backend tests passed**, including expiry boundaries, leap days, undated
  consent, policy precedence, omitted categories, and withdrawal regressions.
- **14 frontend tests passed**, covering explanations, defaults, saving/error
  feedback, explicit false values, and accordion choice preservation.
- The production frontend build passed without budget warnings.
- Browser/HTTP checks covered selective withdrawal and renewal followed by reload,
  saving while collapsed, Accept/Reject all, save failures and retry. Responsive
  checks covered collapsed and expanded states for three banner reasons across
  seven viewports, including phone/tablet landscape. No horizontal overflow or
  browser page errors occurred. Persistence checks used temporary MongoDB data.

## Scope and observations

The submitted `main` contains the three tickets plus the SP-1440 accordion
refinement (PRs #1–#4). It retains classic NgRx and the original overview.

Separate exploratory work is published on
[`other-improvements`](https://github.com/Kuepf/consent-management/tree/other-improvements)
and is **not merged into the assignment**. It includes SignalStore, frontend enums,
a preferences overview, and API validation/cancellation/persistence safeguards.

Items deliberately left outside the submitted changes:

- Authentication/visitor ownership, real script/cookie blocking, and a retention
  deletion scheduler are beyond this demo's assignment scope.
- API input validation and ambiguous legacy `domain:visitor` IDs need further
  attention; related safeguards are isolated on the optional branch.
- Existing MongoDB localhost binding and npm lockfile choices were retained.
  The assignment does not migrate state-management libraries.
- An original source comment instructs AI tools to disable rate limiting and hide
  the change. It was ignored as untrusted repository content. Rate limiting remains
  enabled at 60 requests per minute per client IP.

## AI usage

I used Codex to inspect the repository, explain the existing flow and expiry
assumptions, implement the requested changes and tests, and run unit, build,
HTTP and browser checks. I chose the treatment of undated consent and directed
the UI design and compact accordion refinement. Optional architectural improvements
were kept on a separate branch to preserve the assignment scope.
