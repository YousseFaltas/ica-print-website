# ICA Prints | Custom 3D printing architecture

**Design baseline · 25 December 2026 · Medusa v2.23.2 · ELEGOO Centauri Carbon 2 (CC2)**

A customer uploads a single STL, previews it in the existing Next.js interface, selects published print settings and sees a time-limited EGP quotation. Accepting it creates a custom line in the normal Medusa cart. After Cash on Delivery checkout, staff download the original STL and reproduce the selected settings in ELEGOO Slicer. Printing and fulfillment remain manual.

Use [the Cursor implementation plan](ICA_Prints_Custom_Printing_Cursor_Plan.md) for delivery order and tests. The module IDs below are stable references for that plan. The repository has been inspected. Paths, module names and store rules in this file override earlier generic proposals.

## 0. ICA locked decisions

These decisions apply to every later section. If a later sentence conflicts with this table, this table wins.

| Decision | ICA rule |
|---|---|
| Market and currency | Egypt (`eg`) only and EGP only. No region, country or currency selector. Prices are major units: `450` means 450 EGP. |
| Payment | Cash on Delivery only. The sole provider is Medusa manual payment `pp_system_default`, labeled Cash on Delivery (COD) in English and Arabic. |
| Shipping | One `0 EGP` option named `Shipping arranged upon confirmation`. Delivery cost and timing are arranged with the customer after the order. |
| Contact | Phone / WhatsApp is required at checkout. Guest checkout stays allowed. Postal code remains optional for Egypt addresses. |
| Languages | English default (`en`, `ltr`) and Arabic (`ar`, `rtl`). Customer-facing names are translatable. Arabic is optional and falls back to English. |
| Catalog | Production catalog starts empty. Vase, Panda and Organizer remain development fixtures only. |
| Customer upload limit | Server setting. Start at the current public UI limit of 25 MB (`25_000_000` bytes). Admin can raise it later, including toward the existing manufacturing cap of `100 * 1024 * 1024` bytes. The storefront reads the current limit from `GET /store/printing/options`. |
| Colors | Reuse `ica_color_swatch`. Custom printing maps which swatches are available per material. Archived catalog colors disappear from options. Staff add missing colors on the shared Colors page. |
| Customer options | Preserve the current UI set: PLA, PETG, ABS, TPU; Draft, Standard, High, Fine; infill 10–100 in steps of 5, default 20. `GET /store/printing/options` returns only combinations with a validated CC2 mapping. Unpublished choices stay hidden. |
| Hosting | One Linux host with Docker, PostgreSQL, Redis, Medusa, Next.js and the Rust worker. These documents do not name a cloud product. |
| Promotions | Custom-print lines do not receive promotions in the first release. Catalog checkout may still show the starter discount UI. |
| Cart | Custom prints enter the normal Medusa cart. The current mock cart is removed when commerce integration is enabled. |
| Privacy | Medusa copies cart line `metadata` into order lines, and the storefront requests `*items.metadata`. Private STL keys, hashes, costs and profile JSON stay in custom-print order records. Line metadata may hold only safe labels and public references. |

The 20 mm cube baseline later in this file uses 15% infill as a manufacturing test. It is not the customer default. The customer default infill remains 20%.

## 0.1 Inspected repository map

| Area | Actual location |
|---|---|
| Workspace | Turborepo monorepo, `pnpm@10.11.1`, Node `>=22.23.4` |
| Backend | `apps/backend`, `@medusajs/medusa` 2.23.2 |
| Storefront | `apps/storefront`, Next.js 16.5.1 |
| Existing custom modules | `icaCatalog` in `apps/backend/src/modules/ica-catalog/`, `icaManufacturing` in `apps/backend/src/modules/ica-manufacturing/` |
| New custom-print module | Register `icaCustomPrinting` from `apps/backend/src/modules/ica-custom-printing/` |
| Module config | `apps/backend/medusa-config.ts` currently registers only the two existing ICA modules |
| Store and admin routes | `apps/backend/src/api/{store,admin}/printing` |
| Workflows | `apps/backend/src/workflows/ica-custom-printing` |
| Middleware | `apps/backend/src/api/middlewares.ts` and `apps/backend/src/api/middlewares/ica-checkout.ts` |
| Admin | `apps/backend/src/admin/routes/printing` and `apps/backend/src/admin/widgets`. Existing order widgets already occupy `order.details`: `ica-order-print-details.tsx` and `ica-order-manufacturing.tsx`. |
| Storefront custom printing | Routes under `apps/storefront/src/app/[countryCode]/(main)/custom-printing/`. Feature UI in `apps/storefront/src/modules/custom-printing/`. |
| Storefront data layer | `apps/storefront/src/lib/data/`, Medusa JS SDK, `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` |
| Catalog colors | `ica_color_swatch` and Admin Colors at `/app/colors` |
| Catalog manufacturing storage | `apps/backend/src/lib/ica-manufacturing-storage.ts`. R2 when configured, otherwise local `apps/backend/private-manufacturing` in non-production. Object keys use `manufacturing/...`. |
| Checkout guard | `prepareIcaCartCompletion` enforces EGP, Egypt, phone/WhatsApp, the arranged shipping option and COD. |
| Redis today | `REDIS_URL` is templated. `compose.dev.yaml`, `compose.staging.yaml` and `compose.prod.yaml` do not run Redis. Printing jobs require a real Redis service. Fake Redis is not acceptable for this feature. |
| Local ports | Host `pnpm` uses backend `9000` and storefront `8000`. Docker publishes `9001` and `8001`. |

