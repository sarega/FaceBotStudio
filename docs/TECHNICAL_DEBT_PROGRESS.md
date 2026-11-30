# Technical Debt Reduction Program progress

Branch `perf/phase01-polling`. Baseline and verified remote main on 2026-11-30 (Bangkok) were `5da192d`. The existing polling work was resumed in place. Checkpoints are local. Publishing and production changes require separate authorization.

| Phase | Status | Evidence or next action |
| --- | --- | --- |
| 01 | Local acceptance checks passed | Polling policy, request ordering, Chrome regression, TypeScript, build. See checkpoint below. |
| 03 | Local acceptance checks passed | npm gates, test-only CI, verified disposable PostgreSQL 16 run and coverage baseline. |
| 02 | Local acceptance checks passed | Shared OpenRouter gateway, model ownership, organization-scoped ledger and separate account/key limits. |
| 04 | Local acceptance checks passed | Nine focused route modules, unchanged ordered route manifest, real PDF smoke. |
| 05 | Local acceptance checks passed | Workspace and notification hooks, settings and session ownership, Chromium idle trace. |
| 06 | Local acceptance checks passed | Entry gzip down 44%, verified lazy routes, clean install, QR/PDF smoke and audit. |
| 07 | Local acceptance checks passed | Shared parity suite, fresh and historical migrations, 901 → 1 model assignment query. |

## Phase 01 checkpoint — 2026-11-30

### Request inventory and implementation

| Path | Activation and freshness | Lifecycle |
| --- | --- | --- |
| Workspace initialization | Signed-in event staff. Scope rules still apply to settings, channels, roster, logs, documents, models and email status. Initial roster, logs and documents feed global search and the test console. | Separate from recurring refresh. Event/identity/role/preview-specific gates and response checks. |
| Roster, registration chats, check-in links, logs | Visible Registrations refreshes roster and chat batches. Visible Check-in refreshes permitted roster and links. Event overview refreshes roster counts. Logs refreshes message history. Scheduler starts a 15s delay after completion. Reports loads its own scoped data. | In-flight deduplication, stale scope and query checks, explicit roster reads take priority. Roster refresh updates the previously loaded window and preserves visible depth. |
| Context | Documents load on entry subject to a 60s success window. Models load during initialization for staff who can run tests. Legacy usage loads on explicit click and honors the existing server authorization. | Failed document fetches can retry. No automatic usage request. |
| Public event chat | An open, visible chat catches up immediately and polls after 8s with its incremental cursor. Public chat sends and registration remain explicit operations. | Abort history on close, route change or unmount. Server audit attention is independent. |
| Staff inbox | Visible Inbox for staff with log access. Refresh after 10s with current sender plus immediate reads on selection. | Scope/sender checks, in-flight deduplication by resource and latest-read guards. Apply reply and status updates without letting pre-mutation reads overwrite them. |
| In-app activity and badges | Eligible staff retain the independent 30s activity and notification-state feed. Pause while hidden. Mutations can refresh the feed. | Abort on invalidation. Activity pagination and notification read state remain independent of workspace polling. |
| Desktop alerts | Existing opt-in and browser permission required. Audit polling continues after 12s even in a hidden tab. | Existing audit cursor, identity-specific persistence and notification tags deduplicate delivery. |
| Paid review | Scoped review staff receive a 15s summary refresh even with the review queue collapsed. Refresh on booking update, focus and visibility resume. | Single completion-driven summary schedule, abort upon unmount or event change. Activity feed includes additional fields and keeps its own cadence. |
| Customer flows and workers | Customer reads and mutations use their existing lifecycles. Countdown and scan timers are local UI. Paid hold expiry (30s), proof retention (hourly), scheduled agent checks (15m), notification worker and provider processing run on the server. | No server scheduling, financial, permission or schema changes in this checkpoint. |

### Measurement and checks

Deterministic 60-second mock counters in `src/lib/workspacePolling.test.ts`. Legacy counts use the intervals at `5da192d`. Counts exclude initial requests, mutations, app-wide activity and opted-in desktop alerts. The roster scenario assumes one loaded page. More loaded pages require separate paginated requests.

| Scenario | Legacy calls | Current calls |
| --- | ---: | ---: |
| Visible idle Settings | 36 | 0 |
| Visible Registrations | 36 | 8 |
| Visible Inbox with one selected sender | 48 | 12 |
| Hidden default workspace | 36 | 0 |
| Closed public chat | 7 | 0 |
| Open visible public chat | 7 | 7 |
| Open hidden public chat | 7 | 0 |

