# Clean restaurant URLs

Implemented and locally verified on 2026-11-30. No deployment, promotion or push was performed.

## Implementation

Every public tenant now uses `/{locale}/{slug}` with its existing `menu`, `menu/{productId}`, `about`, `cart` and `checkout` paths. The dynamic storefront page moved out of `r/`; all four themes still render through the same `StorefrontView`, data services and cart provider. Existing slugs, IDs, public Express API paths, authorization, pricing, checkout persistence and fetch/cache options are unchanged.

الروابط بتتكوّن من نفس الـ tenant context الموجود، فالتنقّل وتغيير اللغة والـ Product Details والـ Cart والـ Checkout بيستخدموا المسار الجديد مباشرة. زر معاينة المطعم في Owner Dashboard وPlatform Admin اتحدّث كمان؛ مفيش تغيير في التصميم أو الصلاحيات.

`next.config.ts` permanently redirects `/:locale(en|ar)/r/:slug/:path*` to `/:locale/:slug/:path*` using HTTP **308** before rendering. The rule carries nested paths and repeated/encoded query parameters forward. Clean links avoid both this redirect and home trailing-slash redirects. There is no reverse redirect rule.

Canonical, English/Arabic alternates and Open Graph sharing URLs use the clean route without search parameters. Cart/Checkout have self-canonicals and `noindex,follow`. Canonical origin comes from `SAVORA_SITE_URL`, then `VERCEL_PROJECT_PRODUCTION_URL`, then the request host for local/self-hosted use. No API calls were added to page metadata.

No sitemap, QR generator or dedicated sharing module existed in this checkout. A tenant-scoped `/{locale}/{slug}/sitemap.xml` now lists both locales' Home/Menu/About/Product URLs using only the active tenant's public API, with bounded pagination. It excludes Cart, Checkout and dashboards. There is no new public tenant-directory API or private Admin enumeration. `storefrontUrl()` supplies absolute clean URLs for share/QR consumers; existing externally printed `/r/` QR payloads remain compatible through 308.

## Reserved slugs and data audit

`shared/restaurant-slugs.mjs` centralizes case-insensitive slug validation for the Restaurant model, Admin creation, CLI provisioning, public page resolution and Admin feedback. It includes all requested reserved names, existing legacy public routes (`about`, `menu`, `cart`, `checkout`, `track-order`), infrastructure and locale names. A route-inventory regression test detects new static route conflicts.

New documents and changed slugs reject reserved names. Validated Mongoose query updates also reject them. Slug changes remain unavailable through Owner Settings and the existing Admin status/theme endpoints; no new slug-update endpoint was introduced. Unchanged legacy reserved slugs can save unrelated settings without being renamed. Raw database writes still bypass application validation, as before.

قبل تفعيل التغيير راجعنا الـ slugs الموجودة بقراءة فقط، مع `autoIndex: false` و`autoCreate: false`. مفيش تعارض؛ لذلك مفيش مطعم اتغيّر اسمه أو الـ ID بتاعه. لو القائمة اتغيّرت قبل النشر، شغّل أداة المراجعة تاني وراجع أي تعارض يدويًا بدل تغيير البيانات تلقائيًا.

| Database | Restaurants before/after | Reserved conflicts |
| --- | ---: | ---: |
| `savora_dev` | 2 / 2 | 0 |
| `savora_test` | 4 / 4 | 0 |
| `savora_beta` | 2 / 2 | 0 |
| `savora_staging` | 1 / 1 | 0 |

The final read-only audit used the new CLI's `auditRestaurantSlugs()` helper against those same configurations. Integration writes were limited to guarded, test-owned `savora_test` fixtures and their exact teardown. No existing development, staging or beta restaurant records were written. No indexes were changed by the audit.

## Files

- `shared/restaurant-slugs.mjs`: shared reserved-name policy.
- `backend/src/models/Restaurant.js`, `services/platformRestaurants.js`, `services/provisionRestaurantOwner.js`: creation and slug validation.
- `backend/src/cli/audit-restaurant-slugs.js`: read-only pre-release audit; reports conflicting IDs/slugs and exits nonzero on conflicts or connection failure.
- `frontend/src/app/[locale]/(public)/[slug]/[[...segments]]/page.tsx`: clean route and SEO metadata; replaces the old `r/[slug]` page.
- `frontend/src/app/[locale]/(public)/[slug]/sitemap.xml/route.ts`: public tenant sitemap.
- `frontend/src/lib/storefront-{url,origin,sitemap}.ts`: URL/SEO helpers.
- `frontend/next.config.ts`, `StorefrontView.tsx`, `StorefrontContext.tsx`, `DashboardHeader.tsx`, `AdminRestaurantDetails.tsx`, `AdminCreateRestaurant.tsx`, `frontend/.env.example`: redirect, link and validation integration.
- Backend slug/Admin tests and frontend URL/browser/performance tests: regression coverage. Existing browser journeys now start on clean URLs. Stale dashboard test selectors were aligned with the already-existing Arabic close label, three-chart layout, translated Settings label and media capability API; no dashboard presentation changed.
- `docs/clean-restaurant-urls-performance.json`: paired local production performance measurements.