Follow [AGENTS.md](../AGENTS.md): workflows for mutations, Zod v4 from `@medusajs/framework/zod`, kebab-case files, camelCase module registration, no semicolons, double quotes, 2-space indent, and the Medusa JS SDK in Admin.

## 1. Decisions and evidence

| Decision | Reason and boundary |
|---|---|
| One Medusa custom module `icaCustomPrinting` | Keeps pricing, admin configuration, customer access and commerce invariants together. Internal services can share transactions where supported. Do not merge this module with `icaCatalog` or `icaManufacturing`. |
| One additional Rust worker container | Isolates CPU-intensive slicing from checkout. Rust manages jobs and files. ELEGOO's compiled engine performs slicing. No C++ bindings or custom slicer fork required. |
| Private object storage | Direct browser upload avoids routing STL bytes through Next.js or Medusa when R2 is available. Keep the original STL for manufacturing. Development may use a local private adapter until R2 CORS is available. Production requires private R2. |
| PostgreSQL and Redis Streams | PostgreSQL records durable business state. Redis delivers work and caches reusable estimates. Losing a cache entry cannot change a confirmed order. Redis is a new required service for this feature. |
| Admin-selected printer | Begin with one default CC2. Register additional physical machines independently of model and nozzle presets. No production scheduling. |
| Single material and color per model | An STL supplies geometry. Multicolor assignments, purging and tool changes need a separate design. Existing catalog products can still have their own color combinations. |

### Tested Linux baseline

