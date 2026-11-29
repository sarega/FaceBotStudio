# Technical Debt Reduction Program progress

Branch `perf/phase01-polling`. Baseline and verified remote main on 2026-11-30 (Bangkok) were `5da192d`. The existing polling work was resumed in place. Checkpoints are local. Publishing and production changes require separate authorization.

| Phase | Status | Evidence or next action |
| --- | --- | --- |
| 01 | Local acceptance checks passed | Polling policy, request ordering, Chrome regression, TypeScript, build. See checkpoint below. |
| 03 | Pending | Establish offline npm gates, clean CI, disposable PostgreSQL jobs and coverage. |
| 02 | Pending | Review model precedence, delegated access, shared provider calls and historical usage. |
| 04 | Pending | Map route dependencies and extract cohesive backend domains. |
| 05 | Pending | Measure App state and effects, then extract ownership by workflow. |
| 06 | Pending | Compare manifest and initial transfer, then verify dependency and asset usage. |
| 07 | Pending | Set up adapter parity and migration fixtures, then measure queries. |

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