- `node --import tsx --test src/lib/workspacePolling.test.ts` passed 7 tests. Includes slow promises, resume, cleanup, retry, timestamp expiry and independent gates for switched scopes.
- Full offline suite through `node --import tsx --test` over sorted backend and src test files passed 164 with three optional PostgreSQL tests skipped. Used installed Chrome through `PUPPETEER_EXECUTABLE_PATH`. The browser organizer test now opens its setup view explicitly. HTTP expectations match previously published catalog visibility, export names and attendee-owned contact fields.
- `npm run lint` (TypeScript) and `npm run build` passed. Vite's largest entry chunk measured 856.73 kB minified, 220.20 kB gzip. The existing chunk-size warning remains.
- Mock counts measure scheduling. Production traffic and Railway load remain unmeasured. Chrome covered the existing browser regression suite. The polling scenarios and scope-switch timing were verified with deterministic tests and source review. Physical desktop notification delivery remains unverified.
- Roll back by reverting the local Phase 01 polling checkpoint. The next phase uses the existing isolated SQLite and browser fixtures and adds explicit PostgreSQL fixture provisioning for CI.

## Phase 03 checkpoint — 2026-11-30

Base `dedf53d`. Added `scripts/test.mjs`, ESLint configuration and a read-only GitHub Actions quality workflow. Updated the organizer integration fixture to use a temporary app root, a loopback port, a disposable SQLite database and uploads directory, and only explicit child environment values. Browser page requests are limited to the fixture. The HTTP payment fixture mocks email and slip vision and rejects unexpected non-fixture fetches.

### Running the gates

