# Jad108 — Technical Debt Reduction Program

**Baseline:** v0.11.44, production commit 5da192d, audit 2026-11-30 (Asia/Bangkok).
**Repository:** sarega/FaceBotStudio. **Executor:** Codex.
**Purpose:** Reduce operating cost, accidental complexity, duplicated implementations, stale code and regression risk without rewriting the product or disrupting live events.

## 1. Execution contract — read before coding

- Inspect current branch, git status, log, diff and remote main before changes. The baseline is historical; verify current reality. Preserve other agents' work. Never reset, discard, stash or overwrite unrelated changes without authorization. If needed, use a separate worktree. Keep a checkpoint commit per completed phase.
- Continue each phase as a bounded execution loop: inspect → reproduce/measure → implement smallest coherent change → run focused tests → fix failures → rerun → run full regression/typecheck/build → review diff → document evidence → commit locally. Do not stop merely because inspection or a plan is complete. If blocked by unavailable credentials/infrastructure, complete independent work and record exact blocker.
- Work in order 01 → 03 (test foundation) → 02 → 04 → 05 → 06 → 07; urgent security or financial correctness issues override the sequence. Phase numbering is stable for tracking. Do not start a risky large refactor while current phase is failing. Split phases into small reviewable commits, each with acceptance criteria and rollback path.
- Read existing domain docs and tests before changing behavior. Preserve paid/free registration, historical financial records, booking/attendee identity, consent, approval and audit rules, organizer/event scope, customer access, Telegram/desktop notifications, room/carpool drafts, translations, recurring schedules and public event catalog. No schema destruction or production test writes.
- Tests must be offline or use isolated disposable fixtures. Never use production database for integration tests. Do not print API keys, slips, tokens or personal data. No unapproved paid LLM calls. Never automatically deploy, push, force-push, alter Railway variables or migrate live DB. Release/version/changelog only after successful gates and user approval for publishing. Coordinate version numbers with main.
- Quantify before/after using repeatable evidence; distinguish measured, inferred, not tested. A green TypeScript check is not proof of runtime correctness. If unable to verify browser, PostgreSQL, Railway telemetry or provider behavior, mark those checks pending instead of declaring them passed.
- Maintain a progress log (section 10 or separate docs/TECHNICAL_DEBT_PROGRESS.md) across sessions. Each phase ends with findings, files changed, commands/results, metrics, remaining risks and next action. Continue independent subtasks until acceptance criteria are satisfied; do not promise asynchronous completion.

## 2. Verified baseline and risk register

Source inspection of v0.11.43/44 showed 227 tracked TS/TSX files and 61 tracked test files at the inspected point. Production v0.11.43 had server.ts 24,648 lines and src/App.tsx 12,007 lines; the v0.11.44 development snapshot showed 24,841 and 12,044 lines respectively, about 266 Express route declarations and 62 useEffect calls. SQLite adapter 5,507 lines; PostgreSQL adapter 4,979. Main JS chunk ~853 KB uncompressed, build warned >500 KB. Re-measure current commit rather than assuming counts remain unchanged.

| ID | Priority | Evidence / risk | Phase |
|---|---|---|---|
| TD-001 | High | App.tsx globally polled up to six APIs every 10s, independent of active tab; concurrent intervals can overlap. 2,160 requests/hour theoretical per full-access admin (not measured traffic). | 01 |
| TD-002 | High | Multiple polling loops: audit notifications 12s, public chat 8s, inbox 10s, paid review 15s. Different purposes require different visibility policies. | 01 |
| TD-003 | High | LLM usage fetched by legacy workspace timer; ContextScreen still exposes legacy usage, while new AI Management owns global usage; unauthorized admins may repeatedly get 403. | 01/02 |
| TD-004 | High | Model assignments and save paths spread between App.tsx, SettingsScreen, AgentSetupScreen, server.ts and DB settings. | 02 |
| TD-005 | Medium | normalizeOpenRouterUsage treats missing cost as zero; usage writers sometimes swallow errors. Model/provider coverage not complete. | 02 |
| TD-006 | High | No single npm test entry point at baseline; lint = tsc only; PostgreSQL integration requires disposable PAID_TEST_POSTGRES_URL. | 03 |
| TD-007 | High | server.ts is a monolith (~25k lines); route/service/auth/domain boundaries difficult to review. | 04 |
| TD-008 | High | App.tsx ~12k lines, many effects and coupled state. | 05 |
| TD-009 | Medium | vite duplicated in dependencies/devDependencies; @google/genai and @zxing/library had no direct TS imports in inspected tree. This is a candidate, not proof they are unused. | 06 |
| TD-010 | Medium | Large JS chunk and dependency footprint; inspect lazy routes, fonts and assets. | 06 |
| TD-011 | Medium/High | Separate SQLite/Postgres adapters duplicate business logic; possible drift in transaction semantics, settings and migrations. No proven divergence yet. | 07 |
| TD-012 | High audit target | Authorization, tenant boundaries, stale requests, payment integrity and secrets need systematic review. No confirmed exploit claimed. | All |

