# Aqua Premium Redesign

Aqua now follows the approved coastal direction with a dark navbar, large tenant photography, a wave transition, and a lighter working menu. The branch starts from production baseline `d4370bbf7900d70755a2c54b8f0b46fe70d75e7d` and carries forward the clean-URL change in `c889518`. The tenant layout, catalog cache, WebP pipeline, route loading boundaries, and Admin entitlement checks remain in the existing architecture.

## Design and branding

- **Home reference.** Full-width photography with a text scrim and two actions leads into a real menu search and image-backed category links. Featured and contact sections use the tenant's existing catalog and business details.
- **Menu reference.** A shorter photographic banner leads into scrollable category chips, search, an actual count, and four-column photo cards at desktop widths. The cards show real categories, featured status, preparation time, variant prices and available actions. Mobile uses two columns or a single column at 320px.
- **About reference.** The compact hero and wave carry into the restaurant story, contact facts, owner-managed About photo, menu call to action, and footer. Social links appear when configured. The references' sample seafood copy, filter controls, promotional badges and video treatment were omitted because they depend on tenant data or features outside this design.
- **Other surfaces.** Product Details adds a quantity control alongside existing variants. Cart and Checkout use the same calmer panels, form controls and accents. Confirmation shows the saved reference and confirmed amounts, the existing WhatsApp handoff when applicable, and a Return to Menu link. Empty, loading, error and missing-photo states use scoped Aqua styles where the tenant theme is known.

The six default values are defined centrally in `globals.css`. The existing `storefrontAccentStyle()` reads `restaurant.branding.primaryColor` on each render and overlays Aqua-only dark fields, light fields, text, borders, photo accents and interactive colors. It retains the owner's exact primary fill and chooses color pairs with tested contrast. Georgia gives English display type a distinct voice while Arabic uses the app's existing Tajawal. The design uses inline SVG waves and the existing dynamic image components.

الـ Owner Dashboard بيحفظ نفس حقل `branding.primaryColor` الموجود. Aqua بتشتق باقي الألوان وقت العرض، والـ Reset بيرجّع القيم الافتراضية من غير ما يغيّر الصور أو اسم البراند. كل القيم القديمة بتفضل بنفس حالتها في قاعدة البيانات.

## Design skills

Used **design-taste-frontend** to compare the old layout in Chromium, deal the photograph-led `hero-object` direction, and inspect the new composition at desktop, tablet and phone widths. Used **frontend-design** for the crop, hierarchy, type pairing and removal of unsupported marketing copy. Used the **impeccable** responsive and hardening references for narrow-screen, RTL, fallback and routing reviews. The Impeccable context launcher could not start because its local engine was missing. The project context and source were read directly. Separate installed skills under the names UI/UX Pro Max, Design System, Responsive Web Design and Web Design Guidelines were unavailable.

The TasteSkill heuristic scan identified intentional reference elements such as the photo scrim, thin contact separators and restrained card shadows. Its remaining eyebrow flag is the actual starting price on a product card. No video asset or unsolicited entrance animation was added.

## Browser evidence

Full-page screenshots from local Chrome with two fixture restaurants: Market Table (burgers, rice, grill and pasta) and Harbor & Tide (includes seafood). English and Arabic locale screenshots preserve owner-authored catalog strings. The shared Arabic shell is RTL and uses Tajawal.

| Page | English desktop | English mobile | Arabic desktop | Arabic mobile |
| --- | --- | --- | --- | --- |
| Home | [1440px](../.taste-skill/aqua-visuals/en-1440-home.jpg) | [390px](../.taste-skill/aqua-visuals/en-390-home.jpg) | [1440px](../.taste-skill/aqua-visuals/ar-1440-home.jpg) | [390px](../.taste-skill/aqua-visuals/ar-390-home.jpg) |
| Menu | [1440px](../.taste-skill/aqua-visuals/en-1440-menu.jpg) | [390px](../.taste-skill/aqua-visuals/en-390-menu.jpg) | [1440px](../.taste-skill/aqua-visuals/ar-1440-menu.jpg) | [390px](../.taste-skill/aqua-visuals/ar-390-menu.jpg) |
| About | [1440px](../.taste-skill/aqua-visuals/en-1440-about.jpg) | [390px](../.taste-skill/aqua-visuals/en-390-about.jpg) | [1440px](../.taste-skill/aqua-visuals/ar-1440-about.jpg) | [390px](../.taste-skill/aqua-visuals/ar-390-about.jpg) |
| Product Details | [1440px](../.taste-skill/aqua-visuals/en-1440-product.jpg) | [390px](../.taste-skill/aqua-visuals/en-390-product.jpg) | [1440px](../.taste-skill/aqua-visuals/ar-1440-product.jpg) | [390px](../.taste-skill/aqua-visuals/ar-390-product.jpg) |
| Cart | [1440px](../.taste-skill/aqua-visuals/en-1440-cart.jpg) | [390px](../.taste-skill/aqua-visuals/en-390-cart.jpg) | [1440px](../.taste-skill/aqua-visuals/ar-1440-cart.jpg) | [390px](../.taste-skill/aqua-visuals/ar-390-cart.jpg) |
| Checkout | [1440px](../.taste-skill/aqua-visuals/en-1440-checkout.jpg) | [390px](../.taste-skill/aqua-visuals/en-390-checkout.jpg) | [1440px](../.taste-skill/aqua-visuals/ar-1440-checkout.jpg) | [390px](../.taste-skill/aqua-visuals/ar-390-checkout.jpg) |
| Contact | [1440px](../.taste-skill/aqua-visuals/en-1440-contact.jpg) | [390px](../.taste-skill/aqua-visuals/en-390-contact.jpg) | [1440px](../.taste-skill/aqua-visuals/ar-1440-contact.jpg) | [390px](../.taste-skill/aqua-visuals/ar-390-contact.jpg) |
| Order Confirmation | [1440px](../.taste-skill/aqua-visuals/en-1440-confirmation-direct.jpg) | [390px](../.taste-skill/aqua-visuals/en-390-confirmation-whatsapp.jpg) | [1440px](../.taste-skill/aqua-visuals/ar-1440-confirmation-direct.jpg) | [390px](../.taste-skill/aqua-visuals/ar-390-confirmation-whatsapp.jpg) |

