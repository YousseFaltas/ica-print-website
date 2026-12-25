# ICA Prints | Cursor implementation plan

**Delivery contract · 6 milestones · 30 phases · 25 December 2026**

Read [the architecture](ICA_Prints_Custom_Printing_Architecture.md) alongside this file. Keep both in the same folder. This is a build plan for the existing ICA Prints Next.js storefront and Medusa v2 backend. The repository has been inspected. Follow [AGENTS.md](../AGENTS.md), the nearest app instructions, and the Medusa skills before writing code. Hardware calibration and live R2 credentials still require operator confirmation.

## Start here in Cursor

> Read both ICA Prints Markdown files and the repository instructions. Inspect the existing checkout, custom printing frontend, catalog colors, manufacturing storage and package versions first. Implement the next incomplete phase in dependency order, using the smallest changes consistent with its acceptance tests. Preserve existing UI, regular product purchases and uncommitted edits. Run relevant checks, record evidence and continue through the authorized milestone. Report changed files, commands, outcomes and genuinely blocked checks. Keep unverified production settings disabled. Never mark an unrun test as passed.

### ICA locked decisions

These rules override generic wording later in this plan. Architecture section 0 is the same contract.

- Egypt (`eg`) only, EGP only. Prices are major units: `450` means 450 EGP.
- Cash on Delivery only, provider `pp_system_default`.
- One shipping option: `Shipping arranged upon confirmation` at 0 EGP.
- Phone / WhatsApp required. Guest checkout stays allowed.
- English default and Arabic RTL. Customer-facing custom-print copy must be bilingual.
- Production catalog starts empty. Development fixtures stay development-only.
- Customer STL limit is configurable. Start at 25 MB (`25_000_000` bytes). The storefront reads the limit from `GET /store/printing/options`.
- Custom-print colors reuse `ica_color_swatch`. Do not create a second color catalog.
- Preserve the current UI choices: PLA, PETG, ABS, TPU; Draft, Standard, High, Fine; infill 10–100 step 5, default 20. Publish only validated CC2 mappings. Hide unpublished choices.
- Hosting is one Linux Docker host with PostgreSQL, Redis, Medusa, Next.js and the Rust worker.
- Custom-print lines do not receive promotions in the first release.
- Custom prints enter the Medusa cart. Remove the mock cart when commerce integration is enabled.
- Keep private STL keys, hashes, costs and profile JSON out of line metadata.

### Working rules

1. Inspect repository instructions, Git status, workspaces, lockfiles, migrations, environment templates and CI before edits. Reuse conventions and the installed Medusa version. Use the actual paths in this plan. Record any later deviation.
2. Keep one Medusa module `icaCustomPrinting`, one Rust worker and shared versioned JSON contracts. Reuse existing private storage patterns, Redis and observability clients when compatible. Never write Medusa core tables from Rust. Never write catalog `ica_manufacturing_revision` rows for customer uploads.
3. Work locally with fixtures and isolated test namespaces. Do not touch production buckets, real orders, customer files, DNS, live payments or actual printers. Keep external effects behind explicit deployment configuration. Checkout tests use COD, not a card provider.
4. Maintain a progress file in the project's docs folder. For every phase record status, changed paths, test evidence, migrations, rollback and remaining risks. Complete only on evidence. Continue independent tasks when hardware or credentials are unavailable.
5. Use feature flags for customer visibility, processing dispatch and quote acceptance. Keep downloads for ordered files independent of these switches. Use additive migrations and rehearse rollback against disposable data.
6. Resolve product uncertainty through configuration. Use fixture costs only in tests. Require approved production inputs before enabling live COD order placement. Maintain separate development, staging and production keys and prefixes.
7. Backend mutations go through workflows. Validate with Zod v4 from `@medusajs/framework/zod`. Admin UI uses the Medusa JS SDK. Storefront API calls go through `apps/storefront/src/lib/data/` and the publishable key.

### Target layout

| Area | Actual location |
|---|---|
| Business module and migrations | `apps/backend/src/modules/ica-custom-printing/{models,services,migrations,types,validators}` |
| Module registration | `icaCustomPrinting`, matching `icaCatalog` and `icaManufacturing` |
| API, middleware and workflows | `apps/backend/src/api/{store,admin}/printing`, `apps/backend/src/workflows/ica-custom-printing`, `apps/backend/src/api/middlewares.ts` |
| Events, recovery, schedules, links | `apps/backend/src/{subscribers,jobs,links}` and managed consumers with shutdown handling |
| Admin | `apps/backend/src/admin/routes/printing` and `apps/backend/src/admin/widgets` |
| Storefront | `apps/storefront/src/modules/custom-printing` and `apps/storefront/src/lib/data/` |
| Worker | `printing-worker/src/{queue,storage,geometry,profiles,slicer,contracts,worker}` |
| Schemas and fixtures | `contracts/printing`, shared valid and invalid examples and worker integration fixtures |
| Operations | Existing Compose, CI, reverse proxy and environment templates. Add Redis and the worker; current Compose has no Redis. |

### Milestone gates