## 3. Phase 01 — Performance, polling and request lifecycle

**Status at handoff:** branch perf/phase01-polling, base 5da192d. Uncommitted changes in src/App.tsx and new src/lib/workspacePolling.ts. The implementation is partial, not release-ready. Inspect it before rewriting. Initial TypeScript log exists at /tmp/phase01-lint.log; obtain actual exit status by rerunning. No Phase 01 tests or build have been verified.

### Work items
1. Inventory every timer, effect, fetch, notification and mutation refresh; map each to screen, event, permission, frequency, visibility, data freshness and expected behavior. Include App.tsx, PaidReviewQueue.tsx, public chat, inbox, customer routes and server workers. Do not confuse payment countdown UI timers or expiry sweeps with redundant network polling.
2. Review the existing startWorkspacePolling and createRefreshGate implementation. Test completion-driven scheduling, teardown, visibility changes, focus/resume, rejection recovery, timer cleanup, and deduplication. Avoid overlapping cycles across effect restarts; key by auth identity, role/preview, event, resource and relevant query/filter. Do not let stale requests update a new event/user or let old cache timestamps suppress fresh loads. Abort where supported. Do not cache mutations or sensitive response bodies in persistent storage.
3. Keep event initialization and necessary settings/channels data correct. Fetch only resources required by current view: registration roster/chat batches, check-in, logs, event overview and reports as actually consumed by components. Verify all consumers, not merely activeTab names. Preserve initial loading, pagination, sort/filter, loaded rows, counts and selection. Separate explicit user refresh/mutation invalidation from automatic polling. Prevent automatic refresh from overwriting newer search/filter results or deleting unsaved edits.
4. Public chat: refresh when opened and visible, immediately catch up after reopening/foreground, preserve incremental cursor and bot replies; validate unread/attention indicators. Inbox: visible active screen only, avoid stale sender updates and overlap; preserve manual reply and selection behavior.
5. Desktop notifications are an explicit opt-in background feature; retain notifications across hidden tabs, deduplicate audit IDs and requests, preserve catch-up semantics. Review app notification badges independently. Paid slip summary must remain fresh while its section is collapsed; preserve 15s visible refresh and immediate refresh after mutations/focus, avoid duplicate calls and abort on unmount. Never disable server-side expiry, queues, payment processing or agent schedules for frontend optimization.
6. Remove unconditional recurring LLM usage calls; retain authorized explicit refresh and appropriate Context compatibility until Phase 02. No repeated 403 due to normal UI polling. Verify access checks, no cross-tenant exposure. Slow-changing documents/model catalog/settings should be on-demand or bounded TTL; never cache permissions/payment state beyond safe freshness. Verify failures do not become cached successes.
7. Measure request counts with a reproducible browser network trace or deterministic mock counters for 60s per scenario; compare same roles/event/view before/after: idle settings, registrations, inbox, public chat closed/open, hidden tab, rapid event switch, slow API. Initial target 70–90% fewer background requests in idle views, not a guarantee. Record actual numbers and notification exceptions.

### Acceptance
- Unit tests for scheduler, refresh gate, policy mapping, no overlap with slow promises, hidden→visible, cleanup, cache expiry and event/user isolation. Add browser/integration regression where feasible.
- No recurring general workspace requests on idle settings or hidden tab; no hidden public chat polling; essential opted-in desktop notification path preserved. No repeated unauthorized usage requests.
- Visible registrations/check-in/inbox/slip review remain current; mutation refresh is immediate; no stale event data, flickering or request storms.
- tsc, focused tests, all safe regression tests and build pass. Report unverified real browser/production load tests explicitly. Commit local Phase 01 and continue according to execution contract.

## 4. Phase 02 — AI Gateway and settings consolidation

