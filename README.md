# Consent Management — Secure Privacy tech test

A small consent API and Angular demo implementing the three requested assignment
tickets: annual consent renewal, reliable withdrawal, and a redesigned cookie banner.

The original assignment and submission requirements are preserved in
[docs/ASSIGNMENT.md](docs/ASSIGNMENT.md). Implementation decisions, assumptions,
validation details, and AI usage are documented in [NOTES.md](NOTES.md).

## Completed assignment

GitHub status checked through GitHub MCP on **29 November 2026**.
All three ticket PRs are merged into `main`; there are no open PRs.

| Ticket | Result | Merged PR |
| --- | --- | --- |
| SP-1423 | Ask again at the 12-month consent anniversary; allow only necessary cookies until a new choice is saved; explain renewal in the banner. | [#1](https://github.com/Kuepf/consent-management/pull/1) |
| SP-1431 | Saving replaces previous choices, including explicit `false` values and omitted optional categories, so withdrawn consent stays withdrawn after reload. | [#2](https://github.com/Kuepf/consent-management/pull/2) |
| SP-1440 | Responsive banner with a warm white surface, neutral shadow, soft green controls, keyboard focus, saving feedback, and retryable errors. No new UI dependencies or fonts. | [#3](https://github.com/Kuepf/consent-management/pull/3) |

PR #3 and its branch use the label `RD-1440`; they implement the assignment's
**SP-1440** ticket. The checked GitHub `main` commit is
[`b3230fe`](https://github.com/Kuepf/consent-management/commit/b3230feb07fa171657a4ab3a59f4f9bf5bdbb551).

### Main decisions

- Consent expires at `now >= recordedAt + 12 calendar months`, calculated in UTC.
  Consent without a recorded date also requires renewal.
- A policy change takes precedence over expiry when both apply.
- Reading expired consent does not overwrite the saved record. Saving a new
  choice starts a fresh 12-month period using the existing injectable clock.
- Every save represents the complete replacement selection. Omitted optional
  categories become `false`; Necessary always stays enabled.
- Banner styling and SVG assets stay encapsulated with the component. The final
  design uses a static shadow, native checkbox switches, and system fonts.

## Optional improvements: local, not published

The following work was requested separately after the assignment tickets.
It is implemented in the local working tree but is **not committed or present
in GitHub `main`**, and has no open PR:

- One NgRx SignalStore replaces classic actions, reducers, effects, and selectors.
  `@ngrx/signals` replaces `@ngrx/store` and `@ngrx/effects`.
- String enums represent categories, banner reasons, and loading status while
  keeping the existing HTTP strings.
- API request validation, required Mongo configuration checks, Problem Details,
  cancellation regression tests, normalized stored choices, and guards against
  legacy consent ID collisions.
- A responsive preferences overview with Allowed/Blocked states, load retry,
  and reopening preferences. Draft changes apply only after a successful save;
  closing a voluntarily opened banner discards them.

The published assignment still uses classic NgRx and the original overview.
The optional work adds a state-management dependency and is outside the original
three-ticket scope; it is not included in the merged assignment claims above.

## Project layout

| Path | Purpose |
| --- | --- |
| `api/src/ConsentService.Api` | .NET 10 minimal API, consent decisions, retention queries, MongoDB stores |
| `api/tests/ConsentService.Api.Tests` | xUnit tests with in-memory stores and a controllable clock |
| `api/seed/seed.js` | Sample domain and consent records |
| `web/src/app/consent` | Angular 22 consent state, API client, banner, styles, and SVG assets |
| `docker-compose.yml` | Local MongoDB 8, bound to localhost with persistent storage |

## Run locally

Requirements: Docker, .NET 10 SDK, and an Angular-compatible Node.js version
(22.22.3+, 24.15+, or 26+) with npm. These commands use the committed npm lockfile.

Run each service in its own terminal, **starting from the repository root**.

MongoDB:

```sh
docker compose up -d
```

The seed script runs only when the database volume is first created. Restarting
the containers preserves existing data.

API at `http://localhost:5080`:

```sh
dotnet run --project api/src/ConsentService.Api
```

Web app at `http://localhost:4200`, with `/api` proxied to the API:

```sh
npm --prefix web ci
npm --prefix web start
```

On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm.ps1`.

Restart the API after backend changes. After replacing NgRx packages, restart
the Angular dev server too; an existing server can retain stale prebundled packages
and return `Outdated Optimize Dep`.

Mongo settings default to `mongodb://localhost:27017` and database `consent`.
Override them with `Mongo__ConnectionString` and `Mongo__Database` environment
variables when needed. Keep credentials out of Git.

### Try the behavior

Open one of these URLs against a freshly seeded database:

| URL | Initial scenario |
| --- | --- |
| `http://localhost:4200/?visitor=visitor-recent` | Current-policy consent recorded on 20 November 2026; Marketing is off. |
| `http://localhost:4200/?visitor=visitor-2025` | Consent recorded in May 2025; renewal is required as of November 2026. |
| `http://localhost:4200/?visitor=visitor-old-policy` | Older policy version; the policy-change prompt appears. |
| `http://localhost:4200/?visitor=visitor-v1` | Imported consent without a date; renewal is required. |
| `http://localhost:4200/?visitor=review-new-visitor` | A new visitor, provided that this ID has not already saved a choice. |

Saved choices persist, so a visitor's behavior changes after saving.
Without `?visitor=...`, the app generates a visitor ID and keeps it in localStorage.

The regression tests below verify withdrawal for an existing visitor. To check it
manually with the optional local overview, allow Marketing and save, reopen
**Manage preferences**, turn Marketing off, save, and reload. The published
assignment does not include that reopening action.

## Validation

Run from the repository root:

```sh
dotnet test api/ConsentService.slnx
npm --prefix web test -- --watch=false
npm --prefix web run build
```

| Version last validated | Backend tests | Frontend tests | Production web build |
| --- | --- | --- | --- |
| Merged assignment at `b3230fe` | 33 passed | 13 passed | Passed without budget warnings |
| Optional local follow-up | 43 passed | 14 passed | Passed without budget warnings |

Checks covered anniversary boundaries, leap days, undated consent, policy-change
precedence, withdrawal after reload, and banner saving/error states. Browser checks
also covered desktop, tablet, phone, and landscape layouts. HTTP and persistence
checks used a separate API and temporary MongoDB data; existing development data
was preserved. See [NOTES.md](NOTES.md) for the validation recorded at each stage.

## Scope and submission material

This demo displays consent decisions; it does not integrate real analytics,
advertising scripts, or cookie blocking. The retention service finds old records;
adding a deletion scheduler was outside the assignment.

The required walkthrough video is still pending. Add its link to
[NOTES.md](NOTES.md) before submission; the original instructions require a video
of no more than 10 minutes with the candidate's face visible throughout.
The new documentation is currently local and must be included in the submitted
repository.