- [Prior Aqua desktop](../.taste-skill/before/desktop-fold.jpg) and [prior Aqua mobile](../.taste-skill/before/mobile-fold.jpg).
- Harbor & Tide [Home](../.taste-skill/aqua-visuals/harbor-1440-home.jpg), [Menu](../.taste-skill/aqua-visuals/harbor-1440-menu.jpg), and [About](../.taste-skill/aqua-visuals/harbor-1440-about.jpg).
- [Cyan](../.taste-skill/aqua-visuals/color-cyan.jpg), [blue](../.taste-skill/aqua-visuals/color-blue.jpg), [green](../.taste-skill/aqua-visuals/color-green.jpg), [red](../.taste-skill/aqua-visuals/color-red.jpg), [purple](../.taste-skill/aqua-visuals/color-purple.jpg), and [gold](../.taste-skill/aqua-visuals/color-gold.jpg) set through Owner Settings.
- [Restored default](../.taste-skill/aqua-visuals/owner-reset.jpg), [unconfigured hero](../.taste-skill/aqua-visuals/no-photo.jpg), and [purple checkout](../.taste-skill/aqua-visuals/purple-checkout.jpg).
- [Raw browser checks and timings](../.taste-skill/aqua-visuals/results.json). The screenshots and raw results are local artifacts in the worktree.

## Verification

The browser loaded six surfaces at 320, 360, 390, 430, 768, 1024, 1440 and 1920px in each locale. It verified 96 layout combinations, safe image URLs, search and category selection, a persistent navbar during client navigation, language switching, variants, quantities, reload and tenant cart isolation, Direct and WhatsApp confirmation, Digital Menu Only controls and redirects, and a query-preserving old URL 308. Chrome exercised all six Primary Color saves and Reset through the existing authenticated Owner Settings UI against an isolated fixture API. Logo, name, hero and About photo updates appeared on the storefront in that same running build.

Classic and Café Home matched the baseline pixels at English 1440px and Arabic 390px. Luxury differences were confined to the active Home link on the clean URL. The Aqua work did not alter the Luxury styles.

### Local performance

Six warm, alternating requests per route against each production build and the same fixture API. These are local full-document measurements, with uncompressed HTML sizes.

| Route | Baseline median (ms) | Candidate median (ms) | HTML bytes | Warm API reads |
| --- | ---: | ---: | ---: | ---: |
| Home | 12.75 | 10.46 | 36,689 → 48,709 | 1 → 1 |
| Menu | 11.93 | 9.68 | 46,086 → 49,266 | 1 → 1 |
| About | 10.45 | 9.03 | 28,662 → 34,517 | 1 → 1 |
| Product Details | 11.68 | 8.53 | 29,155 → 32,298 | 1 → 1 |

The new HTML includes category photography, featured card markup and the expanded storefront information. It is larger than the baseline even though all four measured local medians improved. This comparison does not measure production traffic, CDN transfer sizes, or Core Web Vitals.

Run with Node **v24.22.3** at `C:\Users\EL-B\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe`. In the commands below, `$node24` is that executable. Run frontend commands from `frontend/`, and the backend test command from `backend/`.

| Check | Command | Result |
| --- | --- | --- |
| Frontend offline | `& $node24 --test --test-concurrency=1 test/*.test.mjs` | 125/125 passed |
| TypeScript | `& $node24 node_modules/typescript/bin/tsc --noEmit` | Passed |
| ESLint | `& $node24 node_modules/eslint/bin/eslint.js src test next.config.ts` | Passed |
| Webpack production build | `& $node24 node_modules/next/dist/bin/next build --webpack` | Passed |
| Chrome | `& $node24 test/aqua-premium.browser.mjs` | Passed with the local fixture and baseline below |
| Backend offline | `& $node24 --test --test-concurrency=1` | 194/194 passed |

For the browser test, start `test/aqua-fixture.mjs` with `AQUA_FIXTURE_PORT=5179`. Build and start Next.js on port 3127 with `NEXT_PUBLIC_SAVORA_API_BASE_URL` and `SAVORA_INTERNAL_API_URL` set to `http://127.0.0.1:5179`. For the paired comparison, separately build and start `d4370bb` with the same fixture configuration on port 3126 and set `AQUA_BASELINE_WEB=http://localhost:3126` before running the browser script.

## Changed files and review limits

- `AquaStorefront.tsx` and `AquaStorefront.module.css` implement the visual system and the Aqua pages.
- `storefront-accent.ts` and `globals.css` provide the default and derived colors.
- The shared public menu, product card, purchase, cart, checkout, loading and error components provide Aqua-specific hooks while keeping their shared data paths and behavior.
- The clean-URL route migration retains the permanent redirect and removes the remaining inactive legacy layout files.
- The fixture and browser scripts, storefront color and route tests, and this document record verification.

Fixture order and Owner Settings writes were in memory. No MongoDB integration run, live tenant data change, production performance measurement, deployment, promotion, push, hosting region change or Firewall change was made for the redesign.