### Work items
- Inventory all OpenRouter/chat/embeddings/slip/translation/admin-agent/provider calls in server.ts, src/services/gemini.ts and backend workers. Identify actual sources, model precedence, retry/timeout, streaming/nonstreaming, logging and permissions. Introduce typed shared provider gateway incrementally; preserve existing responses/tool protocols and streaming.
- Centralize model assignment: global chatbot, event override, admin agent, slip vision, event translation, embeddings. Define precedence and model capability validation. Keep prompt editing in appropriate screens. Remove duplicated model controls/legacy write paths only after migration and compatibility tests. Refresh shared frontend state after management save; prevent stale legacy forms from reverting changes.
- Preserve Owner-only default and explicitly delegated admins; validate at API/service layer, not just UI. Test event scope/organization isolation and delegation revocation. Distinguish platform-wide account data from per-event/organization usage. Audit all access paths and settings serialization, not just the new endpoint.
- Keep API keys in Railway/server environment and local .env for now; web credential management/direct new providers explicitly deferred. Never expose raw keys. OpenRouter account credits endpoint and key-limit endpoint returned HTTP 200 during prior local test; show account remaining credits separately from API key usage/limit (the two are not interchangeable). Display unavailable/unknown accurately, cache provider balance briefly, don't poll unnecessarily.
- Common usage ledger: one record per actual billable attempt, actual model/source/event/provider, prompt/completion/total tokens, reported cost or explicit unknown. Handle streaming final usage, retry accounting, missing/invalid usage fields and logging failures; avoid double counting. Preserve history, don't fabricate historical costs. Track agent multi-step costs separately by request correlation without storing prompts/PII.
- Consolidate global Usage into AI Management; keep event-level view only if useful and authorized. Test model updates, ledger, summaries, timezone Asia/Bangkok, numeric types, costs and provider failures. Profile aggregation; introduce bounded queries/indexes only with evidence.

### Acceptance
Single shared gateway path for migrated functions, typed contracts, reliable usage attribution, explicit unknown cost, role and tenant tests, no extra paid calls, no duplicated editable model controls, preserved runtime model routing. No API key management via UI in this phase.

## 5. Phase 03 — Test foundation, CI and quality gates

- Discover all tests (tracked and newly added), scripts, fixtures and runtime dependencies. Add reproducible npm test, test:unit, test:integration (or equivalent), typecheck and real ESLint config introduced gradually with rules for hooks, unsafe async handling and duplicate/unreachable code. Do not change unrelated behavior to silence warnings. Document prerequisites.
- Establish safe isolated SQLite fixtures and disposable PostgreSQL test database. Existing paidRegistrationPostgres.test.ts skips without PAID_TEST_POSTGRES_URL and requires a database named paid_registration_test. Never point this at production. Separate optional integration jobs and surface skips.
- Add CI for clean install, typecheck, regression, build, and PostgreSQL service fixture where supported. No secrets printed, no deployment triggered by test job. Coverage baseline and risk-based targets; don't impose arbitrary global thresholds before measuring.
- Prioritize payment proof/date/amount corrections, duplicate booking, room adjustment/refund/surplus, actual attendee exports, scoped admin, customer auth, notification dedup, event calendar, AI usage/access and Agent approval. Add negative/permission/concurrency tests. Ensure tests cannot send real SMS, emails, Telegram or charge providers.
- Record failures as pre-existing/new with reproducible commands. Never delete tests to make green.

### Acceptance
One documented deterministic entry point for safe tests, explicit integration skips, green gates or clearly evidenced blockers, CI configuration, coverage baseline and critical-domain regression inventory.

## 6. Phase 04 — Backend modularization

- Inventory routes, middleware, services, shared state, workers and startup dependencies in server.ts; create dependency map and route manifest (method/path/roles/event scope/rate limit/validation/response). Prioritize extraction by cohesion, not line count alone.
- Extract one domain at a time into backend/routes and backend/services (AI management/usage, notifications, event settings, registrations, payments, logistics/reports, customer/auth, channel/bot, agent). Use explicit dependencies and existing types. Keep server.ts as composition root, middleware order, raw-body handling, CSRF, auth, scope, audit and error semantics unchanged.
- Separate domain logic from Express transport and storage. Centralize repeated validation and error contracts when equivalent. Preserve public URL and payload contracts unless migration explicitly approved. Don't create generic abstractions that obscure business rules.
- Keep payment transactions, approval idempotency, scoped access and worker initialization correct; use contract tests per extracted router and comparison to route manifest. Avoid circular imports, module import side effects and duplicate worker starts.

### Acceptance
Incremental smaller independently testable modules, unchanged route behavior/authorization, measured complexity/size reduction, no big-bang rewrite, regression after each extraction.

## 7. Phase 05 — Frontend modularization and UI cleanup

- Inventory App.tsx state/effects, feature components, context, overlays, routes, data dependencies and mutations. Extract cohesive hooks/services/providers (auth/session, event selection/settings, registrations, inbox, notifications, AI, workspace navigation) gradually. Avoid global context that re-renders entire app and avoid replacing framework without evidence.
- Standardize request lifecycle, query keys, cancellation and cache invalidation from Phase 01. Single source of truth per domain, derived state where possible, scoped state reset on auth/event change. Preserve drafts, selection, registration pagination/filter, floating agent, responsive layout, Thai/English text and existing dark mode.
- Audit duplicate UI actions/Settings, spacing and nested scroll; consolidate only equivalent actions; preserve shortcuts and accessibility. Move static presentation data out of App.tsx. Measure render hotspots with profiler if available, not assumptions.
- Add component/interaction tests for critical workflows and lazy-loading transitions. Keep deep links and browser navigation stable.