| Milestone | Phases | Demonstrable result | Depends on |
|---|---|---|---|
| 1 Foundation | 01–05 | A guest uploads a model and a durable test job completes through Redis | Existing apps boot and Redis is available |
| 2 Manufacturing configuration | 06–11 | Admin publishes a tested CC2 mapping and storefront options reflect published choices and catalog colors | 1 |
| 3 Model processing | 12–16 | Real STL yields validated, repeatable estimates and reusable cache entries | 1–2 |
| 4 Quotations | 17–20 | Customer receives an authoritative EGP quote using the existing UI in English and Arabic | 3 |
| 5 Commerce | 21–24 | Mixed COD checkout retains correct price, files and operator instructions | 4 |
| 6 Release readiness | 25–30 | Recovery, security, performance, calibration and staging checks documented | 1–5 |

## Milestone 1 · Foundation

### Phase 01 · Discover the project and share contracts

- [ ] Locate the current custom-printing upload UI, 25 MB selector, English-only copy, mock options, mock quotation logic, mock cart, Medusa cart actions, catalog color registry, manufacturing storage, COD checkout middleware and existing order widgets. Document a UI-field-to-API map. Record baseline regular checkout tests and existing failures.
- [ ] Identify Medusa packages and their versions, Node runtime, package manager, database, Redis availability, Compose services, deployment architecture, test runner and entry points. Record that Redis is templated but not running in Compose. Check installed types before choosing hooks.
- [ ] Define JSON Schema 2020-12 request and result unions for analysis, slicing, profile sync and profile validation. Require schema version, job ID, attempt, type and configuration revision where relevant. Reject unknown privileged fields. Use explicit units and decimal strings for estimates that require exact conversion.
- [ ] Create valid, malformed, stale-version and failed fixtures. Validate from TypeScript and Rust once the worker exists. Keep schemas the contract authority.

**Pass** when the project map names the actual files listed in this plan, existing tests have a baseline, missing Redis is recorded, and incompatible messages fail validation without side effects.

### Phase 02 · Bootstrap the Medusa module

- [ ] Register `icaCustomPrinting` from `apps/backend/src/modules/ica-custom-printing` through `apps/backend/medusa-config.ts`. Scaffold M01–M11 service boundaries without empty network services. Wire dependency injection, feature flags and startup validation.
- [ ] Introduce file, analysis, processing job and outbox models. Add unique object keys under the `custom-printing/` prefix, event IDs, scoped idempotency keys, attempt generation, owner and due-time indexes. Add remaining domain tables with their owning phases.
- [ ] Generate and inspect migrations from `apps/backend` with `pnpm exec medusa db:generate ica-custom-printing`. Exercise fresh install, upgrade with existing catalog and manufacturing data, and rollback on a disposable database. Avoid cross-module database foreign keys to core tables.
- [ ] Build common customer/guest authorization, admin permission checks, typed errors and a request correlation ID. Configure safe default quotas and the initial 25 MB upload limit.

**Pass** when Medusa boots with the module enabled and disabled, ordinary store flows still pass, and two simultaneous requests with the same idempotency key create one resource.

### Phase 03 · Integrate private uploads (M01)

- [ ] Reuse the existing private-storage pattern: R2 adapter when credentials exist, local private adapter in development, production refusal without R2. Scope credentials by environment. Configure CORS for exact storefront origins and signed request headers when direct upload is enabled. Keep customer objects under `custom-printing/...` and catalog manufacturing objects under `manufacturing/...`.
- [ ] Implement file create, complete, status and discard routes from architecture section 8. Bind guest ownership to a secure session. Return opaque IDs. Validate name, declared size against the current server limit, and quotas before signing or accepting bytes.
- [ ] On completion verify actual size and key. Copy to a separate private immutable application key, then verify the copy. Hash the same bytes that analysis consumes. Queue analysis through the outbox. Retry completion without duplicate records.
- [ ] Test a reused PUT after confirmation. Final bytes must remain stable. Exercise abandoned files, oversized objects against the 25 MB default, a raised limit, changed ownership, guest conversion, missing objects and repeated confirmation.

**Pass** when two isolated users cannot read, discard or quote each other's file and the confirmed checksum survives overwrite of the temporary source.

### Phase 04 · Build the Rust worker skeleton (W01, W02, W10)

- [ ] Create a Cargo binary and lockfile. Add async runtime, configuration, structured tracing, typed errors, temp directories and shared schema tests. Use a pinned builder and a compatible Linux x86-64 runtime.
- [ ] Implement streaming private downloads with bounded reads and digest verification. Support the local development adapter and R2. Use generated directories per attempt. Never derive local paths from customer filenames.
- [ ] Add a Compose worker service with non-root identity, no public ports, bounded resources, scratch volume and graceful termination. Begin at concurrency one. Ensure the native child cannot inherit storage credentials.
- [ ] Add a fixture processor for integration tests only. Test invalid configuration, hash mismatch, maximum size, mid-download termination, cancellation and directory cleanup.

**Pass** when a clean image starts, reads one fixture, emits a valid analysis test result and leaves no residual customer data. Verify fixtures in both languages.