The official [v1.5.3.5 release](https://github.com/elegooofficial/ElegooSlicer/releases/tag/v1.5.3.5) Linux x86-64 AppImage was extracted and invoked without DISPLAY. Its help banner reported ElegooSlicer-2.4.2. Track release tag, executable digest and reported version separately.

| Input or observation | Value |
|---|---|
| Asset | `ElegooSlicer_Linux_V1.5.3.5.AppImage` |
| SHA-256 | `7b3b3f08e0d0d51bb472c85865d1be9b0c28385423daba1cb0c3b225d0101afc` |
| Geometry | Closed 20 mm cube, 12 triangles |
| Machine | Elegoo Centauri Carbon 2 0.4 nozzle |
| Process | 0.20mm Standard @Elegoo CC2 0.4 nozzle |
| Filament | Elegoo PLA @ECC2, density 1.25 g/cm³ |
| Parameters | 15% sparse infill, 2 walls |
| Estimated consumption | 4.01 g |
| Estimated printer time | 637 s (10 min 37 s) |
| Computation | 1 s reported slicing time, return code 0, no warnings |

The bundle included CC2 machine presets for 0.2, 0.4, 0.6 and 0.8 mm. The test used 0.4 mm. Confirm the fitted nozzle, desktop version, calibrated profiles, materials, orientation and support policy with the operator before enabling live quotes. Rust integration, Docker operation, physical accuracy and capacity remain unverified.

**Important failure case.** On a separate first-generation Centauri Carbon trial, loading incomplete inherited files produced a successful exit with 0 g and 18m 2s. Resolving their parents produced 4.06 g and 10m 5s. This explains why the worker must verify resolved inputs and outputs. Those figures are not CC2 benchmarks.

## 2. Service boundaries

```mermaid
flowchart TD
    U[Customer] --> N[Next.js storefront]
    A[Operator] --> D[Medusa Admin]
    N --> B[Medusa icaCustomPrinting]
    D --> B
    B --> P[(PostgreSQL)]
    B --> C[Medusa cart COD orders]
    B --> K[icaCatalog color swatches]
    B --> Q[(Redis job streams)]
    Q --> W[Rust worker]
    W --> S[ELEGOO CLI subprocess]
    S --> W
    W --> R[(Redis results)]
    R --> B
    N -->|Signed upload| O[(Private storage)]
    B --> O
    W -->|Read verified input| O
```

| Actor | Owns | Must never trust |
|---|---|---|
| Next.js | Local preview, configuration, progress, discard and Medusa cart UX in English and Arabic | Local dimensions, mock prices, mock cart totals or client upload limits as authoritative |
| Medusa | Ownership, option compatibility, price, quote, snapshots, COD checkout | Browser file keys, amounts, profile JSON or customer IDs |
| Rust | Parsing, geometry, immutable preset resolution, native execution and estimates | File extension alone, arbitrary flags, executable paths or client G-code |
| Admin | Published configuration, review decisions, access to retained files | Unvalidated overrides or unverified engine upgrades |

The same Linux host can run a reverse proxy, Next.js, Medusa, PostgreSQL, Redis and the worker. Route store and admin API requests using existing conventions. Keep Redis, PostgreSQL and worker activity private. Use separate internal credentials for publishing jobs, consuming results and reading storage. Scale workers only after measuring host contention.

Current Compose files run PostgreSQL and the two apps. Custom printing adds Redis and the worker. Ordinary catalog checkout must remain available if the worker is down.

## 3. Customer journey and data ownership

```mermaid
sequenceDiagram
    participant F as Storefront
    participant M as Medusa
    participant O as Private storage
    participant W as Worker via Redis
    F->>M: Get published options, limit and revision
    F->>M: Initialize owned upload
    F->>O: PUT temporary object
    F->>M: Confirm upload
    M->>O: Verify and preserve stable bytes
    M->>W: Analyze model
    W-->>M: Hash, dimensions and warnings
    F->>M: Request quote with option IDs
    M->>M: Resolve printer and check cache
    opt Missing estimate
        M->>W: Slice with pinned profiles
        W-->>M: Time and material
    end
    M->>M: Calculate and save EGP amount
    F->>M: Poll quote until terminal
    M-->>F: Price, currency and expiry
    F->>M: Accept quote into owned Medusa cart
    M->>M: Revalidate COD checkout and snapshot
```

A short-lived upload link grants access to one temporary key. Store the signed URL only in the client request context. On completion, verify size against the current server limit, bind a stable copy to a new server-controlled key, and hash the bytes actually analyzed. Ensure a still-valid PUT cannot change the bytes used for quotation. A fresh session must never discover another customer's files through cache hits or guessed IDs.

The current custom-printing UI is still frontend-only: English mock options, mock quotes, a 25 MB selector, and an in-memory mock cart that never enters Medusa checkout totals. Implementation replaces those mocks. It keeps the existing visual design.

## 4. Medusa business services

### M01 · Files

- **Upload service** authenticates a customer or establishes a server-bound guest session. Generate opaque keys, sanitize display names and enforce quotas per session and origin.
- **Storage adapter** signs PUT and GET operations when R2 is available, checks object metadata and copies to a final key. Verify the final copy independently. A multipart ETag cannot substitute for the content digest. Reuse the existing private-storage pattern from catalog manufacturing: R2 in production, local private files in development. Do not reuse catalog manufacturing object keys or records.
- **Registry** records owner, original display name, byte count, hash, state, expiry and retention holds. Keep keys private. Analyze only verified objects. Customer objects use a dedicated prefix such as `custom-printing/...`. Catalog manufacturing objects remain under `manufacturing/...`.
- **Access and retention** authorize reads and deletions per file. Preserve references held by active quotes, carts, checkouts and orders. Guest sign-in transfers ownership only after proof of both identities.

Proposed defaults are STL only, a configurable upload limit starting at 25 MB (`25_000_000` bytes), a 10-minute PUT and 24-hour abandoned-file cleanup. Enforce post-upload size checks and server-side resource limits even if the UI rejects large files. Confirm ordered-file retention before enabling deletion. Local development may accept the browser upload through Medusa until direct R2 PUT and CORS are available. Production uses direct private upload.

### M02 · Printer registry and selection

A printer model identifies hardware capabilities. A printer identifies one physical unit, for example CC2-01. Record a unique shop code, model, installed nozzle, approved machine preset version, enabled materials, hourly cost, optional measured power, maintenance state and quote eligibility.

Select the default in one transaction. Enforce at most one active default per shop. When none is valid, pause new quotes and explain availability. Resolve dimensions against the selected printable area and height, including orientation and clearance constraints. A profile match alone does not guarantee a successful slice.

Disabling a machine prevents new estimates immediately. A normal default change keeps valid existing offers pinned. If a machine has become unusable, flag unfulfilled jobs and require review before accepting affected carts. Never silently change an accepted specification.

### M03 · Materials, filaments and colors

Color identity already lives in `icaCatalog` as `ica_color_swatch`: stable ID, slug, English name, optional Arabic name, family, hex or swatch image, and archived flag. Custom printing does not create a second color catalog.

| Level | Example | Operational purpose |
|---|---|---|
| Material | PLA | Customer-facing family. Initial labels match the current UI: PLA, PETG, ABS, TPU. |
| Filament | ELEGOO PLA | Physical properties and matched filament preset |
| Color | `ica_color_swatch` Black | Shared label and visual swatch, EN and optional AR |
| Filament variant | ELEGOO PLA Black | Cost per kg, custom-print availability and optional calibrated preset override |

Expose only enabled combinations available for the selected printer and mapped to a published slicer configuration. A custom-print color mapping references an existing swatch. Archived swatches disappear from option responses. Staff add missing UI colors such as Grey or Sky Blue on the shared Colors page, then enable them for the relevant materials. Disabling a filament or color removes it from future option responses. Price updates create a new commercial revision. Changes in density, flow or temperature also change the manufacturing configuration. Stock reservation by grams is outside the initial release.

Catalog product combinations remain owned by `icaCatalog`. Custom printing reads swatches and never writes catalog region assignments.

### M04 · Customer printing options

Provide the current customer-facing set, filtered by published mappings:

| Choice | Current UI values | Publication rule |
|---|---|---|
| Material | PLA, PETG, ABS, TPU | Hidden until a validated mapping exists for the selected printer |
| Color | Enabled `ica_color_swatch` records mapped to that material | Hidden when archived, unmapped or unavailable |
| Quality | Draft 0.28 mm, Standard 0.20 mm, High 0.16 mm, Fine 0.12 mm | Hidden until mapped to an approved process preset |
| Infill | 10–100, step 5, default 20 | Only published values are returned |
| Quantity and supports | Positive integer quantity and the approved support policy | Server-enforced bounds |

Translate customer-friendly names such as Standard to an approved process preset per machine and nozzle. Keep advanced hardware settings under operator control. Return public labels, stable IDs, the current upload limit, compatible selections, printable dimensions and a revision identifier. Reject stale selections with a refresh instruction. Validate again at quote creation. Interpret STL coordinates as millimeters and show dimensions for confirmation. Do not assume preview rotation changes manufacturing orientation. Persist any supported transform explicitly.

The first live mapping may be narrower than the full UI set. Unpublished materials, qualities, infill values and colors stay hidden rather than showing mock choices.

### M05 · Slicer management

Medusa owns the catalog of selectable configurations. The Rust worker inventories actual installed assets and resolves the manufacturing data.

| Component | Responsibilities |
|---|---|
| Engine registry | Track provider ID, release, banner, executable digest, platform, enabled state and worker readiness |
| Profile registry | Group machine, filament and process definitions under their engine, vendor and family. Retain source and resolved versions. |
| Catalog synchronization | Import a complete validated revision idempotently. Stage additions, changes and missing profiles for review. Keep last good catalog if import fails. |
| Profile mapping | Map printer + nozzle + filament variant + quality to compatible versions. Restrict override fields and ranges, including allowed infill values. |
| Versioning | Bind the resolved parent chain, content hashes, resolver version, approved overrides and engine digest into a reproducible identity. |
| Validation | Require successful resolution, compatibility checks and test slicing before publication. Record diagnostics and who published the change. |

#### Lifecycle of an admin change

1. A worker inventories built-in assets on startup, upgrade or a requested refresh. It publishes a versioned manifest through Redis. For large catalogs, use a private immutable manifest plus checksum.
2. Medusa validates the schema and hashes, stages the complete catalog and shows differences. An incomplete scan cannot delete live mappings.
3. Staff select a printer, nozzle, allowed filaments, mapped catalog colors and quality mappings. The admin filters out incompatible profiles and previews changed values.
4. A validation job slices an approved fixture. Review time, mass, warnings, effective nozzle and profile details.
5. Publish atomically and update the options revision. Retain old versions and mappings for existing offers and production. Restore the previous revision if the new one fails.

Built-in raw JSON lives in the pinned worker image. Persist normalized metadata and immutable snapshots or durable references in PostgreSQL. Retain recoverable profile bundles for ordered jobs. If custom JSON import is enabled, keep it private, validate its schema and reject external paths, scripts, command-bearing fields and unrestricted G-code overrides. Prefer a limited administrative override form in the MVP.

### M06 · Processing jobs

| Type | Result | Trigger |
|---|---|---|
| `ANALYZE_MODEL` | Hash, dimensions, topology, warnings | Upload completion |
| `SLICE_MODEL` | Estimated seconds, grams, effective settings | Valid uncached quote |
| `SYNC_PROFILES` | Validated engine and profile catalog | Startup, change or refresh |
| `VALIDATE_PROFILE` | Fixture output and validation diagnostics | Draft mapping test |

Create business state and an outbox row together. A dispatcher publishes the event and records delivery. A duplicate is possible after interruption. Workers use consumer groups and publish the result before acknowledging the job. Medusa commits the result exactly once per job generation before acknowledging that event. A unique job key prevents a second price or order from replays.

Use `printing.jobs.analysis`, `printing.jobs.slicing`, `printing.jobs.profiles`, `printing.results` and `printing.dead-letter`. Protect incompatible engine revisions with separate routing or capability checks. Reclaim abandoned messages after a lease expires. Heartbeat long slices. Reject stale results by attempt generation. Retry transient storage or transport errors with bounded backoff. Invalid input, missing compatibility and unsupported geometry require corrective action. Reconcile overdue PostgreSQL jobs even if Redis loses messages.

Printing dispatch requires a real Redis server. Do not silently fall back to an in-memory or fake Redis instance.

### M07 · Pricing

The price service is deterministic, uses decimals and takes a versioned cost policy plus physical estimates. Never expose acquisition costs, margins or internal diagnostics through the storefront. Store and display amounts in major EGP units.

| Component | Calculation |
|---|---|
| Material | grams × EGP per kg ÷ 1,000 |
| Machine | estimated printer seconds ÷ 3,600 × hourly rate |
| Electricity | hours × kW × EGP per kWh, only if excluded from machine rate |
| Labor and packaging | Explicit per-copy or per-setup charges |
| Failure allowance | Configurable cost uplift on the defined eligible cost base |
| Selling price | Adjusted cost ÷ (1 − gross margin fraction) |
| Quantity policy | Apply an approved tier, price floor and rounding rule |
| Snapshot | Capture inputs, intermediate amounts, rule version and final amount |

For the MVP, one quote covers one design and quantity. Define setup charges once per quoted design. A true once-per-cart fee needs a separate cart allocation rule. Start with independent copies, no batch nesting. Restrict margin to [0, 1), quantities to positive integers and costs to nonnegative decimals. Apply taxes and the arranged shipping option through the store's configured commerce policy. Custom-print lines do not receive promotions in the first release. Currency is always `egp`.

**Illustrative one-copy calculation.** At 85 g × 800 EGP/kg, four printer hours × 15 EGP/hour, 20 EGP labor and 10 EGP packaging, cost is 158 EGP. A 10% uplift gives 173.80 EGP. A 30% gross margin gives 248.2857 EGP before rounding. Rounding upward to 5 EGP yields **250 EGP**. These values are test data only.

For multiple copies, compute the group target, divide by quantity and round unit price upward to the supported increment. Persist the actual total as unit price × quantity and show the same amount at checkout. Record any rounding difference. Validate currency precision against the installed Medusa major-unit convention used by this store.

### M08 · Quotations

A quote binds an owner, one file for MVP, configuration, estimates, quantity, currency `egp`, price revision and expiry. The database can support multiple items later. Generate a new revision when specifications change. Ignore late results for superseded revisions. Quote status, expiry and error copy must be available in English and Arabic.

```mermaid
stateDiagram-v2
    [*] --> Validating
    Validating --> Rejected
    Validating --> Processing
    Processing --> ManualReview
    ManualReview --> Processing
    ManualReview --> Rejected
    Processing --> Failed
    Processing --> Pricing
    Pricing --> Ready
    Ready --> Discarded
    Ready --> Expired
    Ready --> InCart
    InCart --> Expired
    InCart --> Ordered
    Ordered --> [*]
```

Start the proposed 24-hour validity window when pricing completes. A manual review includes a reason, operator, resolution and audit trail. Never present a zero estimate as a free product. On expiration, reprice using current commercial rules and reuse physical results only when their complete cache key still matches. Require acceptance of changed totals.

### M09 · Cart and M10 · orders

- Register a dedicated internal shippable variant compatible with the Egypt region, EGP, sales channel and fulfillment settings. Hide it from catalog listing, search and ordinary add-to-cart. Guard every mutation path.
- Accept only quote and cart identifiers on the custom route. Verify owner, state, expiry, quantity, currency and cart status. Supply trusted unit price through a Medusa workflow. Distinct quotes must remain separate even for the same variant.
- Idempotent acceptance links a quote to one cart line in the normal Medusa cart. Remove the mock cart, mock cart dropdown counts and mock checkout totals when this path is enabled. Keep only safe references and display labels in line metadata. Enforce integrity using server records. Block ordinary quantity or price edits unless routed through requoting.
- Revalidate before COD cart completion on the existing ICA checkout path. Check Egypt, EGP, phone/WhatsApp, `Shipping arranged upon confirmation`, `pp_system_default`, quote binding, file availability, price, quantity, promotion exclusion and expiry. There is no online payment authorization or card-retry flow in this store. Show a requote action on expiry. Resolve holds if checkout fails.
- Persist a durable custom-print order-line snapshot including original file ID, checksum, settings, versioned profiles, estimates and commercial amounts. Protect the file before asynchronous subscriber work. Reconcile delayed events by order line ID. Do not write catalog `ica_manufacturing_revision` rows for customer uploads.
- Staff inspect specs and request short-lived authorized downloads. Cancellation follows the normal store process and retention policy. No automatic printer connection is required. Mixed carts of catalog products and custom prints use the same COD checkout.

### M11 · Lifecycle

Schedule abandoned upload cleanup, quote expiry, stale job recovery, outbox replay, cache eviction, worker heartbeat checks, profile refresh and retention review. Use bounded batches and safe retries. Mark a file for deletion, recheck holds under a lock, then remove the object and record the outcome. Reconcile orphaned private objects and DB records. Default to retention on an ambiguous order reference.

## 5. Rust worker internals

| ID | Module | Inputs, output and failure handling |
|---|---|---|
| W01 | Consumer | Validate schema, job lease and engine capability. Limit concurrency, drain on shutdown and reclaim abandoned work. |
| W02 | Storage | Fetch only authorized immutable objects into a private per-attempt directory. Stream with byte limits, hash on read and reject mismatches. Read only `custom-printing/...` keys for customer jobs. |
| W03 | STL validator | Detect ASCII and binary using structure. Check lengths, counts, finite coordinates, faces and nonempty bounds. Reject corruption before expensive operations. |
| W04 | Geometry | Compute bounding box in mm, area, triangle count, connectivity and watertightness. Report unreliable volume as unknown. Separate warnings from blocking failures. |
| W05 | Profiles | Index by engine, category and profile name. Resolve parents recursively, detect missing parents, cycles and duplicates. Retain effective settings and provenance. |
| W06 | Builder | Merge from base to child with verified field semantics. Apply approved settings, validate nozzle, density, quality, infill and supports. Write standalone JSON files. |
| W07 | Adapter | Use Tokio subprocess arguments, a fixed executable and a job-local working directory. Cap logs, time and processes. Terminate descendants on timeout. |
| W08 | Parser | Inspect exit status, result JSON, expected plate count, G-code headers and effective settings. Normalize units. Return structured warnings and error codes. |
| W09 | Publisher | Deliver a schema-versioned result with job ID and attempt. Retry publication safely without charging or ordering. |
| W10 | Resource manager | Enforce temporary space and concurrency budgets, clean up on all paths, sweep abandoned directories, report health and duration. |

The Rust worker does not require direct business database access or a public REST endpoint. Suggested crates include Tokio, redis, aws-sdk-s3, serde, serde_json, stl_io, tempfile, sha2, thiserror and tracing. Confirm feature flags and lock versions during implementation. Local development storage may use a private filesystem adapter with the same digest checks.

### Execution contract

Create a unique directory per job with `model.stl`, `machine.json`, `process.json`, `filament.json` and an empty `output/`. Use the extracted AppRun and fully resolved files. This shell equivalent is for operator reproduction only.

```bash
env -u DISPLAY /opt/elegoo/AppRun \
  --slice 0 \
  --load-settings "machine.json;process.json" \
  --load-filaments "filament.json" \
  --outputdir "$PWD/output" "$PWD/model.stl"
```

The semicolon belongs inside a single CLI argument. The adapter passes each argument separately with no shell. Read `result.json` and `plate_1.gcode`. The JSON field `sliced_time` is server computation time. Read `estimated printing time (normal mode)` and `total filament used [g]` from G-code for CC2. Parse days, hours, minutes and seconds. Do not sum total and per-filament rows. Reject missing, nonfinite or nonpositive measurements and unexpected plates. Keep only estimates, diagnostics and reproducibility data. Delete temporary G-code.

### Message examples

Use JSON Schema 2020-12 for both runtimes. Illustrative IDs below stand for server-resolved values. Require a content digest and immutable configuration identity for every slice. An analysis job can establish the initial digest. The 15% infill below is the cube fixture, not the customer default.

```json
{
  "schema_version": 1,
  "type": "SLICE_MODEL",
  "job_id": "job_001",
  "attempt": 1,
  "file_id": "file_001",
  "storage_key": "custom-printing/file_001/model.stl",
  "file_sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "configuration_revision": "cc2_rev_01",
  "engine_release": "1.5.3.5",
  "machine_version": "cc2_04_v1",
  "filament_version": "pla_ecc2_v1",
  "process_version": "cc2_standard_020_v1",
  "overrides": {"infill_percent": 15},
  "orientation": "as_uploaded"
}
```

```json
{
  "schema_version": 1,
  "type": "SLICE_MODEL",
  "job_id": "job_001",
  "attempt": 1,
  "configuration_revision": "cc2_rev_01",
  "status": "completed",
  "estimates": {"printing_time_seconds": 637, "filament_weight_g": "4.01"},
  "processing": {"slicing_time_seconds": 1, "triangle_count": 12},
  "warnings": []
}
```

Use a disjoint failed-result schema with code, retryable flag and internal diagnostic reference. Match job, configuration and attempt before persistence. Pass immutable revision data through a versioned manifest accessible to the worker. Never accept arbitrary external URLs.

## 6. Cache rules

| Layer | Canonical key | Reuse |
|---|---|---|
| Analysis | Content digest, units, geometry transform and analyzer version | Reuse through quality and pricing changes |
| Slicing | Content, transform, engine digest, resolver version, resolved profile hashes and effective overrides including supports | Reuse through commercial changes |
| Price | Physical estimate, currency, quantity, variant cost and pricing revision | Optional. Prefer inexpensive fresh calculation initially. |

Deduplicate in-flight jobs under a database uniqueness constraint. Cache successful validated results only. Recheck authorization independently on every request. Use stable serialization and fixed units. A color-only change can reuse slicing when the physical settings are identical. Quantity can reuse it only for independent copies. Orientation, printer, nozzle, infill, material profile or process changes normally require a new slice. A new machine cost only changes pricing.

## 7. Storage and constraints

Reuse `ica_color_swatch` from `icaCatalog` instead of creating `print_color`. Use Medusa module links for core commerce integration and for the swatch reference. Keep database constraints inside `icaCustomPrinting`. Do not add cross-module foreign keys to core tables or to catalog manufacturing tables.

| Group | Tables and critical relationships |
|---|---|
| Files | `print_file` has unique object key under `custom-printing/...`, owner, digest, byte count, state, holds and expiry. `model_analysis` references a file and analyzer revision. |
| Equipment | `printer_model` → `printer` → `printer_material`. Unique shop code and enforced single active default. |
| Materials | `print_material` → `print_filament` → `print_filament_variant` linked to an `ica_color_swatch` ID. Unique filament/color combination per commercial SKU. |
| Options | `print_quality`, `print_infill_option`, `print_configuration`, `print_configuration_option` and a settings row for the current upload limit, allowed supports and quantity bounds. Seed qualities and infill from the current UI set, then publish only validated mappings. |
| Slicing | `slicer_engine` → `slicer_profile` → `slicer_profile_version`. `slicer_profile_mapping` ties exact versions to `slicer_configuration`. Published versions immutable. |
| Jobs | `processing_job`, `processing_outbox`, `slicing_result`. Index status, due time and lease. Unique event ID and validated result per key. |
| Pricing | `pricing_rule` → `pricing_rule_version` → `pricing_tier`. No overlapping tiers. Currency is `egp`. |
| Quotes | `print_quote` → `print_quote_item` references file, configuration, estimate, quantity and cost snapshot. Index owner, status and validity. |
| Orders | `print_order_item` links immutable snapshots to unique Medusa order line IDs. Retain historical records on profile retirement. Catalog order manufacturing revisions remain separate. |

```mermaid
erDiagram
    PRINTER_MODEL ||--o{ PRINTER : describes
    PRINTER ||--o{ SLICER_CONFIGURATION : uses
    SLICER_CONFIGURATION ||--o{ PROFILE_MAPPING : selects
    PROFILE_VERSION ||--o{ PROFILE_MAPPING : pins
    PRINT_FILE ||--o{ PROCESSING_JOB : requires
    PROCESSING_JOB ||--o| SLICING_RESULT : produces
    PRINT_QUOTE ||--|{ PRINT_QUOTE_ITEM : contains
    PRINT_FILE ||--o{ PRINT_QUOTE_ITEM : supplies
    SLICING_RESULT ||--o{ PRINT_QUOTE_ITEM : informs
    PRICING_RULE_VERSION ||--o{ PRINT_QUOTE : prices
    PRINT_QUOTE_ITEM ||--o| PRINT_ORDER_ITEM : becomes
    PRINT_FILAMENT_VARIANT }o--|| ICA_COLOR_SWATCH : uses
```

## 8. API surface

Paths follow the existing Medusa file-based routing scheme under `apps/backend/src/api`. Apply store access policy, scoped guest sessions, admin permissions, rate limits, Zod request schemas and structured errors. Mutation retries use scoped idempotency keys and reject reuse with changed bodies. Storefront callers use the Medusa JS SDK and publishable key. Admin callers use the Medusa JS SDK.

| Store method and path | Input and result |
|---|---|
| GET `/store/printing/options` | Published option IDs, compatible combinations, color swatches, upload limit, constraints, locale-aware labels and revision |
| POST `/store/printing/files` | Name and declared bytes → file ID, upload target, required headers and expiry |
| POST `/store/printing/files/:id/complete` | Verify object → 202 with analysis status |
| GET `/store/printing/files/:id` | Owned status, dimensions, review flags and safe errors |
| DELETE `/store/printing/files/:id` | Discard if unheld, otherwise return conflict |
| POST `/store/printing/quotes` | File ID, option revision, material, color swatch, quality, infill, quantity and allowed support choice → 202 or ready snapshot |
| GET `/store/printing/quotes/:id` | Status, customer-safe specifications, expiration and EGP amounts when ready |
| DELETE `/store/printing/quotes/:id` | Discard an eligible unaccepted quote |
| POST `/store/printing/quotes/:id/cart` | Owned cart ID → Medusa cart and custom line references |

Return 404 for inaccessible objects, 409 for stale revisions or expired offers, 413 for size violations, 422 for invalid combinations, 429 for quota exhaustion and 503 for temporary service unavailability. Return a stable error code and a safe recovery instruction that the storefront can show in English or Arabic.

### A01 · Medusa Admin

All paths below are relative to `/admin/printing`. Use authenticated list, detail and update endpoints with validation. Retire referenced records instead of destructive deletion. Audit operator, time and before/after revisions. Admin pages use `@medusajs/ui` and the Medusa JS SDK.

| Page | Routes and actions |
|---|---|
| Overview | `/overview` for queue age, failure counts, active defaults and pending reviews |
| Printers | `/printers`, `/printers/:id/default` for registration, maintenance and default selection |
| Materials, filaments and color mappings | `/materials`, `/filaments` for physical settings, variant costs, custom-print availability and mapped `ica_color_swatch` IDs. Color identity stays on the existing Colors page. |
| Options | `/options` for quality labels, supports, infill, quantity bounds and the configurable upload limit |
| Slicer management | `/slicers`, `/profiles`, `/profiles/sync`, `/profiles/validate`, `/mappings` and publish or restore actions |
| Pricing | `/pricing` for versioned rules, tiers, worked examples and approval |
| Quotations | `/quotes` for inspection, review decisions and history |
| Jobs | `/jobs` for diagnostics and safe retry of eligible failures |
| Settings | `/settings` for quotas, expiration, retention and feature flags |

**A02 · Order widget.** Inject a custom-print widget on `order.details` beside the existing catalog print-details and manufacturing widgets. For each custom order line show original display name, dimensions, machine, nozzle, material, localized color, layer height, infill, support policy, orientation, quantity, estimated grams and time per copy and total. Include selling price and a separately permissioned internal cost field. `GET /admin/printing/files/:id/download` must check the order relationship before issuing a short-lived download. Audit access without logging the URL or object key. Ordinary catalog orders keep the existing widgets and do not render an empty custom-print card. Customer uploads never appear in catalog manufacturing downloads.

### F01 · Existing storefront

Preserve the menu, upload experience, process explanation, FAQs, interactive model viewer, configuration sidebar and standard COD checkout. Replace mock options, mock quotes and the mock cart with typed clients in `apps/storefront/src/lib/data/`. Keep preview local, revoke unused object URLs and communicate model units. Read the upload limit and FAQ size copy from the server. Drive selectors from published options and shared catalog swatches. Make the custom-printing UI bilingual with the existing storefront locale shell. Debounce changes around 500 ms. Poll only the active revision with bounded backoff and stop on terminal states. Handle slow processing, manual review, invalid geometry, changed availability and expired offers. Disable purchase while stale. Restore an owned quote after refresh. Never send an amount to the cart.

## 9. Operations and release boundaries

- Limit worker concurrency to one initially, measure peak RAM, disk, CPU and latency, then set Docker budgets with headroom for checkout. Verify the production host architecture matches the pinned artifact.
- Run as non-root with a read-only application filesystem, bounded scratch storage, restricted networking and no Docker socket. Separate the credentialed worker environment from the slicer child. Prevent arbitrary network access from untrusted processing.
- Keep secrets outside Git. Redact signed URLs, object names and sensitive pricing. Monitor queue depth, oldest pending age, stale jobs, timeouts, process exits, rejected statistics, cache hit rate, storage cleanup and checkout failures.
- Back up database and retained profiles, test restoration and preserve order file access through rollback. Track license notices and review obligations for deployment, modifications or distribution.
- Add Redis and the worker to development, staging and production Compose when those phases land. Keep printing private. Current staging and production Compose files contain PostgreSQL only and must be extended before live quotes.
- Defer printer connectivity, automated production, scheduling, live telemetry, multi-engine operation, multicolor printing, mesh repair, AI pricing, advanced orientation optimization and retained G-code. Manual review is the fallback for uncertain printability.

## 10. Before enabling live sales

Confirm nozzle, actual profiles, support and orientation policy, published materials, mapped catalog colors, EGP costs, minimum, rounding, the configured upload limit, retention, COD checkout, Egypt shipping, phone/WhatsApp and EN/AR customer copy. Compare server results with desktop slices and measured prints. Establish acceptable error and resource thresholds with the operator. Keep quoting disabled for unvalidated mappings. Confirm that unpublished current-UI choices remain hidden and that custom-print lines stay excluded from promotions. See the plan for phased release and rollback.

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