### Acceptance
Reduced App.tsx responsibilities and measurable size/effect complexity, clear ownership, no duplicate editable settings, no regression in user workflows.

## 8. Phase 06 — Dependency, assets and bundle optimization

- Audit package.json, lockfile, imports, dynamic loads, build scripts, CSS, assets, fonts and backend native packages. Candidates @google/genai, @zxing/library, duplicated vite require actual dependency graph verification; transitive/peer/runtime uses may justify keeping. Do not remove blindly or upgrade every package at once.
- Use bundle analyzer or Vite manifest, compare chunk and gzip sizes, initial route transfer and lazy loading; distinguish browser from server dependencies. Split heavy rarely-used workspaces, QR scanner, editors, reports appropriately; avoid excessive chunk fragmentation and broken lazy imports.
- Review Thai font subsets, duplicate images/styles, obsolete generated assets, source maps and unused code with reference search and runtime tests. No deletion of user data, documents, migrations, public URLs or assets used dynamically. Review Puppeteer install/cache and native deps for deployment size without breaking PDF/image operations.
- Security audit dependencies with evidence and compatible fixes; don't use forced major upgrades. Reproducible clean install/build and PDF/QR smoke tests.

### Acceptance
Measured initial bundle improvement, documented kept/removed dependencies, reproducible build, no missing assets, preserved fonts/PDF/QR functionality. Avoid arbitrary size targets without baseline.

## 9. Phase 07 — Database parity and data efficiency

- Inventory SQLite/PostgreSQL adapter methods, schema/migrations, transaction/locking semantics, numeric/date handling, constraints/indexes and queries. Identify actual duplication and divergent results using shared fixtures and contract tests. Keep production PostgreSQL and local SQLite unless user explicitly approves a change.
- Extract pure business logic to shared domain modules; keep dialect-specific SQL/transactions separate. Add adapter parity tests for settings, registrations, payment proof/ledger/refunds/surplus, coupons, capacity, room/carpool, notifications, AI usage and authorization. Test concurrent booking/idempotency in PostgreSQL.
- Profile representative queries against disposable synthetic data, EXPLAIN plans where applicable. Bound pagination and batch queries, avoid N+1/full scans, add appropriate indexes only when supported by evidence. Existing llm_usage_events indexes include event+created_at, created_at and provider+model; don't duplicate blindly.
- Audit migration order, forward compatibility, rollback/recovery and backups; never modify already applied migrations destructively. New migrations additive by default, test clean install and historical upgrade. Verify settings scope and data integrity.
- Record production telemetry separately if authorized; do not run costly scans against live DB without approval.

### Acceptance
Shared domain contracts and documented dialect differences, passing parity/concurrency/migration tests, measurable query improvements, no data loss or financial drift.

## 10. Ongoing audit and progress template

Weekly review: compare remote main and active development branches separately, changes since last audit, confirmed findings vs hypotheses, Critical/High/Medium/Low with file/line/commit, impact, fix size and regression risk. Track debt trend using comparable metrics (file size/effect count, routes, request rates, bundle sizes, test pass/skip/coverage, dependency count, query latency). Do not invent numeric debt scores.

| Phase | Status | Evidence / remaining |
|---|---|---|
| 01 | In progress | Partial uncommitted scheduler + App changes; review and test |
| 02 | Planned | AI gateway, access, model settings, accounting |
| 03 | Planned | Test runner, CI, coverage |
| 04 | Planned | Backend module extraction |
| 05 | Planned | Frontend state/effect extraction |
| 06 | Planned | Dependency/assets/bundle cleanup |
| 07 | Planned | DB parity and query performance |

For every checkpoint record:
- Date, branch, base commit, changed files, scope, findings and fixes
- Before/after metrics with reproduction steps
- Tests run, counts passed/failed/skipped, typecheck/build result
- Remaining risks, decisions, blockers and rollback command/commit
- Next concrete subtask, local commit hash and publish status

## 11. Codex kickoff instruction

Read this entire roadmap and the current git state. Resume Phase 01 from the partial work on perf/phase01-polling if still present; otherwise locate its successor and reconcile without overwriting work. Implement, test, fix and repeat until the phase acceptance criteria are met. Keep the progress log current and commit locally. Then establish Phase 03 test foundation before proceeding to Phase 02, followed by 04–07. Work in small bounded batches; do not stop after a plan or inspection when implementation is possible. Do not push/deploy without explicit authorization. Report concrete evidence and genuine blockers, not speculative completion.
