# ICA Prints | Product catalog implementation plan

**Launch goal** — A shop owner can publish a 3D-printed product in Medusa Admin, a customer can buy the exact color combination shown in English or Arabic, and the print team can see how to make the ordered item.

## Scope and locked-in launch decisions

- Keep fixed dimensions and filament material on the product. Remove size selection and size guides from ICA product pages.
- Sell each predefined color combination as one variant with its own SKU, price, gallery and availability. A solid color uses the same model. Quantity stays separate.
- A product with one combination shows its colors without asking the customer to choose. With several combinations, show one selectable swatch per combination.
- **Market & currency**: **Egypt (`eg`) ONLY** and **`EGP` ONLY** — no multi-region or multi-currency selectors anywhere in the storefront or admin (remove/lock any country/region/currency switcher to Egypt / EGP only).
- **Languages & direction**: **English default** (`en`, `ltr`) with full **Arabic** (`ar`, `rtl`) support across storefront UI and catalog content (Arabic fields on products, colors, combinations and regions are optional and fall back to English so publishing is never blocked). Leverage Medusa v2.23.2's built-in `@medusajs/translation` module (`.translatable()` on custom models + `x-medusa-locale` header already sent by the storefront SDK).
- **Payment & shipping (contact-first MVP)**:
  - **Cash on Delivery (COD) ONLY** — remove all other payment options/providers everywhere. Use Medusa's manual payment provider (`pp_system_default`) as the sole payment method, labeled as **Cash on Delivery (COD)** (EN & AR).
  - Shipping is arranged separately with the customer after ordering. Use a single `0 EGP` shipping option labeled **Shipping arranged upon confirmation** so checkout completes cleanly while clearly communicating that shipping cost and delivery timing are arranged directly.
  - Require a **Phone / WhatsApp number** at checkout so staff can contact every customer; make postal code optional for Egypt addresses.
  - Manage orders directly in Medusa Admin (no automated email service required for v1).
- **Catalog state & fixtures**: Environment is dev-only with no production catalog to migrate. Production launches with **empty categories and empty products** (added by the shop owner in Admin). Reference fixtures (Vase, Panda, Organizer) live strictly in development/test scripts.
- **Out of scope for this release**: Customer STL uploads (`/custom-printing`), independent component choices, live recoloring, automated filament inventory and online payment gateways.
- **Hosting target**: AWS EC2 (running `apps/backend`, `apps/storefront` and PostgreSQL, with local file storage for product photos in v1, swappable to S3/R2 later).
- Deliver Phases 1–7 for launch. Phase 8 adds private production tools. Complete each phase with a small reviewable change, tests, and a record of any migrations or configuration changes.

## Reference products for development

Use these fictional fixtures in development and staging only (defined in `apps/backend/src/lib/ica-reference-fixtures.ts`).

| Product | Combination and placement | Price | Availability |
|---|---|---:|---|
| Vase | Entire object in blue | 250 EGP | Ready to ship, 2 units |
| Panda | White body, black ears and eyes | 350 EGP | Made to order, 2–4 business days |
| Organizer | Midnight Gold — black body, gold drawer, black handle | 450 EGP | Made to order, 1–3 business days |
| Organizer | Arctic — white body, blue drawer, white handle | 400 EGP | Ready to ship, 1 unit |
| Organizer | Monochrome — black body, white drawer, black handle | 400 EGP | Production paused |

The organizer has three variants. Midnight Gold has three regions and two distinct colors. The swatch shows two segments, while the order retains all three assignments.

## Phase 1 — Audit the starter and establish a baseline