Use Node 24 and `npm ci`. The install downloads the Chrome version configured by Puppeteer. To use an installed browser, set `PUPPETEER_EXECUTABLE_PATH` to its executable. The two browser test files are part of the integration gate. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` before a checkpoint.

| Command | Contents |
| --- | --- |
| `npm test` | All discovered TypeScript regression files under `backend` and `src`. PostgreSQL checks skip explicitly. The current suite has four optional PostgreSQL cases. |
| `npm run test:unit` | Pure logic and mock-based tests outside the database and browser suites. |
| `npm run test:integration` | SQLite, HTTP and Chrome suites with optional PostgreSQL checks reported as skips. |
| `npm run test:coverage` | Default suite with Node's line, branch and function coverage for loaded modules. |
| `npm run test:postgres` | PostgreSQL migrations, paid concurrency and staff credentials on disposable databases. |

For PostgreSQL, provision four empty local databases named `paid_registration_test`, `paid_registration_fresh_test`, `staff_email_test` and `adapter_parity_test`. Provide their loopback URLs as `PAID_TEST_POSTGRES_URL`, `PAID_TEST_POSTGRES_FRESH_URL`, `STAFF_TEST_POSTGRES_URL` and `ADAPTER_PARITY_POSTGRES_URL`, respectively. Use new disposable databases for each run. The runner rejects missing or non-loopback URLs, wrong names and query overrides. The CI PostgreSQL service creates these databases for each job. The default gate omits those URLs and does not inherit application or provider credentials.

ESLint checks Hook order, unreachable statements and duplicate switch labels across TypeScript. Typed floating-promise checks start with the polling scheduler and fetch-timeout implementation. Expand typed rules as individual modules move out of the monolith. Workflow runner configuration follows [GitHub's PostgreSQL service documentation](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers). Typed linting follows [typescript-eslint's configuration documentation](https://typescript-eslint.io/getting-started/typed-linting/).

### Critical-domain regression inventory

| Domain | Existing evidence and next coverage target |
| --- | --- |
| Payments and bookings | HTTP and adapter suites cover duplicate proofs/bookings, approval, corrections, group holds, capacity, credits/refunds, surplus, and admission. PostgreSQL checks historical and empty schema migration and concurrent holds. Phase 07 adds parity for more payment and logistics write paths. |
| Actual attendee exports, rooms and carpools | HTTP/CSV and plan tests cover identity, report filters, privacy, exclusions, and room/car constraints. Phase 06 should run the optional real PDF and QR paths. |
| Scope, customer access, staff sessions | HTTP, event assignments, organizer browser, customer auth and staff email tests exercise denied cross-event/cross-organizer requests and session purpose, expiry and one-time use. Phase 02 adds AI delegation and revocation. |
| Notifications, calendar and localization | Outbox, notification state, schedule, recurring calendar and translation tests cover deduplication and stale drafts. Physical desktop delivery is still separate acceptance. |
| AI usage and Agent approvals | Agent grounding/inspection, outreach confirmation and autonomous schedules have focused tests. Shared usage accounting, retries, missing costs and scoped access remain Phase 02 targets. |

### Results and rollback

- Unit gate passed 115 tests. Default coverage gate passed 164 of 167 with three PostgreSQL skips. Loaded-module baseline measured 52.25% lines, 68.38% branches and 49.43% functions. This does not include browser-side V8 coverage. There is no global threshold.
- A disposable PostgreSQL 16 cluster run passed 5 tests including the three PostgreSQL-only cases and stopped cleanly. No persisted application database or provider was used.
- ESLint, TypeScript, clean install and build passed locally. The existing Vite large-chunk warning persists. The workflow is committed locally, so hosted CI has not run.
- Revert the Phase 03 checkpoint to remove the test runner, lint and CI configuration. Continue with Phase 02 provider and model inventory.

## Phase 02 checkpoint — 2026-11-30

Base `1c407e9`. Consolidated provider routing in `backend/ai`, retained server-side configuration, and used the existing usage table and metadata in both adapters. There is no schema migration in this checkpoint.

| Call path | Model precedence and handling |
| --- | --- |
| Event chatbot, staff Test Console, context optimizer, outreach and seat map | Event override → global chatbot → configured OpenRouter default. The console accepts draft prompts while using the assigned model. |
| Admin Agent planner | Agent override → event chatbot resolution. Agent and chatbot calls retain tool messages and correlated request metadata. |
| Slip Scanner | AI Management override → server slip environment value → server default. Keeps no-data-collection and zero-data-retention routing requirements and 15s timeout. |
| Event Translation | AI Management override → server translation environment value → server default. Keeps segmented content and response validation. |
| Knowledge embedding worker and retrieval | Existing server embedding model and fallback chain. AI Management displays the model. Changing it operationally requires re-embedding the affected documents. |

Eight billable request call sites moved from inline OpenRouter URLs to a single JSON gateway. The pre-existing chat retry and seat-map response repair remain. Every successful response and rejected response with billable usage evidence gets one ledger row. Cost is explicitly unknown when missing or invalid. Historical positive amounts are retained, and historical zeros without evidence are displayed as unknown. Rejected responses without usage and failures before receiving a response do not create speculative charges. A usage write failure logs the source, model and attempt and does not repeat the provider call. The migrated paths are non-streaming. A future streaming caller needs final usage accounting before integration. [OpenRouter API reference](https://openrouter.ai/docs/api_reference/overview)

AI Management is the model write surface. The old settings route still saves compatible prompt and event edits while dropping obsolete model fields from payloads. Model-only writes use AI Management. Catalog-known modality mismatches are rejected, and valid custom routing IDs remain supported. Saves refresh only model fields in shared UI state. Organization totals live in AI Management, and authorized users can still explicitly refresh the event view in Context.

Owners in the platform organization retain access and may grant or revoke unrestricted admins. Scoped staff, ungranted admins and foreign events are denied. Organization totals, recent rows and per-event usage include only matching event-attributed records. Historical unattributed rows remain stored. Account-wide balance and current API-key usage and limit have independent 30s success caches and independent failure states. [OpenRouter account credits](https://openrouter.ai/docs/api/api-reference/credits/get-remaining-credits) [OpenRouter current-key limits](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-api-key)

### Evidence and remaining checks

- Focused offline gateway tests cover usage normalization, confirmed-billable retries, unknown costs, an explicit reported zero, failed writes, separate account/key responses, and the model precedence/capability policy. HTTP fixtures cover grant, denial, delegated writes, revocation, foreign-event exclusion, preserving assigned models across a stale settings save and Bangkok day/month boundaries.
- The SQLite comparison used an in-memory 20,000-row ledger split evenly across two organizations, existing event/date index and 51 warm repetitions. The legacy unscoped aggregate scanned 20,000 rows at 0.663 ms median. The scoped aggregate includes unknown costs, indexes by event, and returned 10,000 rows at 2.082 ms median. The additional filtering and normalization had a small cost on this fixture. No indexes were added.
- Lint, typecheck and build passed. The offline suite passed 170 tests with three optional PostgreSQL skips. A fresh disposable PostgreSQL 16 run passed 5 tests including ledger and Bangkok time grouping.
- Real account credentials, provider response variance and production usage traffic remain unverified. No paid provider requests were made.
- Revert the Phase 02 checkpoint to restore prior application behavior. Retain the ledger rows already written because they represent historical usage. Phase 04 begins with the route and dependency manifest and extracts AI Management without altering its middleware order.

## Phase 04 checkpoint — 2026-11-30

Base `4a8d524`. [Route inventory](TECHNICAL_DEBT_ROUTES.md) records 268 registrations and the dependency map. The ordered TypeScript manifest compares the registered methods, paths and route-local middleware from the original composition root with the extracted modules. No differences. The test runs in the standard regression gate.

Moved 30 route registrations into nine focused modules. `server.ts` fell from 24,724 to 24,099 lines (625 fewer). The module for roster reads delegates pagination and count assembly to an Express-independent service. Shared request types live in `backend/http/requestTypes.ts`. Modules take explicit storage, authentication, audit and runtime dependencies. They register routes at the original position. Global middleware, workers, and financial write transactions stay at the existing composition sites.

HTTP fixtures verify scoped roster pagination, translation and stale-write rejection, staff permissions, organization-scoped AI settings, notification state, and payment lifecycle across the moved routes. Real Chromium smoke tests also covered transfer and logistics PDFs with synthetic payment data. The final offline gate passed 171 tests with three optional PostgreSQL skips. Lint, typecheck and build passed. Existing localhost Vite HMR port warnings do not affect fixture HTTP or browser results.

The remainder of the composition root still owns large payment mutation and provider webhook implementations. They remain candidates for subsequent bounded extractions. Revert the Phase 04 checkpoint to roll back the route move. Next is Phase 05 frontend ownership and lifecycle.

## Phase 05 checkpoint — 2026-11-30

Base `8902fc0`. Frontend responsibility inventory and changes:

| Area | Current owner |
| --- | --- |
| Staff session, role preview, route bootstrap, customer entry points | `App.tsx` still coordinates route/auth gates and user/event selection. Existing per-event gate changes when the identity, role or event changes. |
| Workspace polling and initial loads | `useWorkspaceDataLifecycle` owns the recurring effects for event, roster, logs, inbox and Context documents. Manual actions and mutation reads still use the existing App callbacks. |
| Desktop notifications | `useDesktopNotifications` owns browser permission, background audit reads, opt-in storage and delivery. Aborts when the previous request loses its scope. Preference changes write only to the current user's key. |
| Navigation state | `workspace/session.ts` owns tab types, role defaults and session persistence. The sidebar and event screen use the same tab/view types. |
| Settings defaults and compatibility | `workspace/settings.ts` owns initialized, event-scoped and loaded settings shapes. Organizer overlays continue through the same normalization. AI Management remains the model write surface. |
| Event drafts, registration search and selection, customer checkout, floating Agent, scanner and overlays | Existing workflow owners retain these state and mutation contracts. No new app-wide context. |

`App.tsx` shrank from 12,109 to 10,749 lines and top-level `useEffect` calls fell from 64 to 56. This measures ownership moved from the shell. Browser render timing was not profiled. A browser regression opens the lazy Settings screen through Workspace Setup and tracks workspace request paths for 16 seconds after idle. Existing organizer edit, save, reload and creation are exercised before that check. Focused tests cover compatibility with old settings and resetting event fields while preserving global values. Scheduler tests retain hide/resume, slow-request and isolation coverage.

The local Chrome run observed zero workspace API calls during the idle Settings window. The final offline suite passed 173 tests with three optional PostgreSQL skips. Lint, typecheck and build passed.

Revert the Phase 05 checkpoint to restore prior frontend ownership. Phase 06 begins with manifest transfer and package usage measurements.

## Phase 06 checkpoint — 2026-11-30

Base `eff73d2`. Added lazy boundaries for public event and catalog, customer account and checkout, standalone check-in, paid operations, and optional editors. The common customer API and preview context now load separately from the account screen. ZXing's browser entry and decoder share an on-demand scanner chunk. The bottom-level routes share an App loading boundary. Staff workflow boundaries retain their existing localized loader.

Build each revision with `npm ci` and `npm run build -- --manifest`. From this checkpoint, run `node scripts/bundleMetrics.mjs /path/to/dist` against each build. The script follows the entry chunk's static import graph and reports unique minified JS bytes and per-file gzip bytes. Target rows add a specified lazy screen's static graph. CSS, fonts, route data and sibling lazy panels are separate transfers.

| JavaScript graph | Raw before → after | Gzip before → after |
| --- | ---: | ---: |
| Entry and static dependencies | 1,677,668 → 891,396 B | 454,543 → 254,768 B |
| Entry plus Event Workspace screen | 1,784,171 → 998,176 B | 478,142 → 278,583 B |
| Entry plus QR scanner | 1,704,496 → 1,306,650 B | 461,489 → 363,279 B |

The entry gzip transfer fell about 44%. The largest chunk fell below Vite's existing 500 kB threshold. The scanner remains deferred and contributes about 108.5 kB gzip when activated. Direct Ticketing and reports retain their route boundaries.

- Removed unused `@google/genai` after source and resolution review. Kept the direct `@zxing/library` version to satisfy the browser peer and encode/decode contract test. Kept Vite in runtime dependencies for the development server import and removed its duplicate declaration. Lockfile package entries changed from 791 to 718.
- Preserved Public Uploads, the widget, policy URLs, images and font families/subsets. Thai PDF fonts and browser fonts use their existing sources. Source maps remain disabled by default.
- Puppeteer uses one absolute project cache path and installs standard Chrome. Repository browser launches use standard headless Chrome, so the separate headless shell download was omitted. The old configuration duplicated roughly 531 MB of browser downloads under `node_modules/puppeteer` on this Mac. A fresh install now places no cache under the dependency. Physical camera access and Railway image size remain unmeasured.
- Compatible audit updates include Express's proxy-address parser, body parser, Vite and sanitizer. The npm advisory report moved from 25 production dependency findings including one critical to 12 findings with zero critical. The remaining ten high findings are in the Puppeteer dependency chain and npm proposes a major Puppeteer upgrade. The remaining moderate findings come through Express and its qs range. No forced upgrade was applied.
- Clean install, lint, typecheck and build passed. The offline suite passed 174 tests with three PostgreSQL skips, including Chromium navigation to lazy staff, public and customer routes and a QR encode/decode round trip. The optional isolated transfer and logistics PDF smoke passed.
- Revert the Phase 06 checkpoint to roll back the lazy boundaries, dependency graph and browser installer configuration. If a fresh install is needed after the revert, use the old lockfile. Continue with Phase 07 adapter parity and query measurements.


## Phase 07 checkpoint — 2026-11-30

Base `2c96751`. Both adapters expose the same 240 async method names, including the new scoped model-assignment list. Runtime selection still uses PostgreSQL when configured and SQLite locally. Shared payment business rules in `paidRegistration.ts`, interfaces in `types.ts` and reporting mappers in `readModels.ts` sit above the dialect-specific connections and transaction managers.

| Area | Dialect difference or checked contract |
| --- | --- |
| Settings and scope | Event-setting rows override globals in the same way. Compare-and-set rejects stale edits. Model assignments query only events owned by the requested organization and honor a stored blank and legacy fallback. |
| Booking, coupons, payment and approval | The paid command layer is shared. SQLite wraps command execution in its write transaction. PostgreSQL locks the event row and serializes verified payment identity with transaction advisory locks where required. Existing PostgreSQL races verify one hold winner, paid proof review replay, duplicate cross-event settlement denial and one check-in side effect. |
| Financial fields and dates | Amounts remain integer satang. PostgreSQL may return big integer aggregates as strings and SQLite returns numbers. The parity fixture compares domain amounts exactly after normalization and covered proof bytes, date correction, room repricing, surplus settlement and full refund replay. Bangkok usage aggregation boundary is covered in Phase 02. |
| Logistics, notifications and permissions | Shared fixture covers single-room validation, persisted room/carpool drafts, per-user notification state, scoped staff assignment, cross-organization denial and isolated AI usage. |
| Migration and recovery | PostgreSQL serializes ordered migrations with an advisory lock and applies each transactionally. Fresh-schema and historical paid-upgrade fixtures passed. SQLite initializes and extends its schema using its existing bootstrap and compatibility columns. This checkpoint has no new migration, schema rewrite or persistent backfill. |

### Query evidence

AI Management previously hydrated each event's settings and registration counts, then looked up its model. The response only uses the event ID, name and assigned model. A single scoped query now selects those fields. The shared SQL uses existing organizer and event-settings keys and falls back to the legacy global row only when the event setting is absent.

Run `node --import tsx scripts/profileEventModelAssignments.ts` for SQLite. To include PostgreSQL, set `ADAPTER_PARITY_POSTGRES_URL` to the disposable loopback fixture. The script uses temporary synthetic tables, checks response equality, measures seven warmed repetitions and prints both plans. The comparison uses 400 events, 8,000 registrations and 200 events in the measured organization. Half the matching events lack an override.

| Engine | Legacy statements → batch | Median legacy → batch |
| --- | ---: | ---: |
| SQLite | 901 → 1 | 8.669 → 0.186 ms |
| PostgreSQL 16 | 901 → 1 | 81.518 → 0.612 ms |

The benchmark runs the legacy statement sequence serially. Production pool scheduling and load can change wall-clock times. PostgreSQL used a hash join and selected a scan of the small event fixture, with a 0.312 ms server execution time. SQLite used the existing composite event-settings key and legacy settings key. This evidence did not justify an additional index.

### Gates and rollback

- Lint, typecheck, manifest build and route verification passed. The final offline gate passed 175 tests with four PostgreSQL skips.
- The shared parity fixture passed on both engines. The PostgreSQL gate ran seven tests with no skips on four fresh disposable PostgreSQL 16 databases. The cluster stopped cleanly.
- Roll back the Phase 07 code by reverting its checkpoint. There is no new migration or persistent data conversion to roll back. Production telemetry, hosted CI execution, physical desktop delivery and camera hardware remain separate operational checks.


## Program handoff

The local execution sequence is complete. The branch contains distinct Phase 01 `dedf53d`, Phase 03 `1c407e9`, Phase 02 `4a8d524`, Phase 04 `8902fc0`, Phase 05 `eff73d2`, Phase 06 `2c96751` and Phase 07 checkpoints. The Phase 07 checkpoint is the commit that adds this entry. The last read of `origin/main` returned `5da192d`. Publishing and production verification remain separate decisions.

Remaining debt includes Puppeteer-chain advisories needing a major upgrade review, the Express/qs advisories, and further bounded decomposition of the remaining backend financial write paths and frontend shell. This program left migrations and production data intact. When resuming, start with the remaining evidence gaps rather than repeating the completed checkpoints.

## Follow-up after Phase 07

- Dependency audit went from 12 findings to zero in both the complete and production-only dependency trees. Updated Express to 4.22.3 and Puppeteer to 25.19.0. The Puppeteer upgrade requires Node.js 22.12 or newer. Clean installation on Node 24.22.1 downloaded Chrome and Chrome Headless Shell. The app uses Chrome for PDFs and skips the Firefox download.
- Extracted paid-booking and slip-review mutations, the direct-payment webhook, and Chromium startup into backend modules. Extracted the staff request options builder from the frontend shell. The ordered route manifest and staff-role tests cover the existing route and request contracts. The webhook tests use signed request bodies and verify that missing, malformed, and mismatched amounts cannot auto-issue a ticket.
- Lint, typecheck, build and coverage passed on macOS with Node 24. The coverage suite passed 178 tests with four fixture-dependent skips. The separate PostgreSQL 16 gate passed all seven tests on four disposable databases and shut the cluster down. The optional paid-registration PDF and logistics HTTP test passed. An isolated production-mode web server with SQLite served health, both SPA entry points, and the built JavaScript asset.
- GitHub Actions is enabled and there is no PR for this branch. Hosted Ubuntu CI on this branch, real staging flows against PostgreSQL and Redis, a live OpenRouter check, and production workload telemetry still require their respective environments. GitHub lists production deployment environments only.
- Further backend and frontend decomposition remains possible in independent slices. No migration or production data conversion is required for this checkpoint. Revert the follow-up commit to roll back the local code, lockfile and runtime requirement together.

### Railway production verification (2026-11-30)

The active FaceBotStudio deployment reports Node.js 22.23.5, above the 22.12 minimum. Production has one FaceBotStudio app service with the custom start command `npm run start` (the repository script uses `APP_RUNTIME=all`), alongside PostgreSQL and Redis. There is no separate worker service in this environment.

The app service automatically deploys changes to `sarega/FaceBotStudio` on `main`. **Wait for CI is off**. A push to the working branch does not match that trigger. Merging into `main` can trigger a production deployment without Railway waiting for CI. This check was read-only and did not test a new deployment.
