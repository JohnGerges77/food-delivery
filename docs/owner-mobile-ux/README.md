# Savora Owner Dashboard mobile UX verification

The Owner Dashboard redesign starts at the staged Café candidate `b74d799e2a605228e601c145dc3a859c0e02738b`. Local branch `codex/owner-mobile-ux` is ready for visual acceptance.

## Route audit

Every Owner route was opened in Chromium at 320, 360, 375, 390, 412, 768, 1024 and 1440 CSS pixels. The screenshot pairs use English LTR in dark mode and Arabic RTL in light mode at 390 × 844. The account control also switched an English session to light mode during the interaction test.

| Owner route | Mobile and desktop review | English at 390px | Arabic at 390px |
| --- | --- | --- | --- |
| `/dashboard` | Compact KPIs, reporting periods, Top Products, order status and method charts, UTC activity and a recent-order list. The desktop heatmap and Recent Orders table remain available. | [Before](before-en-390-overview.png) · [After](after-en-390-overview.png) | [Before](before-ar-390-overview.png) · [After](after-ar-390-overview.png) |
| `/dashboard/orders` | Reference, status, time, method, customer and total appear in each row. Search and status filters stay visible, with method and UTC date filters one tap away. Delivery and cancellation still require confirmation, and the detail dialog contains the address, phone and line items. | [Before](before-en-390-orders.png) · [After](after-en-390-orders.png) | [Before](before-ar-390-orders.png) · [After](after-ar-390-orders.png) |
| `/dashboard/products` | Square thumbnails, prices and variant summaries, availability, featured status and direct Edit. The action sheet opens image tools, availability, featuring and confirmed deletion. Desktop retains a table. | [Before](before-en-390-products.png) · [After](after-en-390-products.png) | [Before](before-ar-390-products.png) · [After](after-ar-390-products.png) |
| `/dashboard/categories` | Small thumbnails or folder icons, order, status, direct Edit and the action sheet. The image URL, activation, ordering and confirmed deletion use the existing APIs. | [Before](before-en-390-categories.png) · [After](after-en-390-categories.png) | [Before](before-ar-390-categories.png) · [After](after-ar-390-categories.png) |
| `/dashboard/settings` | Restaurant profile, hours, contact details, WhatsApp, delivery, appearance, logo, hero and menu images, and featured hero product. Related controls are grouped in expandable sections. Validation opens an affected section. Save stays in the form flow so it cannot cover fields. Country-aware phone inputs, the before-unload warning and the Digital Menu Only gate are preserved. | [Before](before-en-390-settings.png) · [After](after-en-390-settings.png) | [Before](before-ar-390-settings.png) · [After](after-ar-390-settings.png) |
| `/dashboard/login` | Owner sign-in, password visibility, theme toggle and protected-route redirect. Mobile login uses a shorter form with static branding and supports reduced motion. | [Before](before-en-390-login.png) · [After](after-en-390-login.png) | [Before](before-ar-390-login.png) · [After](after-ar-390-login.png) |

The header exposes notifications and account controls. Notifications link to Orders because the baseline has no notification feed. The account sheet shows the signed-in owner, theme control, storefront link and logout. The route inventory has no separate account-security, reports or appearance pages. Reports live in Overview, and storefront branding lives in Settings. Platform Admin retains theme assignment.

Desktop evidence at 1440px is available for [Overview](after-en-1440-overview.png), [Orders](after-en-1440-orders.png), [Products](after-en-1440-products.png), [Categories](after-en-1440-categories.png) and [Settings](after-en-1440-settings.png). Interaction captures show the [navigation drawer](after-en-320-navigation.png), [product action sheet](after-en-390-product-actions.png), [delete confirmation](after-en-390-delete-confirmation.png) and [product editor in a 320 × 420 viewport](after-en-320-product-editor-short-viewport.png).

## Row measurements

Heights are CSS pixels measured with `getBoundingClientRect()` on identical fixtures at 390 × 844. “Typical” covers the first five catalog rows. The sixth fixture contains the long names.