- [x] Identify the backend, admin extensions, storefront, lockfile, package manager and installed Medusa and Next.js versions. Record actual commands for development, tests and builds.
- [x] Trace one existing product from admin creation through Store API, variant selection, cart, checkout and admin order view. Record where size is assumed, including mobile controls, filters, seed data and order summaries.
- [x] Check native support for dimensions, units, variant images, pricing, inventory, metadata, translations, admin extensions and order snapshots. Map the proposed fields below to actual repository locations.
- [x] Confirm Egypt region, EGP pricing, contact-first Cash/manual-shipping checkout approach and bilingual EN/AR (RTL) requirements. Capture baseline lint/test results.
- [ ] Start local Docker stack (`compose.dev.yaml`), complete a baseline test order against the running stack, and capture desktop/mobile baseline screenshots.
- [x] Confirm database is dev-only with no real products or orders to migrate; production starts with empty categories and empty products.

### Phase 1 Baseline Audit Summary

**Workspace & Versions**
- Monorepo: Turborepo `2.0.14`, `pnpm@10.11.1` (`pnpm-lock.yaml`), Node `>=22.23.4` (host `v24.18.0`), Docker dev stack via `compose.dev.yaml`.
- Backend (`apps/backend`, `@dtc/backend`): `@medusajs/medusa@2.23.2`, `@medusajs/framework@2.23.2`, `@medusajs/admin-sdk@2.23.2`, `@medusajs/ui@4.3.0`, `@medusajs/translation@2.23.2` (enabled by default), `@medusajs/search-postgres@2.23.2`, `zod@4.6.7`.
- Storefront (`apps/storefront`, `@dtc/storefront`): `next@16.5.1`, `react@19.3.1`, `@medusajs/js-sdk@2.23.2`, `@medusajs/types@2.23.2`, `tailwindcss@3.0.23`, `react-instantsearch@7.46.0`.

**Verified Commands**
- Dev (Docker): `docker compose -f compose.dev.yaml up -d` (backend `:9000`, admin `:9000/app`, storefront `:8000`)
- Dev (host): `pnpm run backend:dev`, `pnpm run storefront:dev`
- Build: `pnpm run build`
- Lint: `cd apps/backend && pnpm run lint` (**PASS**, 0 issues; use `XDG_CONFIG_HOME=/tmp/.config` in restricted environments); `cd apps/storefront && pnpm run lint` (**pre-existing FAIL**: 12 errors in `src/lib/data/cart.ts` and starter files, 26 React 19 hook warnings).
- Backend tests: `cd apps/backend && pnpm run test:unit`, `test:integration:modules`, `test:integration:http` (starter shipped with 0 test files; Phase 1 adds the first unit test suite for reference fixtures).

