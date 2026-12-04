# Savora Owner Dashboard visual refinement

The refinement starts from `ac9a5bdadb444f50a93f8623ceaf916966759cbe`. The previous implementation at `b74d799e2a605228e601c145dc3a859c0e02738b` supplied the charcoal sidebar and orange navigation reference. The supplied screenshots guided treatment of the light surfaces and dark hierarchy. The Savora mark, fonts, navigation, charts and fixture data come from the project.

## Visual changes

- The desktop sidebar and mobile drawer share Savora branding, an orange active route, and the restaurant and owner identity from the current authenticated context. The header keeps the compact controls and exposes the light/dark toggle beside notifications and the account menu.
- Charcoal insets, warm-white panels, one orange action treatment, bordered controls, rounded thumbnails, and semantic status colors are consistent across lists, settings, analytics and dialogs. Settings section icons preserve the existing accordion behavior.
- The unread indicator uses pending orders received by the existing Overview or unfiltered Orders requests. Opening Notifications clears the cue in the current dashboard session. The indicator adds zero requests and has no background polling or persistent notification feed.

## Browser screenshots

Each pair uses the same Chromium viewport and fixture data. The desktop captures include the sidebar and header. Overview includes the existing Analytics section. [Baseline measurements](before-measurements.json) · [Refined measurements](after-measurements.json)

| Screen | English dark, 1440px | Arabic light, 1440px | English dark, 390px | Arabic light, 390px |
| --- | --- | --- | --- | --- |
| Overview and Analytics | [Before](before-en-dark-1440-overview.png) · [After](after-en-dark-1440-overview.png) | [Before](before-ar-light-1440-overview.png) · [After](after-ar-light-1440-overview.png) | [Before](before-en-dark-390-overview.png) · [After](after-en-dark-390-overview.png) | [Before](before-ar-light-390-overview.png) · [After](after-ar-light-390-overview.png) |
| Products | [Before](before-en-dark-1440-products.png) · [After](after-en-dark-1440-products.png) | [Before](before-ar-light-1440-products.png) · [After](after-ar-light-1440-products.png) | [Before](before-en-dark-390-products.png) · [After](after-en-dark-390-products.png) | [Before](before-ar-light-390-products.png) · [After](after-ar-light-390-products.png) |
| Categories | [Before](before-en-dark-1440-categories.png) · [After](after-en-dark-1440-categories.png) | [Before](before-ar-light-1440-categories.png) · [After](after-ar-light-1440-categories.png) | [Before](before-en-dark-390-categories.png) · [After](after-en-dark-390-categories.png) | [Before](before-ar-light-390-categories.png) · [After](after-ar-light-390-categories.png) |
| Orders | [Before](before-en-dark-1440-orders.png) · [After](after-en-dark-1440-orders.png) | [Before](before-ar-light-1440-orders.png) · [After](after-ar-light-1440-orders.png) | [Before](before-en-dark-390-orders.png) · [After](after-en-dark-390-orders.png) | [Before](before-ar-light-390-orders.png) · [After](after-ar-light-390-orders.png) |
| Settings | [Before](before-en-dark-1440-settings.png) · [After](after-en-dark-1440-settings.png) | [Before](before-ar-light-1440-settings.png) · [After](after-ar-light-1440-settings.png) | [Before](before-en-dark-390-settings.png) · [After](after-en-dark-390-settings.png) | [Before](before-ar-light-390-settings.png) · [After](after-ar-light-390-settings.png) |
| Mobile drawer | | | [Before](before-en-dark-390-drawer.png) · [After](after-en-dark-390-drawer.png) | [Before](before-ar-light-390-drawer.png) · [After](after-ar-light-390-drawer.png) |

Additional captures cover the [product action sheet](after-en-390-product-actions.png), [delete confirmation](after-en-390-delete-confirmation.png), and [product editor in a 320 × 420 viewport](after-en-320-product-editor-short-viewport.png).

## Responsive and functional verification

All six Owner routes, including Login, were checked at 320, 360, 375, 390, 412, 768, 1024 and 1440px. English and Arabic were each checked with both themes. That produced 192 viewport checks on each revision. At 390 × 844 the measurements matched across all four combinations.

| Measure | Before | After |
| --- | ---: | ---: |
| Signed-in mobile header | 56px | 56px |
| Typical product row | 113px | 113px |
| Typical category row | 80px | 80px |
| Complete product rows in the first viewport | 5 | 5 |
| Complete category rows in the first viewport | 6 | 6 |

The final matrix checked that the visible theme switch had a 44px target at each signed-in route and size. Interaction checks covered theme persistence at first paint after reload and during navigation, unread state, keyboard focus return, product and category edits, image management, confirmation dialogs, order status, and Settings. The 10/50/100 product fixtures retain a single list request per page with a 12-product limit. The mobile keyboard geometry check used a shortened Chromium viewport.

## Commands and scope

Node `v24.21.0` ran from `C:\Users\EL-B\AppData\Local\npm-cache\_npx\387698761821791d\node_modules\node\bin\node.exe`. Commands below ran from `frontend/`.

- `node --test --test-concurrency=1 test/owner-products.test.mjs test/owner-categories.test.mjs test/owner-orders.test.mjs test/owner-analytics.test.mjs test/owner-copy.test.mjs test/restaurant-settings.test.mjs test/owner-media.test.mjs test/auth.test.mjs` — 61 passed.
- `node node_modules/typescript/bin/tsc --noEmit`, `node node_modules/eslint/bin/eslint.js .` and `node node_modules/next/dist/bin/next build --webpack` — passed.
- `node test/owner-mobile-ux.browser.mjs` with `SAVORA_OWNER_VISUAL_MATRIX=1` — 192 viewport checks and 9 interaction groups passed. `node test/owner-orders.browser.mjs` and `node test/owner-analytics.browser.mjs` passed.
- Browser tests used Next.js on loopback port 45270 and Chrome CDP on 45272. The browser fixture intercepted API calls. MongoDB, physical mobile keyboards and cross-browser visual acceptance are outside this run.

The change is confined to the existing Owner shell, shared UI, catalog, Settings, Orders, Overview charts and Owner browser coverage. The local commit awaits visual acceptance.