| Measure | Café candidate | Redesign |
| --- | ---: | ---: |
| English product row, typical | 648–680px | 113px |
| Arabic product row, typical | 648–672px | 113px |
| English category row, typical | 421–473px | 80px |
| Arabic category row, typical | 421px | 80px |
| Pending order row | 432px | 165px |
| Signed-in header | 97px | 56px |
| Complete product rows in the first viewport | 0 | 5 |
| Complete category rows in the first viewport | 0 | 6 |

At 390px the long product row measured 163px in English and 143px in Arabic. The long category was 106px in both. At 320px the variant price and status can wrap. Text stays in the row, and the edit and more-actions controls retain 44px targets. See the [baseline measurements](before-measurements.json) and [redesign measurements](after-measurements.json).

## Accessibility and performance

- Chromium verified heading visibility, no document overflow, RTL/LTR layout, keyboard traversal within action sheets, Escape and return focus, inline error focus, and access to a focused editor input in a shortened viewport.
- The tested foreground/background pairs measured at least 6.29:1 for secondary text and catalog/order status labels. The orange primary button label measured 6.96:1. Status uses text and a colored marker.
- Fixtures with 10, 50 and 100 products confirmed a single product-list request on entry. Next and Previous each issued one request for a page of up to 12 products. Product and category lists use lazy thumbnails, and Savora-hosted thumbnails request the existing `small` media variant. External URLs use their existing image hosts and available dimensions.
- The verification used desktop Chromium emulation. A physical iOS/Android keyboard and assistive-technology sessions remain outside the test coverage.

## Checks

Node `v24.21.0` ran from `C:\Users\EL-B\AppData\Local\npm-cache\_npx\387698761821791d\node_modules\node\bin\node.exe`.

| Check | Command with the Node 24 executable | Result |
| --- | --- | --- |
| Frontend suite | From `frontend/`, `node --test --test-concurrency=1 @tests` | 130 passed |
| Backend offline suite | From `backend/`, `node --test --test-concurrency=1` | 195 passed |
| TypeScript | `node node_modules/typescript/bin/tsc --noEmit` | Passed |
| ESLint | `node node_modules/eslint/bin/eslint.js .` | Passed |
| Next.js production build | `node node_modules/next/dist/bin/next build --webpack` | Passed |
| Responsive Chromium journey | `node test/owner-mobile-ux.browser.mjs` | 96 viewport checks and 9 interaction groups passed. The baseline also produced 96 measurements. |
| Owner Orders regression | `node test/owner-orders.browser.mjs` | Passed with confirmed transitions and 409 reconciliation |
| Owner Analytics regression | `node test/owner-analytics.browser.mjs` | Passed with UTC periods, stale-response handling, empty/error states and bilingual dashboard views |

The frontend suite used the PowerShell file list `$tests = Get-ChildItem -Path test -Filter '*.test.mjs' | ForEach-Object FullName`. The production browser run used Next.js at loopback port 45170 and Chrome CDP at port 45172.

Browser requests used local fixtures. MongoDB integration, live restaurant data, deployment and hosting changes were outside this verification.

## Changed files

- `DashboardLayoutShell.tsx`, `DashboardHeader.tsx`, `DashboardSidebar.tsx` and `owner-dashboard.css` implement the responsive Owner shell and scoped styles.
- The Products, Categories, Orders, Home, Settings and Owner login components implement the route changes above.
- `DashboardUI.tsx`, `CatalogManagement.tsx`, `CatalogImage.tsx`, `CatalogToast.tsx`, `OwnerImagePreview.tsx`, `OwnerImageUpload.tsx`, `RestaurantPhoneInput.tsx`, `VariantEditor.tsx` and `AnalyticsCharts.tsx` support the shared controls, images, forms and analytics.
- The three Owner browser test files and this evidence folder cover the redesign. Backend, public storefront and Platform Admin source files are unchanged from the staged Café candidate.
