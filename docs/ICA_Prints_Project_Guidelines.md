# ICA Prints | Project guidelines

**Current source of truth · 25 December 2026**

Read this file before planning or implementing any ICA Prints work. It records the store targets, locked product rules, engineering conventions and current build state.

If a historical plan, starter README or generic Medusa default conflicts with this file, this file wins. Update this file when the shop owner locks a new decision.

## 1. How to use this file

1. Read [AGENTS.md](../AGENTS.md) for repository layout, commands and Medusa conventions.
2. Read this file for ICA product rules and targets.
3. Read the feature plan that matches the work:
   - Catalog and fulfillment: [ICA_Prints_Product_Implementation_Plan.md](ICA_Prints_Product_Implementation_Plan.md)
   - Custom-print architecture: [ICA_Prints_Custom_Printing_Architecture.md](ICA_Prints_Custom_Printing_Architecture.md)
   - Custom-print delivery: [ICA_Prints_Custom_Printing_Cursor_Plan.md](ICA_Prints_Custom_Printing_Cursor_Plan.md)
   - Local Docker: [LOCAL_DOCKER_SETUP.md](LOCAL_DOCKER_SETUP.md)
4. Inspect the current code before changing behavior. Historical plans may still contain unchecked boxes even after the work landed.

Do not rewrite historical plan files unless the user asks. Record new locked decisions here.

## 2. Product targets

ICA Prints is an Egypt-only shop for 3D-printed products.

The catalog goal is: a shop owner can publish a printed product in Medusa Admin, a customer can buy the exact color combination shown in English or Arabic, and the print team can see how to make the ordered item.

The custom-print goal is: a customer can upload one STL, preview it, choose published print settings, receive a time-limited EGP quote, add that quote to the normal Medusa cart, and complete the same Cash on Delivery checkout. Staff later download the original STL and reproduce the selected settings in ELEGOO Slicer. Printing and fulfillment stay manual.

Orders are managed in Medusa Admin. Staff contact the customer by phone or WhatsApp to arrange cash payment and delivery.

## 3. Locked store rules

These rules apply to catalog products, custom prints, cart, checkout, Admin and future features.

| Topic | Rule |
|---|---|
| Market | Egypt (`eg`) only. No country or region selector in storefront or Admin. |
| Currency | EGP only. No currency selector. |
| Prices | Major units. `450` means 450 EGP. Never multiply or divide ICA prices by 100. |
| Payment | Cash on Delivery only. Sole provider: `pp_system_default`, labeled Cash on Delivery (COD) in English and Arabic. |
| Shipping | One `0 EGP` option named `Shipping arranged upon confirmation`. Delivery cost and timing are arranged after the order. |
| Contact | Phone / WhatsApp is required. Guest checkout stays allowed. Postal code is optional for Egypt addresses. |
| Languages | English default (`en`, `ltr`) and Arabic (`ar`, `rtl`). Arabic catalog fields are optional and fall back to English. |
| Catalog launch state | Production starts with empty categories and empty products. The shop owner adds real products in Admin. |
| Fixtures | Vase, Panda and Organizer are development and test fixtures only. |
| Email | No automated email service is required for v1. |
| Hosting | Linux VPS, not Vercel. Run backend, storefront and PostgreSQL. Custom printing later adds Redis and a Rust worker on a Linux Docker host. |
| Launch | Production launch stays deferred until the shop owner asks for it. Local development can continue. |

## 4. Catalog product rules

- Products have fixed dimensions and filament material. ICA product pages have no size selection and no size guides.
- Each predefined color combination is one variant with its own SKU, EGP price, gallery and availability.
- A solid-color product uses the same combination model. Quantity stays separate.
- One combination shows its colors with no selector. Several combinations show one selectable swatch per combination.
- Color identity lives in `ica_color_swatch`. Admin manages colors on the shared Colors page. Names are English plus optional Arabic.
- Ready-to-ship combinations sell only from available stock. Made-to-order combinations may sell with zero finished stock when active. Paused combinations cannot be purchased.
- Different variants stay on separate cart lines.
- Checkout writes an immutable `ica_print_snapshot` from trusted server data. Historical orders keep the purchased combination even if staff later rename colors or edit the product.
- Storefront gallery, price and availability follow the selected combination. A missing variant photo may use a neutral product photo. It must never show another combination's photo.
- Dimensions display in centimeters in length × width × height order. Printed measurements stay in the ICA catalog module, separate from native shipping box fields.

## 5. Privacy and manufacturing

- Catalog manufacturing files, object keys, production costs and notes stay private.
- Production catalog STL storage uses private Cloudflare R2. Development may use `apps/backend/private-manufacturing`.
- Catalog manufacturing object keys use the `manufacturing/` prefix.
- Medusa copies cart line `metadata` into order lines, and the storefront requests `*items.metadata`. Public metadata may hold customer-safe labels and the print snapshot. Private STL keys, hashes, costs and manufacturing notes stay in private Admin records.
- Customer custom-print uploads, when implemented, use a separate `custom-printing/` prefix and separate order records. They do not reuse catalog `ica_manufacturing_revision` rows.
- Admin downloads require authentication. Customer and anonymous requests fail.
- Existing Admin order widgets on `order.details` stay in place: catalog print details and catalog manufacturing files. Future custom-print widgets sit beside them.

