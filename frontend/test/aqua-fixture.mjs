import { createServer } from "node:http";

const id = n => n.toString(16).padStart(24, "0");
const images = ["/best1.webp", "/best2.webp", "/best3.webp", "/best4.webp"];
const presets = {
  "aqua-harbor": { names: ["Harbor & Tide", "الميناء والمدّ"], kinds: [["From the grill", "من الشواية"], ["Pasta", "باستا"], ["Sides", "الأطباق الجانبية"], ["House specials", "أطباق المطعم"]], dishes: [["Grilled seafood", "مأكولات بحرية مشوية"], ["Creamy pasta", "باستا بالكريمة"], ["Grilled steak", "ستيك مشوي"], ["Garden sides", "أطباق جانبية"]], hero: "/whyChooseUs.webp" },
  "aqua-market": { names: ["Market Table", "مائدة السوق"], kinds: [["Burgers", "برغر"], ["Rice bowls", "أطباق الأرز"], ["Grill", "مشويات"], ["Pasta", "باستا"]], dishes: [["House beef burger", "برغر اللحم"], ["Seasoned rice bowl", "أرز متبّل"], ["Grilled steak", "ستيك مشوي"], ["Creamy chicken pasta", "باستا الدجاج بالكريمة"]], hero: "/best1.webp" },
};
const fallback = presets["aqua-market"];
const ownerId = id(900);
let settings = {};
const requestLog = {};
const port = Number(process.env.AQUA_FIXTURE_PORT || 5189);

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const ar = url.searchParams.get("locale") === "ar";
  const idx = Number(ar);
  const send = (body, status = 200) => {
    res.writeHead(status, {
      "Content-Type": "application/json", "Access-Control-Allow-Origin": req.headers.origin || "*",
      "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Methods": "GET, PATCH, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Savora-CSRF, Idempotency-Key",
    }).end(JSON.stringify(body));
  };
  if (req.method === "OPTIONS") return send({}, 204);
  if (url.pathname === "/__counts") return send(requestLog);
  if (url.pathname === "/__settings") return send(settings);
  const [, slug = "aqua-market", suffix = "", resourceId] = url.pathname.match(/^\/api\/public\/restaurants\/([a-z-]+)(?:\/([^/]+))?(?:\/([^/]+))?$/) ?? [];
  if (!presets[slug] && !["aqua-digital", "aqua-no-photo", "aqua-menu", "aqua-home", "aqua-featured", "aqua-broken", "aqua-colored", "classic", "cafe", "luxury"].includes(slug)) return send({}, 404);
  const fixture = presets[slug] || fallback;
  const categories = fixture.kinds.map((name, i) => ({ id: id(i + 1), name: name[idx], slug: "category-" + i,
    description: null, imageUrl: slug === "aqua-harbor" ? ["/whyChooseUs.webp", images[3], null, images[2]][i] : slug === "aqua-no-photo" ? null : images[i], sortOrder: i }));
  const products = fixture.dishes.map((name, i) => ({ id: id(i + 11), categoryId: categories[i].id,
    name: name[idx], slug: "dish-" + i, description: ar ? "يُقدّم مع إضافات من اختيارك." : "Served with your choice of sides.",
    price: 185 + i * 30, oldPrice: null, imageUrl: slug === "aqua-harbor" ? ["/whyChooseUs.webp", images[3], null, images[2]][i] : slug === "aqua-no-photo" ? null : images[i], images: [], isFeatured: i < 2, preparationTime: 15 + i * 5, calories: null,
    ...(i === 1 ? { variants: [{ id: id(80), name: ar ? "كبير" : "Large", price: 240, isAvailable: true, sortOrder: 0 }], startingPrice: 240 } : {}) }));
  const restaurant = {
    id: ownerId, name: fixture.names[idx], slug, status: "active", storefrontTheme: "savora-" + (["classic", "cafe", "luxury"].includes(slug) ? slug : "aqua"),
    description: ar ? "أطباق تُحضّر حسب الطلب في مطبخنا بمدينة القاهرة." : "Dishes cooked to order in our Cairo kitchen.",
    currency: "EGP", menuHeroImageUrl: slug === "aqua-menu" ? "/best3.webp" : slug === "aqua-broken" ? "/missing-menu-image.webp" : slug === "aqua-market" ? settings.menuHeroImageUrl ?? null : null,
    heroImageUrl: ["aqua-no-photo", "aqua-featured"].includes(slug) ? null : slug === "aqua-market" ? settings.heroImageUrl ?? "/savora-hero-wide.webp" : fixture.hero,
    logoUrl: slug === "aqua-market" ? settings.logoUrl ?? null : null, aboutImageUrl: slug === "aqua-market" ? settings.aboutImageUrl ?? "/best4.webp" : "/best2.webp",
    onlineOrderingEnabled: slug !== "aqua-digital", checkoutAvailability: slug === "aqua-digital" ? "menu-only" : "available",
    whatsappOrderingAvailable: true, phone: "+201001234567", contactEmail: "hello@example.test", address: ar ? "القاهرة، مصر" : "Cairo, Egypt",
    openingHours: "12:00–22:00", deliverySettings: { deliveryFee: 15, minimumOrder: 0, deliveryAvailable: true, estimatedDeliveryTime: "25–45 min" },
    socialLinks: { facebook: null, instagram: null, whatsapp: "https://wa.me/201001234567",
      ...(slug === "aqua-market" ? settings.socialLinks : {}) },
    branding: slug === "aqua-market" ? settings.branding ?? { brandName: null, primaryColor: null } : { brandName: null, primaryColor: slug === "aqua-colored" ? "#2768e7" : null },
  };
  if (url.pathname === "/api/auth/me") return send({ user: { id: ownerId, name: "Fixture Owner", email: "owner@example.test" }, restaurant });
  if (url.pathname === "/api/auth/csrf") return send({ csrfToken: "a".repeat(64) });
  if (url.pathname === "/api/owner/media/capabilities") return send({ available: false });
  if (url.pathname === "/api/owner/restaurant") {
    if (req.method === "PATCH") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const patch = JSON.parse(body);
      settings = { ...settings, ...patch, branding: { ...restaurant.branding, ...patch.branding },
        socialLinks: { ...restaurant.socialLinks, ...patch.socialLinks } };
      return send({ restaurant: { ...restaurant, ...settings } });
    }
    return send({ restaurant });
  }
  const listing = rows => ({ currency: "EGP", products: rows, pagination: { page: 1, limit: 100, total: rows.length, hasNext: false } });
  const categorySet = { categories, pagination: { page: 1, limit: 100, total: categories.length, hasNext: false } };
  if (url.pathname === "/api/owner/categories") return send(categorySet);
  if (url.pathname === "/api/owner/products") return send(listing(products));
  if (!url.pathname.startsWith("/api/public/")) return send({}, 404);
  requestLog[url.pathname] = (requestLog[url.pathname] || 0) + 1;
  if (req.method === "POST" && suffix === "orders") {
    if (!restaurant.onlineOrderingEnabled) return send({ error: "Ordering disabled" }, 403);
    let body = "";
    for await (const chunk of req) body += chunk;
    const { submissionMethod, items } = JSON.parse(body);
    if (!["direct", "whatsapp"].includes(submissionMethod) || !items?.length) return send({}, 400);
    return send({ order: { orderNumber: "SV-0123", displayNumber: 1001, status: "pending", currency: "EGP", subtotal: 185, deliveryFee: 15, total: 200, submissionMethod, savedInSavora: true },
      ...(submissionMethod === "whatsapp" && { whatsapp: { url: "https://wa.me/201001234567?text=fixture", messageSent: false } }) }, 201);
  }
  if (req.method !== "GET") return send({}, 405);
  if (!suffix) return send({ restaurant });
  if (suffix === "catalog") return send({ categories: categorySet, listing: listing(products), featured: products.filter(p => p.isFeatured), heroProduct: null });
  if (suffix === "categories") return send(categorySet);
  if (suffix === "products" && resourceId) {
    const product = products.find(p => p.id === resourceId);
    return product ? send({ product, category: categories.find(c => c.id === product.categoryId) }) : send({}, 404);
  }
  if (suffix === "products") return send(listing(products.filter(p => !url.searchParams.has("categoryId") || p.categoryId === url.searchParams.get("categoryId"))));
  send({}, 404);
}).listen(port, "127.0.0.1", () => console.log("Aqua fixture on", port));