### Phase 05 · Deliver durable jobs (M06, W01, W09)

- [ ] Add Redis to development Compose and set `REDIS_URL` for Medusa and the worker. Printing dispatch must fail closed if Redis is unavailable. Do not use fake Redis for jobs.
- [ ] In one database transaction create the job and outbox event. Dispatch using XADD. Record publication and retry unsent events. Use the five streams listed in the architecture.
- [ ] Configure consumer groups and finite blocking reads. Publish result before acknowledging input. Medusa validates and commits the result before acknowledging it. Handle duplicate publications and reordered attempts.
- [ ] Add heartbeat, lease renewal, stale pending recovery, bounded retry with jitter, permanent failures and a dead-letter stream. Check Redis support for XAUTOCLAIM or use the installed equivalent. Protect active long jobs from premature reclamation.
- [ ] Recover from a dispatcher crash after publish, worker crash before ACK, duplicate results, late attempt 1 after attempt 2, and lost Redis entries. Rebuild overdue work from PostgreSQL. Make replay an audited action.

**Gate 1** — Demonstrate upload → durable test job → Rust → committed result. Kill the worker midway and show recovery with one final result. Disable dispatch to roll back while leaving pending state recoverable.

## Milestone 2 · Manufacturing configuration

### Phase 06 · Package and exercise ELEGOO CLI (W07)