## 6. Custom printing targets

Custom printing is the next feature after the catalog store. Until the backend exists, `/custom-printing` remains a frontend preview with mock options, mock quotes and a mock cart.

When implementing it, follow the custom-print architecture and Cursor plan. The locked custom-print choices are:

- One STL per model. Single material and single color.
- Customer upload limit is a server setting. Start at 25 MB (`25_000_000` bytes). The storefront reads the current limit from the options API.
- Colors reuse `ica_color_swatch`. Custom printing maps availability per material. Staff add missing colors on the shared Colors page.
- Preserve the current UI choices: PLA, PETG, ABS, TPU; Draft, Standard, High, Fine; infill 10–100 step 5, default 20.
- Publish only combinations with a validated CC2 mapping. Hide unpublished choices.
- Quotes and cart amounts come from the server. The browser never sends a trusted price.
- Custom prints enter the normal Medusa cart and the same COD checkout.
- Custom-print lines do not receive promotions in the first release.
- The slicer baseline uses ELEGOO Slicer v1.5.3.5 on Linux x86-64. A successful slicer exit with 0 g is a failure.
- Printing jobs require real Redis. Fake Redis is not acceptable for this feature.

Do not implement custom-print backend work from memory. Start from the inspected paths in the custom-print architecture.

## 7. Current build state

Use this as the starting point for future work. Re-check the repository before assuming it is unchanged.

| Area | State |
|---|---|
| Catalog store | Implemented locally: Egypt/EGP, COD, arranged shipping, bilingual RTL shell, color combinations, Admin catalog tools, order snapshots. |
| Private catalog manufacturing | Implemented: Admin STL upload, private storage, order manufacturing widget. |
| Custom printing UI | Present as a frontend mock. English-only feature copy. 25 MB selector. Mock cart is outside Medusa checkout totals. |
| Custom printing backend | Not implemented. No `icaCustomPrinting` module, Redis worker, or live quotes. |
| Production launch | Deferred. Staging and production Compose currently provide PostgreSQL only. |
| Local Docker | `compose.dev.yaml` publishes backend `9001` and storefront `8001` so Docker can run beside host `pnpm` on `9000` and `8000`. |
| Redis | `REDIS_URL` is templated. Current Compose files do not run Redis. |

## 8. Engineering rules

Follow [AGENTS.md](../AGENTS.md) and the Medusa skills. ICA work also follows these rules:

- Package manager is `pnpm@10.11.1`. Do not introduce a second lockfile.
- Backend code lives in `apps/backend`. Storefront code lives in `apps/storefront`.
- Existing custom modules register as camelCase: `icaCatalog`, `icaManufacturing`. A future custom-print module registers as `icaCustomPrinting`.
- Mutations go through workflows. Commerce changes go through Medusa `core-flows` where a built-in flow exists.
- Validate request bodies with Zod v4 from `@medusajs/framework/zod`.
- Backend style: no semicolons, double quotes, 2-space indent, kebab-case files, snake_case DB columns. No emojis in code, comments or commit messages.
- Admin UI uses `@medusajs/ui` and the Medusa JS SDK. Do not use raw `fetch()`.
- Storefront Medusa calls go through `apps/storefront/src/lib/data/` and `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`.
- After custom module model changes, generate a new migration. Do not rewrite a migration that may already have run.
- Keep secrets in env files. Document new variables in `.env.template`. Never commit or print secret values.
- Do not commit unless the user asks.
- Do not run destructive database commands without explicit confirmation.

## 9. Local development

| Surface | URL |
|---|---|
| Host backend / Admin | `http://localhost:9000` and `http://localhost:9000/app` |
| Host storefront | `http://localhost:8000/eg` |
| Docker backend / Admin | `http://localhost:9001` and `http://localhost:9001/app` |
| Docker storefront | `http://localhost:8001/eg` |

Useful commands:

```bash
pnpm run backend:dev
pnpm run storefront:dev
docker compose -f compose.dev.yaml up -d
cd apps/backend && pnpm exec medusa db:migrate
cd apps/backend && pnpm exec medusa exec ./src/scripts/setup-egypt-store.ts
```

Development fixtures stay in development and test scripts. Do not seed apparel leftovers, starter shipping options, or reference products into production.

## 10. Out of scope until the shop owner asks

- Production launch and live store writes
- Online card payments or other payment providers
- Multi-country or multi-currency selling
- Size selection on ICA products
- Automated printer control, production scheduling or live printer telemetry
- Multicolor custom prints
- Automated filament inventory
- Vercel hosting

## 11. Future-build checklist

Before starting a future build:

1. Read this file and `AGENTS.md`.
2. Confirm the requested work against the locked store rules.
3. Inspect current code and Git status. Preserve uncommitted user work.
4. Keep Egypt, EGP, COD, arranged shipping, phone/WhatsApp and EN/AR intact.
5. Keep production catalog empty unless the user asks to add real products.
6. Keep private manufacturing data out of storefront responses and public metadata.
7. If the work touches custom printing, follow the custom-print architecture and Cursor plan.
8. Verify the affected storefront flow in the browser when UI, cart or checkout changes.
9. Do not mark unrun checks as passed.
10. Update this file if a new ICA decision is locked.