## Tests

Runtime for **all commands**: Node **v24.22.3**, executable:

```text
C:\Users\EL-B\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe
```

In the following PowerShell commands, `$node24` is that full executable path.

### Backend checks

Run from `backend/`:

```powershell
& $node24 --test --test-concurrency=1
& $node24 --env-file=.env --test --test-concurrency=1 integration/platformAdmin.integration.js integration/publicMenu.integration.js
& $node24 --env-file=.env --test --test-concurrency=1 integration/guestCheckout.integration.js
& $node24 --env-file=.env --test --test-concurrency=1 integration/platformAdmin.integration.js
# Reusable read-only audit of the selected MONGODB_URI:
& $node24 --env-file=.env src/cli/audit-restaurant-slugs.js
```

- Offline suite: **186/186 passed**.
- Admin + public-menu integration: **10/10 passed**.
- Direct/WhatsApp checkout persistence integration: **8/8 passed**, including authoritative snapshots, retries, tenant checks and exact cleanup.
- Admin journey rerun with an additional reserved-slug query-update assertion: **1/1 passed**. This repeats the same Admin test, rather than adding another unique test to the totals.
- Audit helper executed read-only across the four configurations; all had zero conflicts. The initial sandbox network attempt failed; the permitted network retry succeeded.

### Frontend checks

Run from `frontend/`:

```powershell
& $node24 --test --test-concurrency=1 test/*.test.mjs
& $node24 node_modules/typescript/bin/tsc --noEmit
& $node24 node_modules/eslint/bin/eslint.js src test next.config.ts
$env:NEXT_PUBLIC_SAVORA_API_BASE_URL='http://127.0.0.1:5187'
$env:SAVORA_INTERNAL_API_URL='http://127.0.0.1:5187'
& $node24 node_modules/next/dist/bin/next build --webpack
& $node24 test/storefront-url.browser.mjs
```

- Unit/service suite: **107/107 passed**; TypeScript, scoped ESLint and fresh Webpack production build passed.
- The first TypeScript attempt found stale generated types for the removed `/r/` page. A fresh build regenerated them; final checks passed. An unscoped ESLint attempt scanned existing local Chrome profile artifacts; the source/test/config check above passed.
- Complete isolated Chrome regression **passed**: 48 old 308 URLs with repeated/encoded query parameters, 48 clean pages and SEO metadata, four tenant sitemaps, Classic/Aqua/Café/Luxury EN/AR navigation, Product Details, full browser restart cart persistence, separate tenant carts, saved-only Direct/WhatsApp confirmation, failed/disabled ordering retaining the cart, Owner Orders/Analytics/Settings/Categories/Products and Platform Admin preview/reserved-name feedback. Normal storefront navigation redirects: **0**.
- All browser POST responses were mocked. Real checkout persistence was tested separately in guarded `savora_test`; no browser order reached an existing restaurant.
- “Digital Menu Only” coverage preserves this branch's existing checkout-disabled browsing gate. This task does not introduce or merge a separate per-restaurant entitlement feature from another worktree.

### Performance checks

The benchmark compares the candidate production build with a clean `git archive` build of baseline `617bd22158959bc4b9c68eb7f4ca8edaffb7b794`, using identical dependencies, API fixtures and a fixed 30ms synthetic API latency. It alternates builds, discards warmups and records six samples per build for each theme/locale/document-or-RSC combination. RSC requests include Next.js's required `_rsc` marker. Set `SAVORA_URL_BASELINE_FRONTEND` to the archived frontend build and `SAVORA_URL_BASELINE_SHA` to that SHA, then run:

```powershell
& $node24 test/storefront-url-performance.mjs
```

Passed: aggregate median **93.14ms → 94.83ms (+1.8%)**, with **3 API reads per Menu request in both builds** for every theme/locale/request type. This is within the benchmark's declared 20% + 10ms local noise allowance; no material local regression was detected. Detailed results are in the adjacent JSON artifact. This measures local production SSR/RSC latency and API-read counts; it is not a production Internet/Core Web Vitals measurement.

## Review limits

No frontend redesign, dependency upgrade, public API change, hosting region/Firewall change, production smoke test, deployment, promotion or push. Production canonical-origin configuration and the read-only slug audit should be checked again for the exact deployment environment before a separately authorized release. Printed legacy QR codes rely on keeping the 308 rule in future releases.