- [ ] Fetch the [official release](https://github.com/elegooofficial/ElegooSlicer/releases/tag/v1.5.3.5) at build time. Verify the exact Linux asset digest in the architecture before execution. Retain source URL, notices, release, checksum and help banner in an image manifest.
- [ ] Extract using `--appimage-extract`. Preserve the full extracted tree under `/opt/elegoo`. Check executable permissions, shared libraries and headless startup. Fail unsupported CPU architectures clearly. No runtime download or privileged FUSE dependency.
- [ ] Implement a provider interface with identity, catalog and slice operations. Use Tokio with explicit arguments and a restricted child environment. Preserve library paths needed by AppRun. Cap stdout and stderr, enforce wall time, terminate the entire process group and reap children.
- [ ] Generate a closed 20 mm cube from 12 triangles. Run the CLI with the resolved CC2 fixture specified below. Repeat in Phase 07 using the production resolver. Keep this smoke test separate from fake adapter tests. The fixture uses 15% infill; customer default infill remains 20%.

**Pass** when verified Linux image runs without DISPLAY, creates fresh output in an isolated directory and handles forced timeout without orphan processes. If the resolver is pending, record slice verification as open until Phase 07.

### Phase 07 · Discover and fully resolve profiles (W05)

- [ ] Inventory machine, filament and process JSON from the pinned release. Index by type, vendor, engine and name. Handle UTF-8 BOM, common base profiles and hidden non-instantiable parents.
- [ ] Follow inheritance recursively with a visited stack and memoization. Reject ambiguous names, missing parent, cyclic reference and unsupported merge semantics. Validate child overrides including arrays, explicit false and zero. Compare with desktop exports.
- [ ] Produce canonical effective JSON, strip resolved inheritance directives, persist source lineage, hash canonical content and record resolver version. Never assume a child file is complete.
- [ ] Resolve these three exact names and run the headless test. Preserve a small expected-output fixture. Verify density, nozzle, printer model and effective process.

| Preset | Reference |
|---|---|
| Machine | `Elegoo Centauri Carbon 2 0.4 nozzle` |
| Process | `0.20mm Standard @Elegoo CC2 0.4 nozzle` |
| Filament | `Elegoo PLA @ECC2` |

**Pass** when the reference run produces one plate with positive estimates. Investigate any difference from 4.01 g and 637 s under the same release and settings. Reject unresolved density even on exit code zero.

### Phase 08 · Synchronize slicer catalogs (M05)

- [ ] Add engine, profile, version, configuration and mapping models. Store unique engine digest, catalog revision, source identity, effective hash and validation state. Preserve immutable revisions.
- [ ] Publish a complete manifest on initial boot, engine changes and manual refresh. Handle duplicate worker registrations without duplicating profiles. Verify chunk completeness or a signed-internal manifest digest before activation.
- [ ] Build Admin → Slicer Management with engines, profiles by type, diff view, sync, validation, publish and revert actions. Add audit history and a read-only detail view of effective settings. Use the Medusa JS SDK.
- [ ] Route validation jobs only to matching workers. Reject incomplete manifests, failed test slices, unauthorized overrides and incompatible revisions. Never auto-activate a new release.

**Pass** when two syncs give the same catalog, a partial sync leaves the live catalog intact and rollback restores the previous available version.

### Phase 09 · Register printers and select the default (M02, A01)

- [ ] Create physical printer and model records. Add unique shop code, machine version, nozzle, operating rate, optional power, maintenance, availability and capabilities. Separate a default machine from the current quoting target snapshot.
- [ ] Build printer list and edit pages with model → nozzle → machine profile filtering from the synchronized catalog. Preselect CC2 only as a draft. Do not assume the installed nozzle.
- [ ] Serialize default changes and enforce uniqueness. When maintenance disables the only valid default, pause new quotes. Inform operators which open offers may require review.
- [ ] Test two defaults requested concurrently, unknown profile, unavailable worker and changing printer after a quote is created.

**Pass** when admin can switch between two fixture printers without a redeploy, no dual default is possible and earlier snapshot references remain stable.

### Phase 10 · Manage materials, variants and colors (M03)

- [ ] Model material → filament → filament variant. Reference color identity through `ica_color_swatch`. Do not create `print_color` or a second Colors Admin page. Register available printer-filament combinations. Require a physical filament mapping, density validation and cost per kg before publication.
- [ ] Implement scoped admin endpoints and forms for custom-print availability, mapped catalog swatches, cost changes and optional profile overrides. Keep color create, rename and archive on the existing Colors page. Avoid floating-point currency calculations. Use major EGP units.
- [ ] Test identical physical profiles at different commercial prices and a color with a distinct calibrated preset. Make archived or unmapped catalog colors disappear from option responses. Seed tests with existing catalog swatches and add any missing current-UI colors through the shared registry.

**Pass** when two variants can reuse the same physical estimate and still generate different production costs. Preserve existing historical prices. Archiving a catalog color removes it from future custom-print options without changing historical orders.

### Phase 11 · Publish customer choices (M04, M05)

- [ ] Seed the current UI option set: PLA, PETG, ABS, TPU; Draft 0.28, Standard 0.20, High 0.16, Fine 0.12; infill 10–100 step 5 default 20; support policy, orientation policy and quantity bounds. Map each compatible printer/nozzle, filament and quality to one unambiguous triple of approved profile versions.
- [ ] Build the settings editor and preview of storefront choices. Reject missing or conflicting mappings. Require successful fixture validation before publishing. Unpublished materials, qualities, infill values and colors stay hidden.
- [ ] Implement GET `/store/printing/options`. Return only public locale-aware labels, stable IDs, compatible selections, mapped swatches, current upload limit, dimensions and revision. Reject stale client revisions with a refreshable conflict.

**Gate 2** — An operator selects a CC2, maps PLA Black and Standard at 20% infill, tests the mapping and publishes it. Changing nozzle updates available qualities. Unpublished PETG or Fine stay hidden. A failed publication leaves the prior configuration active.

## Milestone 3 · Model processing

### Phase 12 · Validate untrusted STL (W03)

- [ ] Detect binary and ASCII STL by structure, including binary headers starting with "solid". Check record lengths and triangle counts before allocating. Bound memory and parsing time. Enforce the current server upload limit.
- [ ] Reject empty, malformed, truncated, oversized and nonfinite geometry. Detect out-of-range coordinates and zero-area faces. Separate warnings from rejection and manual review.
- [ ] Include fixtures for malformed counts, invalid floats, disconnected shells, open surfaces and boundary-size objects. Confirm malformed files never reach the slicer.

**Pass** when every fixture produces a stable status without a panic, resource leak or raw internal error in the storefront.

### Phase 13 · Analyze geometry (W04)

- [ ] Calculate mm dimensions, bounding box, area, face count, component count and topology. Compute volume only when reliable. Label units and store algorithm version.
- [ ] Validate the agreed orientation and build envelope. Recheck fit against the actual selected printer when quoting. Use review for uncertain clearance or printability.
- [ ] Persist analysis once per matching content and analyzer key. Allow reuse without leaking customer identity or access to files.

**Pass** when the cube gives 20 × 20 × 20 mm, 24 cm² area and 8 cm³ solid volume within numerical tolerance. Its solid volume must never be substituted for sliced material usage.

### Phase 14 · Build the effective configuration (W06)

- [ ] Load exact versions from the immutable configuration manifest. Verify engine, profile hashes and compatibility. Reject missing versions instead of silently choosing the latest.
- [ ] Apply allowlisted overrides for published infill values and approved support policy. Resolve quality through a compatible process preset. Check printer, nozzle, density, filament diameter, layer height, walls and effective settings.
- [ ] Write job-local JSON files. Hash canonical settings including orientation and transform. Test profile revision changes, unit normalization and attempts to supply executable paths or arbitrary G-code.

**Pass** when equivalent inputs generate the same digest, physical changes generate a different digest and a supplied shell argument cannot enter the command.

### Phase 15 · Run slicing and parse results (W07–W09)

- [ ] Implement the exact command in the architecture. Confirm empty output directory, correct working directory and expected fixed output filenames. Parse process exit and JSON return code independently.
- [ ] Require one supported plate. Inspect G-code for printer, nozzle, normal-mode print duration and total grams. Implement duration fixtures with days and hours. Reject duplicate conflicting totals, missing units, silent-only time, invalid quantities and partial outputs.
- [ ] Never use JSON `sliced_time` for machine billing. Persist computation duration separately. Classify warnings and publish either a valid result or a typed failure. Clean temporary G-code after extracting diagnostics.
- [ ] Include regressions for exit 0 plus zero mass, missing result JSON, stale G-code, failed worker, timeout and unexpected machine.

**Pass** when the CC2 test yields normalized values compatible with the pinned baseline and zero-weight regression is blocked.

### Phase 16 · Cache and recover safely (M06, W10)

- [ ] Implement separate analysis and slicing keys per architecture section 6. Add an in-flight database uniqueness constraint and waiter records for identical simultaneous requests. Never share ownership records.
- [ ] Store validated estimates durably and cache references in Redis. On a cache miss check PostgreSQL before issuing work. Include the actual engine and resolved manufacturing inputs. Exclude pure cost changes.
- [ ] Exercise cache loss, repeated requests, expired locks, late results, incorrect engine revision and cancellation with multiple waiters. Verify stale jobs cannot replace newer selections.

**Gate 3** — A real uploaded cube reaches a normalized result. Repeating the same configuration avoids slicing. Changing infill or nozzle forces a new slice. Updating cost does not.

## Milestone 4 · Pricing and storefront quotations

### Phase 17 · Version pricing policy (M07, A01)

- [ ] Add price rules, immutable revisions and optional quantity tiers. Scope by `egp`, commercial variant and printer where relevant. Record per-copy, per-design and per-order charges separately.
- [ ] Build an admin calculator preview showing each intermediate value. Reject missing costs, invalid margins, overlapping tiers, negative rates and double-counted electricity. Define the minimum and rounding increment explicitly. Keep custom-print lines excluded from promotions.
- [ ] Publish rules with effective time, author and reason. Preserve earlier quote snapshots. Limit internal costs to authorized staff. Use test-only fixture prices until the shop approves settings.

**Pass** when an invalid rule cannot become active and publishing a new rule leaves earlier quote amounts unchanged.

### Phase 18 · Implement the deterministic calculator (M07)

- [ ] Write a pure TypeScript function using exact decimal arithmetic. Normalize grams, seconds, power and currency once. Apply the calculation in architecture section 4, M07. Validate output precision against the ICA major-unit EGP convention.
- [ ] Compute independent-copy costs, setup charges once per design, failure uplift, target margin, approved tier, floor and upward unit rounding. Store the final total as quantity × rounded unit amount. Treat true cart-level fees through separate explicit policy.
- [ ] Create golden tests for the following examples. Confirm quantity changes trigger a fresh authoritative price. Separate custom manufacturing amounts from tax, promotions and shipping. Reject any currency other than `egp`.

| Test | Expected |
|---|---|
| 85 g at 800 EGP/kg, 4 h at 15 EGP/h, 20 labor and 10 packaging | Base cost 158 EGP |
| Same, 10% uplift, 30% gross margin, round up to 5 EGP | Adjusted cost 173.80 EGP, selling price 250 EGP |
| Two copies, same setup once, same policies, no discounts | Base 286 EGP, adjusted 314.60, rounded unit 225, total 450 EGP |
| Gross margin 100%, quantity 0, missing weight or unknown currency | No purchasable quote |
| Material price revision with unchanged physical settings | New price from existing estimate |

**Pass** when golden tests are deterministic and public serializers cannot include cost fields, even nested in errors.

### Phase 19 · Coordinate quotations (M08)

- [ ] Implement the quote and item schema, revision history and state transitions. Add POST, GET and DELETE routes. Validate owner, file readiness, current options revision, fit, quantity, mapped catalog color and published mapping. Ensure idempotent repeated creation.
- [ ] Snapshot physical and commercial versions. Resolve cached estimates or enqueue a job. Move to pricing only on valid success. Save the amount and proposed 24-hour expiration from readiness. Discard invalid transitions.
- [ ] Implement review UI with reason, operator action, rerun or rejection. A manual decision cannot turn missing physical data into a valid quote. Repricing creates a new revision and requires explicit acceptance.
- [ ] Test two racing configurations, review, worker downtime, duplicate completions, expiry boundary in UTC, invalid guest access, deleted files, archived colors, unpublished options and disabled machines.

**Pass** when a ready quote is reproducible and tied to an owned file. Unavailable, unpublished or expired offers cannot enter a cart.

### Phase 20 · Integrate the finished Next.js interface (F01)

- [ ] Preserve existing visual design, menu, FAQs and viewer. Wire the options endpoint to dynamic labels, mapped catalog swatches, published combinations and the server upload limit. Preserve local preview, display mm dimensions and explain the manufacturing orientation.
- [ ] Add English and Arabic copy for upload, configuration, quotes, errors, expiry and review. Use the existing locale shell and RTL layout.
- [ ] Connect signed or local development upload, confirmation, analysis polling and error recovery. Avoid duplicate uploads when only settings change. Manage temporary URLs and cancellation on navigation.
- [ ] Debounce configuration changes around 500 ms. Bind responses to the active revision. Cancel stale polls, back off when processing and stop on terminal or discarded states. Display manual review, expired quote and retry actions.
- [ ] Render server-provided EGP unit and total amounts. Disable add-to-cart while stale or before commerce integration is enabled. Test mobile, desktop, guest, signed-in, English, Arabic and refresh flows.

**Gate 4** — Configure a model in English and Arabic, see estimates become a price, change quantity without slicing and change quality with slicing. A slower previous request never overwrites the current price. Unpublished options stay hidden. Rollback hides quoting while preserving existing records.

## Milestone 5 · Native commerce

### Phase 21 · Register the custom variant and cart workflow (M09)

- [ ] Inspect the installed cart workflows, line matching and price refresh behavior. Seed one internal shippable service variant idempotently. Validate eligibility for fulfillment, inventory policy, sales channel, shipping profile, Egypt region and EGP. Keep it out of catalog discovery, search and ordinary add-to-cart.
- [ ] Add the dedicated quote-to-cart endpoint. Accept owned cart ID and scoped idempotency key. Lock acceptance, verify current status and amount, then call the supported Medusa workflow with a server-calculated major-unit EGP price. Persist the quote-to-line association.
- [ ] Use trusted link records to prevent forged metadata. Keep private keys, hashes, costs and profile JSON out of line metadata. Test line merging and constrain line identity so distinct designs using the same variant never merge. Compensate failed cart mutations and reconcile interrupted acceptance.
- [ ] Guard ordinary add, update, batch, merge and alternate cart routes. Reject direct internal variant purchase and untrusted amounts. Requote quantity edits and release eligible holds on removal.
- [ ] Remove the mock cart, mock cart section, mock dropdown counts and mock-only checkout gap. Custom lines must enter Medusa checkout totals.

**Pass** when duplicate clicks yield one Medusa line, two files remain separate, a regular product still uses normal checkout, and a cart with only custom prints can proceed to COD checkout.

### Phase 22 · Protect COD checkout completion (M09, M10)

- [ ] Extend the existing ICA checkout path, including `prepareIcaCartCompletion` and cart completion workflows. Revalidate cart owner, quote binding, file availability, price, EGP, quantity, promotion exclusion, Egypt address, phone/WhatsApp, arranged shipping and expiry. Do not rely solely on an order-created subscriber.
- [ ] Create a durable checkout hold before cart completion. This store uses Cash on Delivery, not online payment authorization. Reconcile interrupted COD sessions without duplicating orders or silently changing amounts.
- [ ] Verify taxes, the starter discount UI, shipping selection, address changes and guest login merge. Custom-print lines must not receive promotions. Block unsupported shipping configurations. Show a requote action on expiry.
- [ ] Race two checkout requests and change or retire profiles between quote and completion. Preserve valid snapshots and route unavailable manufacturing to review.

**Pass** when standard and mixed COD checkout succeed, altered custom amounts are blocked before completion, and interrupted sessions recover without duplicate orders.

### Phase 23 · Persist immutable order instructions (M10)

- [ ] Create a durable custom-print order-line record with unique Medusa order line reference. Copy file hash, profile bundle reference, machine, nozzle, filament, catalog color snapshot, quality, infill, supports, orientation, quantity, estimates, price policy and final amounts. Do not write `ica_order_manufacturing_revision` for these lines.
- [ ] Convert the existing file hold to ordered retention safely. Persist the durable checkout reference before asynchronous work. Use idempotent order events and a repair job for partial completion. Never assume subscriber timing.
- [ ] Test duplicate order events, a worker restart, cleanup during checkout, cancellation and printer reassignment. Editing live settings or renaming a catalog color cannot alter historical manufacturing instructions.

**Pass** when a historical custom-print order remains reproducible after catalog replacement, quote expiry, color rename and cleanup.

### Phase 24 · Deliver the order widget (A02)

- [ ] Inject the custom-print widget through `order.details`. Render separate cards for each custom line. Include the specification and total fields listed in the architecture. Do not render empty content on ordinary catalog orders. Leave the existing catalog print-details and manufacturing widgets unchanged.
- [ ] Implement authorized download-by-file with order access verification, short TTL, safe display filename and access audit. Restrict internal costs separately. Do not persist signed links, object keys or hashes in line metadata.
- [ ] Verify the downloaded bytes against the original hash and rehearse manual production. An operator must be able to identify the approved settings if a live profile changes.

**Gate 5** — Place a COD test cart with one catalog item and two different prints. Verify line totals, arranged shipping, COD and retained files. Download the correct STL for each custom line as an authorized operator. Confirm a customer cannot call the admin route and that the catalog manufacturing widget still appears only for catalog lines.

## Milestone 6 · Production readiness

### Phase 25 · Lifecycle and recovery (M11)

- [ ] Schedule expiration, abandoned-object cleanup, stale lease recovery, outbox replay, catalog refresh, orphan reconciliation and protected order retention. Use leader coordination or safe row claims across replicas.
- [ ] Implement deletion as a recoverable state transition. Prevent new references during deletion. Check holds again before object removal. Retry partial failures safely. Begin with dry-run reports. Delete only `custom-printing/...` objects from this lifecycle.
- [ ] Test with a controlled clock, active cart, interrupted COD checkout, incomplete order event, cancelled order and failed object delete. Retain protected files on uncertainty.

**Pass** when repeated cleanup converges, expired unheld files are removed and active or ordered files survive.

### Phase 26 · Security and permissions

- [ ] Test owner isolation across every read and mutation, guest session rotation, CSRF controls for cookie-authenticated actions, exact CORS origins, scoped admin roles, quotas, the configurable upload limit and safe error serialization.
- [ ] Test malformed STL, large declarations, profile traversal, unknown executable fields, missing parents and unauthorized profile imports using local fixtures. Verify that the slicer cannot access service secrets, arbitrary output locations or the Docker socket.
- [ ] Confirm no secrets, signed URLs, original geometry, object keys or sensitive costs enter public logs, storefront responses or line metadata. Verify image pinning, dependency review, license notices and retention approval.

**Pass** when automated negative tests pass, no unauthorized mutation reaches the slicer and remaining security issues are resolved before release.

### Phase 27 · Benchmark the host and protect checkout

- [ ] Record CPU, architecture, RAM, free disk and baseline COD checkout latency on the Linux host. Use small, typical and high-complexity permitted models. Exercise cold, warm, duplicate and distinct jobs. Start at one slice concurrently.
- [ ] Measure p50/p95 queue delay, analysis, slicing, quote completion, memory peak, temporary disk use, cache hit rate and ordinary cart latency. Include a simultaneous normal checkout workload.
- [ ] Set maximum upload size, triangle limit, CLI timeout, consumer lease, thread count, concurrency and queue capacity from evidence. The initial customer limit remains 25 MB until an operator raises it. Make the lease longer than normal processing or renew it. Limit worker CPU, memory, PIDs and scratch volume.
- [ ] When capacity is exhausted, reject or defer new processing gracefully. Keep ordinary shopping and COD checkout available. Move processing to a separate host if isolation cannot protect commerce.

**Pass** when agreed latency and resource budgets are documented and met. Record failures and configuration changes. Do not invent benchmark numbers.

### Phase 28 · Calibrate against ICA Prints production

- [ ] Record actual CC2 nozzle, firmware, desktop slicer release, approved material profiles, process overrides, build surface, orientation, support and adhesion settings. Confirm the single-material scope. Record which current UI materials, qualities, infill values and catalog colors are approved for publication.
- [ ] Slice the same STL bytes using the desktop and worker. Start with the 20 mm cube at the fixture settings, then a customer-default 20% infill case, a tall model, support-heavy overhang, thin-walled part, dense model and boundary-size model. Record exact profile hashes.
- [ ] Compare mass and time estimates, then measure actual prints with the operator. Define consistent treatment of warmup, purge, supports and waste. Compare absolute differences and percentage error against positive measured values.
- [ ] Keep discrepancy logs by preset. Investigate profile differences before applying any cost allowance. Establish operator-approved tolerances and disable mappings that fail.

| Model / profile | Server g / s | Desktop g / s | Measured g / s | Discrepancy and decision |
|---|---|---|---|---|
| CC2 reference cube | 4.01 / 637 historical baseline | Pending | Pending | Verify actual configuration |
| Production fixtures | Pending | Pending | Pending | Record per approved profile |

**Pass** when operators approve measured tolerances and active profiles. Where physical testing is unavailable, leave this gate open and continue staging-only work.

### Phase 29 · Monitoring and runbooks

- [ ] Correlate request, quote, job, attempt and order line IDs. Monitor queue age, backlog, stale heartbeats, dead letters, profile drift, invalid mass, timeouts, cleanup failures, quote expiry and COD checkout rejection.
- [ ] Add worker readiness with engine digest, catalog status and capacity. Build Admin overview, jobs, retry and settings pages. Distinguish operational diagnostics from customer-safe English and Arabic errors.
- [ ] Document how to pause dispatch, restore Redis delivery, quarantine bad profiles, replay one safe job, roll back worker images, restore snapshots and investigate missing order files. Exercise a fixture outage.

**Pass** when an operator can detect a stopped worker, identify impacted jobs and recover without duplicating quotations.

### Phase 30 · Deploy to staging and rehearse rollback

- [ ] Use a dedicated staging configuration on the Linux host, isolated database and Redis namespace, private storage prefix or bucket, and COD test orders. Expose only intended HTTP/TLS entry points. Confirm service networking, HTTPS, CORS, Redis privacy and upload behavior.
- [ ] Back up data, restore a test copy, apply additive migrations, start Redis and the worker, synchronize profiles and validate the CC2 fixture. Enable features in order for staff testing. Keep automatic printer control absent.
- [ ] Run the test matrix below. Record commit, images, release digest, catalog and pricing revisions, migration state, test results, physical calibration status and outstanding decisions.
- [ ] Rehearse rollback by pausing new quotes and acceptance, preserving in-progress COD checkouts and order downloads, draining or parking jobs, restoring the last compatible app, image and configuration, then reconciling work. Avoid dropping columns with live references.

**Gate 6** — Demonstrate the complete flow in staging in English and Arabic. Production release is a separate operational decision after calibration, cost approval and recovery rehearsal.

## Final acceptance matrix

| Scenario | Evidence to retain |
|---|---|
| Guest and customer upload | Private original, confirmed hash, correct owner and current upload-limit enforcement |
| Configurable 25 MB limit | Options endpoint, selector and FAQ show the same server value; oversized files are rejected |
| Shared catalog colors | Custom-print options use `ica_color_swatch`; archived colors disappear; no second color catalog |
| Unpublished UI choices hidden | Unmapped PETG, Fine or infill values do not appear in the storefront |
| English and Arabic quote flow | Same quote, expiry and error states work in `en` and `ar` with RTL layout |
| Default printer changed | New options and quotes use the new revision, existing order unchanged |
| Incomplete profile inheritance | Validation blocks missing density and zero grams |
| Same model and settings concurrently | One physical computation with separate authorized records |
| Worker crash and Redis restart | No lost business record or duplicate accepted quote |
| UI edits while jobs are pending | Only the latest revision displays a price |
| Direct variant purchase or amount override | Rejected before COD completion |
| Mock cart removed | Custom lines enter Medusa totals; mock cart no longer appears |
| Two custom designs plus catalog product | Three correct lines through COD checkout and order |
| Custom-print promotion exclusion | A discount code does not reduce custom-print line amounts |
| Expired quote or quantity edit | Requote and explicit consent for a changed amount |
| Cleanup during checkout | Protected original still available after COD completion |
| Failed profile upgrade | Last verified mapping still works |
| Admin download after price, color and profile edits | Original checksum and historical settings intact |
| Catalog manufacturing widget | Ordinary catalog orders still show the existing manufacturing widget and no empty custom-print card |
| Line metadata privacy | Storefront order payloads contain no private STL keys, hashes, costs or profile JSON |
| Overload and rollback | Regular commerce, COD checkout and retained downloads remain usable |

## Verification commands and handoff

Use existing package scripts. Record actual commands. Do not create passing placeholders for missing coverage.

```bash
git status --short
git diff --check
docker compose -f compose.dev.yaml config --quiet
pnpm run lint
cd apps/backend && pnpm run lint
cd apps/backend && pnpm run test:unit
cd apps/backend && pnpm run test:integration:modules
cd apps/backend && pnpm run test:integration:http
cd apps/storefront && pnpm run lint
cd printing-worker
cargo fmt --all -- --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked
```

CI should run ordinary tests on every change and a separate Linux x86-64 integration job using the real pinned executable for relevant changes. Run fixture-only tests without production credentials. Distinguish skipped hardware validation from passed automated tests.

At each milestone summarize implemented phases, affected paths, migration and deployment steps, commands with results, screenshots or safe logs, failures, rollback readiness and the next incomplete gate. Keep phase checkboxes aligned with evidence.

## Engineering references

| Topic | Primary sources | How to use them |
|---|---|---|
| ELEGOO release | [Official v1.5.3.5](https://github.com/elegooofficial/ElegooSlicer/releases/tag/v1.5.3.5) · [Source and license](https://github.com/elegooofficial/ElegooSlicer) | Pin the tested Linux asset, keep notices and review licensing before distribution. |
| Slicer behavior | [CLI and result.json](https://github.com/elegooofficial/ElegooSlicer/blob/v1.5.3.5/src/ElegooSlicer.cpp) · [Filament calculations](https://github.com/elegooofficial/ElegooSlicer/blob/v1.5.3.5/src/libslic3r/GCode.cpp) · [Estimated time](https://github.com/elegooofficial/ElegooSlicer/blob/v1.5.3.5/src/libslic3r/GCode/GCodeProcessor.cpp) | Inspect release-specific parsing and units when changing versions. |
| Presets | [ELEGOO profile tree](https://github.com/elegooofficial/ElegooSlicer/tree/v1.5.3.5/resources/profiles/Elegoo) | Verify ECC2 names, compatible profiles and parent definitions. |
| Medusa | [Personalized products](https://docs.medusajs.com/resources/recipes/personalized-products/example) · [Custom cart workflow example](https://docs.medusajs.com/resources/recipes/bundled-products/examples/standard) · [Widget injection zones](https://docs.medusajs.com/resources/admin-widget-injection-zones) | Adapt workflows, custom amounts and order widgets to installed package types. |
| Storage | [R2 signed URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) · [Bucket CORS](https://developers.cloudflare.com/r2/buckets/cors/) · [AWS SDK for Rust with R2](https://developers.cloudflare.com/r2/examples/aws/aws-sdk-rust/) | Keep upload credentials private and restrict browser access. |
| Queue | [XREADGROUP](https://redis.io/docs/latest/commands/xreadgroup/) · [XACK](https://redis.io/docs/latest/commands/xack/) · [XAUTOCLAIM](https://redis.io/docs/latest/commands/xautoclaim/) | Implement pending recovery and acknowledgment order. |
| Worker | [Tokio Command](https://docs.rs/tokio/latest/tokio/process/struct.Command.html) · [Docker resource constraints](https://docs.docker.com/engine/containers/resource_constraints/) | Bound execution, isolate child processes and test capacity. |
| Contracts | [JSON Schema 2020-12](https://json-schema.org/draft/2020-12) | Pin the dialect and validate shared fixtures from both runtimes. |