**Where Size, Apparel & Non-Egypt Defaults Are Currently Assumed**
- `apps/backend/src/migration-scripts/initial-data-seed.ts`: seeds Europe (`eur`/`usd`, `gb/de/dk/se/fr/es/it`), Copenhagen warehouse, `Shirts`/`Sweatshirts`/`Pants`/`Merch` categories, shared `Size` + `Color` options, and 4 apparel products.
- `apps/backend/src/scripts/seed-demo-products.ts`: requires shared `Size` option and generates 50 fashion demo products.
- `apps/backend/src/search/helpers/pricing.ts` & `apps/storefront/src/lib/search-client.ts`: `PRICE_CURRENCIES` / `SEARCH_PRICE_CURRENCIES` hardcoded to `["eur", "usd"]` (missing `"egp"`).
- `apps/storefront/src/modules/products/components/product-actions/index.tsx`: preselects first in-stock variant (`getDefaultVariant`), hardcodes `quantity = 1` hidden input, renders generic `OptionSelect`.
- `apps/storefront/src/modules/products/components/product-actions/mobile-actions.tsx`: renders `OptionSelect` in bottom modal and `Object.values(options).join(" / ")`.
- `apps/storefront/src/modules/products/components/image-gallery/variant-image-gallery.tsx`: falls back to all `product.images` when a variant has no explicit images (risks showing another combination's photos).
- `apps/storefront/src/modules/products/components/product-tabs/index.tsx`: displays raw `length/width/height` without mm→cm conversion, prints `"-"` for empty fields, and contains apparel copy (`"Is the fit not quite right?"`).
- `apps/storefront/src/modules/store/components/store-refinements/*`: flat product-level `option_values` (`Size:M`) via InstantSearch.
- `apps/storefront/src/modules/cart/components/item/index.tsx`: hardcodes `maxQtyFromInventory = 10` (with duplicate `<option value={1}>`).
- `apps/storefront/src/modules/checkout/components/shipping-address/index.tsx`: `Phone` is optional, `Postal code` is required.
- `apps/storefront/src/modules/checkout/components/payment/index.tsx` & `apps/storefront/src/lib/constants.tsx`: `pp_system_default` labeled `"Manual Payment"` with `"Another step will appear"` text.
- `apps/storefront/src/app/layout.tsx`: hardcodes `<html lang="en">` without `dir` switching for Arabic RTL.

**Native Support & Field Mapping (Verified Against `@medusajs/*@2.23.2`)**
- **Native Product fields**: `title`, `subtitle`, `description`, `handle`, `thumbnail`, `images`, `categories`, `collection`, `tags`, `material`, `weight` (grams). Native `length`/`width`/`height` exist on `Product` and `InventoryItem` — store printed object dimensions (mm) and print specs in our custom module so native shipping fields remain clean if carrier box dimensions are needed later.
- **Native Variant images**: `ProductVariantProductImage` (`variants.images`) automatically returns a variant's explicitly assigned images plus product images assigned to *no* variant (general/neutral photos). Updating `VariantImageGallery` to use `variant.images` directly (and only unassigned/neutral images before selection) prevents leaking another combination's photo.
- **Native Pricing & Inventory**: `ProductVariant` prices are stored as-is in major units (`250` = 250 EGP, never multiplied by 100). Ready-to-ship uses `manage_inventory: true, allow_backorder: false` with stock levels; active made-to-order uses `manage_inventory: true, allow_backorder: true` (or `manage_inventory: false`, standardized in Phase 2).
- **Native Translations (`@medusajs/translation`)**: Enabled by default; supports `Product`, `ProductVariant`, `ProductCategory`, `ProductOption`, `ProductOptionValue` and custom DML `.translatable()` fields. Storefront SDK already forwards `x-medusa-locale`.
- **Native Admin Extensions (`@medusajs/admin-sdk`)**: Supports custom sidebar UI routes (`src/admin/routes/**/page.tsx`) and widgets (`src/admin/widgets/*.tsx`, using unsuffixed zones like `product.details` and `order.details` since v2.17.2 Layout Composer).
- **Order Line Snapshots**: `OrderLineItem` (`ordli_`) preserves `metadata` and basic variant snapshot fields; server-side workflow hooks on cart/checkout workflows will populate and lock the immutable ICA print configuration snapshot on `metadata`.

**Exit test** — Complete a baseline test order once Docker is started and confirm the affected files, extension points and outstanding setup issues above.

## Phase 2 — Define the catalog and availability rules

Build a dedicated custom Medusa module (`icaCatalog`, camelCase) with relational models linked to `Product` and `ProductVariant` via `defineLink`, rather than relying on untyped `metadata` JSON. Mark customer-facing names/descriptions `.translatable()` for EN/AR support.

| Owner | Storage | Required data | Optional data |
|---|---|---|---|
| Product | Native `Product` + linked `ProductPrintSpec` | Name, description, category, thumbnail, material, printed length/width/height in mm, weight in g | Subtitle, collection, tags, finish, care, contents, assembly, piece count, intended use (translatable EN/AR) |
| Color registry | Custom model `ColorSwatch` (`icaCatalog`) | Stable ID, display name (EN + optional AR), filter family, hex or swatch image, archived flag | Finish, fallback hex |
| Variant | Native `ProductVariant` (option `Color`) + linked `VariantPrintConfig` & `VariantRegionAssignment` | Unique SKU, combination name (EN + optional AR), EGP price, ordered region name (EN + optional AR) and `ColorSwatch` references | Native variant image assignments, fulfillment overrides |
| Fulfillment | `ProductPrintSpec` (defaults) + `VariantPrintConfig` (overrides) | Product default mode (`ready_to_ship` / `made_to_order`), active/paused status, min & max business days for made-to-order | Variant-specific mode, timing, pause status, optional max MTO quantity threshold |
| Order line | Immutable server-written `metadata.ica_print_snapshot` on `LineItem` / `OrderLineItem` | Purchased variant ID, SKU, combination name (EN/AR), ordered region names and resolved colors (ID, name EN/AR, hex), applicable preparation estimate | Selected matching thumbnail |

- [x] Configure Egypt (`eg`) region with `EGP` currency, `pp_system_default` payment provider, and single `0 EGP` "Shipping arranged upon confirmation" shipping option; keep production seed free of demo categories and demo products. (`apps/backend/src/scripts/setup-egypt-store.ts`)
- [x] Add `"egp"` to backend `PRICE_CURRENCIES` and storefront `SEARCH_PRICE_CURRENCIES`.
- [x] Use one product option called `Color` whose value is the combination name. Store ordered region assignments in `icaCatalog` linked to `ProductVariant`, resolving color IDs through `ColorSwatch`.
- [x] Require positive measurements, unique region names per variant, valid non-archived color references (on new assignments) and at least one assignment. Allow repeated colors on different regions. Require consistent region sets across combinations of the same design.
- [x] Keep printed dimensions in mm and display cm in length × width × height order. Keep printed measurements in `ProductPrintSpec` separate from native shipping box fields.
- [x] Resolve variant overrides before product defaults. A paused variant is always blocked. Ready-to-ship quantities must fit available stock (`manage_inventory: true, allow_backorder: false`). Active made-to-order variants may sell with zero finished stock (`manage_inventory: true, allow_backorder: true`). Require a valid preparation range with `min <= max`.
- [x] Enforce publication, edit and purchase rules on the server via Medusa workflow hooks (`createProductsWorkflow`, `updateProductsWorkflow`, `updateProductVariantsWorkflow`, `addToCartWorkflow`, `updateLineItemInCartWorkflow`, `completeCartWorkflow`) so rules protect every entry point (PDP, cart, `/buy/[items]`, UCP).
- [x] Return only public fields needed by listing and detail views. Add a repeatable dev-only fixture seed script (`medusa exec`) for the Vase, Panda and Organizer fixtures. (`apps/backend/src/scripts/seed-ica-reference-fixtures.ts`)

**Exit test (Passed)** — Verified by unit tests (`src/lib/__tests__/ica-catalog-rules.unit.spec.ts`), module integration tests (`src/modules/ica-catalog/__tests__/service.spec.ts`), and HTTP integration tests (`integration-tests/http/ica-catalog.spec.ts`): all reference variants round-trip through the API; invalid colors, duplicate regions, inconsistent region sets, and deleting referenced colors fail validation; zero-stock made-to-order purchases complete checkout while paused and depleted stocked variants are rejected.

## Phase 3 — Make the catalog manageable in Medusa Admin

Use Medusa Admin's supported extension points (`@medusajs/admin-sdk` UI routes + widgets) rather than replacing core Create Product drawers.

- [x] Add a **`Colors`** Admin UI route (`src/admin/routes/colors/page.tsx`, `/app/colors`) with name (EN + optional AR), filter family, finish, hex and optional texture image. Show how many variants reference each color, prevent deletion of referenced colors, and allow archiving for future use.
- [x] Add **Product Detail widgets** (`zone: "product.details"`) for:
  - Physical specifications (mm dimensions, grams, material, finish, care, contents, assembly, piece count, intended use — EN + optional AR) and default fulfillment settings.
  - A unified **Combinations & Region Colors** manager: name a combination, add or reorder regions, assign colors from the registry, preview the deduplicated swatch, manage variant images, set SKU, EGP price and availability/pause overrides, and duplicate a combination with a new SKU.
- [x] Allow incomplete drafts. Enforce validation on publication and on edits to published products via backend workflow hooks (preventing bypass via Medusa's native Publish button). Show field-level errors and preserve unsaved input on failure.
- [x] Include a short description helper template covering use, what fits, dimensions, material, contents and care, plus photo guidance (clean thumbnail, neutral/shared photos vs. combination-specific photos).

**Exit test** — A shop owner can create all three reference products without editing JSON, change Arctic pricing, pause one combination, reload the editor and verify the saved values in the Store API. *(Verified via `apps/backend/integration-tests/http/ica-admin-catalog.spec.ts` + `medusa build` frontend/backend bundle.)*

## Phase 4 — Build the product details page and bilingual RTL shell

- [x] Add English (default, `ltr`) and Arabic (`ar`, `rtl`) locale switching in the storefront shell (`<html lang dir>`), logical CSS spacing (`start`/`end` where needed), and bilingual UI dictionary for navigation, PDP, catalog, cart and checkout. Lock storefront to Egypt (`eg`) / `EGP` only (no multi-region or multi-currency selector).
- [x] Replace size controls with a shared color swatch component. Render solid, segmented or textured swatches. Deduplicate colors for display only. Provide a readable name (localized EN/AR), keyboard selection, visible focus and an unavailable/paused state.
- [x] Show the only combination automatically. For multiple purchasable options, require a choice unless a valid `?v_id=` link is supplied (showing `"From X EGP"` and neutral product photos until chosen). If none are available, disable purchase and explain why.
- [x] Add a PDP quantity selector capped by available stock (for ready-to-ship) or configured MTO limit.
- [x] Synchronize gallery, price, selected combination, region breakdown, stock, preparation estimate and quantity limits. Use Medusa's unassigned/neutral product photos when variant photos are missing; never show another combination's photo.
- [x] Place dimensions (in cm), material and preparation time near Add to Cart. Below it, show description, specifications, contents, care, expected layer lines/heat care notes, and contact-first shipping & cash payment info. Hide empty rows.
- [x] Update `MobileActions` to share the same swatch, quantity and selection state. Keep preparation estimate separate from shipping arrangement copy.

**Exit test** — Switch Midnight Gold to Arctic on mobile and desktop in both English and Arabic (RTL). Price changes from 450 to 400 EGP, the gallery changes without leaking another variant's photo, quantity is capped at one and the cart receives Arctic's ID. The panda shows both colors without a selector.

## Phase 5 — Update catalog cards and filters

- [ ] Build a custom Store catalog/filter endpoint (`GET /store/ica-catalog/products`) querying `icaCatalog` + `Product`/`ProductVariant` relations so all active variant conditions (color family, multicolor, availability, price) are evaluated against the **same** purchasable variant before paginating distinct products.
- [ ] Show thumbnail, name, EGP price, swatches and availability on product cards. Use the lowest purchasable price with "From" (EN/AR) when prices differ. Show Sold out / Unavailable when no combination can be purchased.
- [ ] Link each swatch to its matching variant (`?v_id=`). Allow quick add only with an unambiguous purchasable selection.
- [ ] Add category, price, color family, multicolor and availability filters. Support newest and price sorting. Preserve filters in the URL. Define multicolor as two or more distinct assigned color IDs.
- [ ] Remove fashion-specific content and keep category navigation driven purely by categories created in Admin (gracefully handling empty categories/products).
- [ ] Add a Medusa event subscriber calling a secret-protected Next.js `/api/revalidate` endpoint on product, variant, inventory, translation and color changes so edits appear immediately.

**Exit test** — Black finds the panda and organizer. Black plus ready-to-ship excludes the organizer because Arctic lacks black. Blue plus multicolor finds Arctic and excludes the vase. Verify the same results across pages and after stock depletion.

## Phase 6 — Preserve customer choices through fulfillment (Cash on Delivery & direct shipping)

- [ ] Update checkout for contact-first Egypt-only (`eg`, `EGP`) orders:
  - Lock country/region to Egypt (`eg`) and currency to `EGP` only (remove any region/currency selectors).
  - Require Phone / WhatsApp number; make postal code optional.
  - Auto-select or clearly display the single `0 EGP` **Shipping arranged upon confirmation** option.
  - Remove all other payment options and make **Cash on Delivery (COD)** (`pp_system_default`) the sole payment method, removing card/placeholder copy (`"Another step will appear"`).
- [ ] Fix cart item quantity selector to use real available stock/MTO limits instead of hardcoded `10`.
- [ ] Show combination name, ordered region colors, matching thumbnail, quantity, EGP price and preparation time in cart, checkout, confirmation, customer history and an Admin Order widget (`zone: "order.details"`).
- [ ] Keep different variants on separate lines. Re-validate stock, price and paused/availability rules on the server before checkout completion. Explain changes clearly and allow reselection without losing unrelated items.
- [ ] Capture the immutable `ica_print_snapshot` from trusted server data at checkout/order placement. Always render historical orders from the saved snapshot even if staff rename colors or edit products later.
- [ ] For mixed carts (ready-to-ship + made-to-order), display the longest preparation window and note that shipping is arranged once all items are ready. For large MTO quantities above threshold, show that timing will be confirmed when contacted.

**Exit test** — Buy both organizer variants in one Cash test order with a phone number. Confirm two lines totaling 850 EGP (0 EGP shipping placeholder, arranged separately). Rename Gold afterward and verify the original order in both Storefront and Admin still says Gold. Confirm a second purchase of depleted Arctic fails.

## Phase 7 — Validate and launch on EC2

- [ ] Run unit tests for color grouping, measurement conversion, availability rules and bilingual fallback. Run integration tests for publication validation, cross-variant filtering, stock changes and immutable order snapshots.
- [ ] Run end-to-end purchases for all reference products in English and Arabic (RTL), including keyboard-only selection, mobile layout, missing variant images, invalid `?v_id=` links, two buyers competing for the last unit and a pause during checkout.
- [ ] Prepare EC2 deployment config (Docker Compose / Nginx or Caddy with HTTPS, PostgreSQL backups, persistent uploads volume for product photos, `.env.template` updates, CORS and revalidation secret).
- [ ] Deploy with an **empty** production catalog (no demo products, no reference fixtures, no seeded apparel categories). Verify shop owner can add categories, colors and real products in Admin.
- [ ] Smoke-test one controlled Cash order on production, verify the Admin order print breakdown, then cancel/archive the test order.

**Launch gate** — Staff can publish, sell and fulfill a single-color item and a multicolor item in English and Arabic without code changes. No size control remains on ICA products. Every order identifies the exact combination to print and the customer's phone/WhatsApp to arrange cash payment and delivery.

## Phase 8 — Add private manufacturing tools after launch

- [ ] Create an admin-only manufacturing record with design version, private STL object key, print duration, per-filament grams and cost, total production cost and notes. Allow variant overrides.
- [ ] Store STL files in private Cloudflare R2 storage. Authorize upload and download through the backend using short-lived access. Keep production files, storage keys, costs and notes out of public metadata and storefront responses.
- [ ] Add an admin order action to retrieve the correct design revision and color breakdown. Preserve old revisions for open orders.

**Exit test** — Authorized staff can download the correct revision. Anonymous and customer requests fail. Public catalog responses contain no private manufacturing fields.

## Suggested first pull request

Complete Phase 1 (this audit + updated plan + dev-only reference fixture harness in `apps/backend/src/lib/ica-reference-fixtures.ts` with unit tests). Keep visual changes for Phase 4 so the product page can be tested against real saved combinations.
