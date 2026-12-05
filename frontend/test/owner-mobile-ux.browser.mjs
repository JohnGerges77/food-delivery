import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const base = process.env.SAVORA_STOREFRONT_URL ?? "http://127.0.0.1:45170";
const cdp = process.env.SAVORA_CDP_PORT ?? "45172";
const phase = process.env.SAVORA_OWNER_PHASE ?? "after";
const visualMatrix = process.env.SAVORA_OWNER_VISUAL_MATRIX === "1";
const output = process.env.SAVORA_OWNER_RESULTS ?? "../docs/owner-mobile-ux";
assert.match(new URL(base).hostname, /^(127\.0\.0\.1|localhost)$/);
await mkdir(output, { recursive: true });

const target = (await fetch("http://127.0.0.1:" + cdp + "/json/list").then((r) => r.json())).find((x) => x.type === "page");
assert.ok(target, "Chrome CDP page");
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});
let sequence = 0;
const pending = new Map();
const requests = [];
const unexpected = [];
const measurements = [];
const interactions = [];
const id = (n) => n.toString(16).padStart(24, "0");
const image = "/api/public/restaurants/savora-demo/media/" + id(90) + "/large";
const replacementImage = image.replace(id(90), id(91));
const restaurant = {
  id: id(101), name: "Nile Kitchen", slug: "savora-demo", currency: "EGP", status: "active",
  description: "Egyptian comfort food and fresh mezze", logoUrl: image, phone: "+201001234567",
  contactEmail: "kitchen@example.com", address: "Garden City, Cairo", openingHours: "Daily, noon to 11 pm",
  deliverySettings: { deliveryFee: 25, minimumOrder: 80, estimatedDeliveryTime: "30–45 min", deliveryAvailable: true, whatsappOrderingEnabled: true },
  socialLinks: { facebook: null, instagram: null, whatsapp: "https://wa.me/201001234567" },
  branding: { brandName: "Nile Kitchen", primaryColor: "#9a3b12" }, storefrontTheme: "cafe",
  onlineOrderingEnabled: true, whatsappOrderingEnabled: true, heroImageUrl: image, aboutImageUrl: image,
};
const user = { id: id(102), name: "Mariam Saleh", email: "owner@example.com" };
const categoryNames = ["From the grill", "Fresh mezze", "Sandwiches", "Rice bowls", "Drinks", "Seasonal dishes and family-style platters from the charcoal grill"];
const makeCategories = () => categoryNames.map((name, i) => ({
  id: id(201 + i), name, slug: "category-" + i, description: "Prepared daily for the dinner and lunch menu.",
  imageUrl: i % 3 === 1 ? image : null, sortOrder: i, isActive: i !== 4,
}));
const englishNames = ["Charcoal chicken", "Falafel wrap", "Lemon mint", "Kofta platter", "Smoky aubergine", "Slow-roasted chicken shawarma with garlic, herbs and grilled flatbread"];
const arabicNames = ["فراخ مشوية على الفحم", "ساندوتش طعمية", "ليمون بالنعناع", "طبق كفتة مشوية", "بابا غنوج", "شاورما دجاج بطيئة الطهي مع الثوم والأعشاب وخبز مشوي"];
let categories = makeCategories();
let products = [];
function seed(count, locale = "en") {
  const names = locale === "ar" ? arabicNames : englishNames;
  products = Array.from({ length: count }, (_, i) => ({
    id: id(301 + i), name: names[i % names.length] + (i >= names.length ? " " + (i + 1) : ""),
    slug: "product-" + (i + 1), categoryId: categories[i % categories.length].id,
    description: "Served with house pickles, tahini, and warm flatbread. Prepared fresh for each order.",
    price: 65 + 15 * i, oldPrice: null, imageUrl: i % 3 === 0 ? image : null, images: [],
    isAvailable: i % 4 !== 2, isFeatured: i % 3 === 0, preparationTime: 20, calories: null,
    variants: i === 0 ? [{ id: id(901), name: "Regular", price: 110, isAvailable: true, sortOrder: 0 }, { id: id(902), name: "Large", price: 145, isAvailable: true, sortOrder: 1 }] : [],
  }));
}
const orders = [0, 1, 2].map((i) => ({
  id: id(601 + i), orderNumber: "SV-10" + (41 + i), customerName: ["Aya Hassan", "Omar Ali", "Salma Nabil"][i],
  customerPhone: "+201001234567", customerEmail: null, deliveryAddress: "12 Nile Street",
  city: "Cairo", items: [{ productId: id(301), name: "Charcoal chicken", variantName: "Regular",
    unitPrice: 110, quantity: 2, imageUrl: null, notes: "No onions" }],
  subtotal: 220, deliveryFee: 25, total: 245, status: i === 2 ? "delivered" : "pending",
  source: "website", submissionMethod: i === 1 ? "whatsapp" : "direct", notes: "Ring bell",
  createdAt: "2026-10-18T12:00:00.000Z", updatedAt: "2026-10-18T12:00:00.000Z",
  deliveredAt: i === 2 ? "2026-10-18T12:30:00.000Z" : null,
}));
const metrics = { totalOrders: 3, deliveredOrders: 1, pendingOrders: 2, cancelledOrders: 0,
  ordersDeliveredInPeriod: 1, deliveredOrderValue: 245, deliveredSubtotal: 220, deliveredDeliveryFees: 25,
  averageDeliveredOrderValue: 245, cancellationRate: 0, deliveryCompletionRate: 33.3 };
const trend = ["18", "19", "20"].map((day, i) => ({
  date: "2026-10-" + day, bucketStart: "2026-10-" + day + "T00:00:00.000Z", ordersCreated: i === 2 ? 1 : i * 2,
  ordersDelivered: i === 1 ? 1 : 0, deliveredOrderValue: i === 1 ? 245 : 0, averageDeliveredOrderValue: i === 1 ? 245 : 0,
}));
function stats(section, query) {
  const meta = { period: query.get("period"), from: "2026-09-21T00:00:00.000Z", toExclusive: "2026-10-21T00:00:00.000Z", granularity: "day", currency: "EGP" };
  if (section === "overview") return { ...meta, ...Object.fromEntries(Object.entries(metrics).map(([key, current]) => [key,
    { current, previous: 0, absoluteChange: current, percentageChange: null }])), sparklines: { totalOrders: [], deliveredOrderValue: [] } };
  if (section === "trends") return { ...meta, series: trend, previousSeries: [] };
  if (section === "top-products") return { ...meta, rankBy: query.get("rankBy"), limit: Number(query.get("limit")), products: [
    { rank: 1, productId: id(301), productName: "Charcoal chicken", quantitySold: 2, deliveredItemValue: 220 }],
    mostFrequentlyOrderedProduct: { productId: id(301), productName: "Charcoal chicken" } };
  if (section === "breakdowns") return { ...meta, totalOrders: 3,
    statuses: [{ key: "pending", label: "Pending", count: 2, percentage: 66.7 }, { key: "delivered", label: "Delivered", count: 1, percentage: 33.3 }, { key: "cancelled", label: "Cancelled", count: 0, percentage: 0 }],
    submissionMethods: [{ key: "direct", label: "Direct", count: 2, percentage: 66.7 }, { key: "whatsapp", label: "WhatsApp", count: 1, percentage: 33.3 }] };
  const cells = Array.from({ length: 168 }, (_, i) => ({ weekday: Math.floor(i / 24), hour: i % 24, orders: [12, 35, 88].includes(i) ? 1 : 0 }));
  return { ...meta, totalOrders: 3, cells, insights: { busiestWeekday: { weekday: 0, orders: 1 }, busiestHour: { hour: 12, orders: 1 }, highestActivityCell: cells[12] } };
}

let authenticated = true;
let productFailure = false;
let productDelay = 0;
const pagination = (key, entries, query) => {
  const page = Number(query.get("page") ?? 1), limit = Number(query.get("limit") ?? 12);
  return { [key]: entries.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total: entries.length, hasNext: page * limit < entries.length } };
};

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const ticket = ++sequence;
    pending.set(ticket, { resolve, reject });
    socket.send(JSON.stringify({ id: ticket, method, params }));
  });
}

async function handle({ requestId, request }) {
  const url = new URL(request.url);
  const { pathname: path, searchParams: query } = url;
  const method = request.method;
  let result, status = 200;
  const payload = request.postData && request.postData.startsWith("{") ? JSON.parse(request.postData) : {};
  requests.push({ path, method, query: url.search, payload });
  if (path === "/api/auth/me" || path === "/api/auth/login") {
    if (path.endsWith("login")) authenticated = true;
    result = { user, restaurant };
    if (!authenticated) status = 401;
  } else if (path === "/api/auth/logout") { authenticated = false; status = 204; }
  else if (path === "/api/auth/csrf") result = { csrfToken: "a".repeat(64) };
  else if (path === "/api/owner/media/capabilities") result = { available: true };
  else if (path.startsWith("/api/owner/media/products/")) {
    const [, , , , , productId, gallery, assetId] = path.split("/");
    const product = products.find((entry) => entry.id === productId);
    if (method === "PUT" && product) {
      if (gallery) product.images.push(replacementImage);
      else product.imageUrl = replacementImage;
      result = { url: replacementImage };
    } else if (method === "DELETE" && product) {
      if (gallery) product.images = product.images.filter((url) => !url.includes(assetId));
      else product.imageUrl = null;
      status = 204;
    } else { unexpected.push(method + " " + path); status = 404; }
  }
  else if (path.includes("/media/") && path.startsWith("/api/public/")) {
    const badge = '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192"><rect width="192" height="192" fill="#d9ae7e"/><circle cx="96" cy="96" r="74" fill="#f9e2be"/><circle cx="96" cy="96" r="53" fill="#b86a3d"/><path d="M51 105q45-95 90 0-45 65-90 0" fill="#633723"/><path d="M58 90l72 23m-65-44 65 25m-59 30 39 11" stroke="#d7964b" stroke-width="6"/><circle cx="52" cy="138" r="13" fill="#507248"/></svg>';
    return send("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "image/svg+xml" }], body: Buffer.from(badge).toString("base64") });
  } else if (path.startsWith("/api/owner/stats/")) result = stats(path.split("/").at(-1), query);
  else if (path === "/api/owner/restaurant") {
    if (method === "PATCH") {
      const { branding, socialLinks, deliverySettings, ...fields } = payload;
      Object.assign(restaurant, fields);
      if (branding) Object.assign(restaurant.branding, branding);
      if (socialLinks) Object.assign(restaurant.socialLinks, socialLinks);
      if (deliverySettings) Object.assign(restaurant.deliverySettings, deliverySettings);
    }
    result = { restaurant };
  } else {
    const match = /^\/api\/owner\/(products|categories|orders)(?:\/([^/]+))?(?:\/status)?$/.exec(path);
    if (match) {
      const [, key, identifier] = match;
      const entries = { products, categories, orders }[key];
      const type = { products: "product", categories: "category", orders: "order" }[key];
      const entry = entries.find((item) => item.id === identifier);
      if (method === "PATCH" && entry) { Object.assign(entry, payload); result = { [type]: entry }; }
      else if (method === "DELETE" && entry) { entries.splice(entries.indexOf(entry), 1); status = 204; }
      else if (method === "POST") {
        const created = { ...payload, id: id(1000 + entries.length), slug: "new-fixture" };
        entries.unshift(created); result = { [type]: created }; status = 201;
      } else if (identifier) result = { [type]: entry };
      else {
        let filtered = entries;
        for (const field of ["categoryId", "isAvailable", "isFeatured", "orderNumber", "submissionMethod"]) {
          if (query.has(field)) filtered = filtered.filter((item) => String(item[field]) === query.get(field));
        }
        if (query.has("statusGroup")) filtered = filtered.filter((item) => item.status === query.get("statusGroup"));
        if (query.get("sort") === "-sortOrder") filtered = [...filtered].reverse();
        result = pagination(key, filtered, query);
        if (key === "products") {
          if (productDelay) await new Promise((resolve) => setTimeout(resolve, productDelay));
          if (productFailure) status = 503;
        }
      }
    } else {
      unexpected.push(method + " " + path);
      status = 500;
      result = {};
    }
  }
  return send("Fetch.fulfillRequest", { requestId, responseCode: status,
    responseHeaders: [{ name: "Content-Type", value: "application/json" }],
    ...(status === 204 ? {} : { body: Buffer.from(JSON.stringify(result)).toString("base64") }),
  });
}
socket.addEventListener("message", (event) => {
  const msg = JSON.parse(event.data);
  if (msg.method === "Fetch.requestPaused") {
    void handle(msg.params).catch((error) => { if (!/Invalid InterceptionId|Invalid Interception ID/.test(error.message)) unexpected.push(error.message); });
  }
  const entry = pending.get(msg.id);
  if (!entry) return;
  pending.delete(msg.id);
  if (msg.error) entry.reject(new Error(msg.error.message));
  else entry.resolve(msg.result);
});

async function js(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}
async function until(expression) {
  for (let i = 0; i < 200; i++) {
    try { if (await js("Boolean(" + expression + ")")) return; } catch (error) {
      if (!/context|navigation/i.test(error.message)) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error("Timed out: " + expression + " on " + await js("location.href + ' ' + document.body?.innerText.slice(0, 350)"));
}
const visible = "(e) => e.getClientRects().length > 0";
async function navigate(locale, route, expected) {
  const marker = JSON.stringify(expected.toLowerCase());
  await send("Page.navigate", { url: base + "/" + locale + "/dashboard" + (route ? "/" + route : "") });
  await until("document.readyState === 'complete' && document.body?.innerText.toLowerCase().includes(" + marker + ")");
  await js("document.fonts.ready.then(() => true)");
}
async function size(width, height = width < 768 ? 844 : 900) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 768 });
  await send("Emulation.setTouchEmulationEnabled", { enabled: width < 768 });
}
async function theme(value) {
  await js("localStorage.setItem('savora-theme', " + JSON.stringify(value) + ")");
}
async function shot(name) {
  if (visualMatrix) await js("Promise.all([...document.querySelectorAll('.owner-brand-mark img')].map(img => img.decode().catch(() => {}))).then(() => true)");
  const image = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(join(output, phase + "-" + name + ".png"), Buffer.from(image.data, "base64"));
}
function textButton(name, scope = "body") {
  return "[...document.querySelector(" + JSON.stringify(scope) + ").querySelectorAll('button')].filter(" + visible + ").find(e => e.textContent.trim() === " + JSON.stringify(name) + ")";
}
async function click(selector) {
  await until("(() => { const control = " + selector + "; if (!control || control.matches(':disabled')) return false; control.focus(); control.click(); return true; })()");
}
async function snapshot(route, locale, width, mode) {
  const result = await js("(() => { const box = e => Math.round(e.getBoundingClientRect().height); const main = document.querySelector('main'); const rows = [...main.querySelectorAll('article')].filter(e => e.getClientRects().length); return { viewport: innerWidth, client: document.documentElement.clientWidth, doc: document.documentElement.scrollWidth, theme: document.documentElement.dataset.theme, dir: document.dir, height: main.scrollHeight, header: document.querySelector('header') ? box(document.querySelector('header')) : null, firstRow: rows[0] ? Math.round(rows[0].getBoundingClientRect().top) : null, rows: rows.slice(0, 6).map(box), wholeRows: rows.filter(e => e.getBoundingClientRect().bottom <= innerHeight).length, title: document.querySelector('header h1')?.textContent, titleClips: Boolean(document.querySelector('header h1') && document.querySelector('header h1').scrollWidth > document.querySelector('header h1').clientWidth), desktopTable: [...main.querySelectorAll('table')].some(e => e.getClientRects().length), documentImages: [...main.querySelectorAll('img')].map(e=>[e.getAttribute('src'), e.loading]) }; })()");
  if (visualMatrix) delete result.documentImages;
  measurements.push({ route: route || "overview", locale, width, mode, ...result });
  if (phase === "after") {
    assert.equal(result.doc, result.client, route + " / " + locale + " / " + width + " overflow");
    assert.equal(result.dir, locale === "ar" ? "rtl" : "ltr");
    assert.equal(result.theme, mode);
    assert.equal(result.titleClips, false);
    if (route !== "login") {
      const label = locale === "ar" ? (mode === "light" ? "التبديل للوضع الداكن" : "التبديل للوضع الفاتح")
        : (mode === "light" ? "Switch to dark mode" : "Switch to light mode");
      const toggle = button(label);
      assert.ok(await js("Boolean(" + toggle + ") && " + toggle + ".getBoundingClientRect().height >= 44"));
      if (width <= 412) assert.equal(result.header, 56, locale + " " + route + " mobile header");
    }
    if (width === 390 && ["products", "categories"].includes(route)) {
      const typicalHeight = route === "products" ? 113 : 80;
      assert.ok(result.rows.slice(0, 5).every((height) => Math.abs(height - typicalHeight) <= 2));
      assert.ok(result.wholeRows >= (route === "products" ? 5 : 6));
    }
    if (route !== "login") {
      assert.equal(await js("getComputedStyle(document.querySelector(\".owner-sidebar\")).display === \"none\""), width < 1024);
    }
  }
}
const expected = {
  en: { "": "Orders Performance", orders: "Aya Hassan", products: "Charcoal chicken", categories: "From the grill", settings: "Restaurant Name" },
  ar: { "": "نشاط الطلبات", orders: "Aya Hassan", products: "فراخ مشوية على الفحم", categories: "From the grill", settings: "اسم المطعم" },
};

const dialog = "dialog[open]:last-of-type";
const button = (label) => "[...document.querySelectorAll('button[aria-label=' + CSS.escape(" + JSON.stringify(label) + ") + ']')].find(" + visible + ")";
const opened = (label) => "[...document.querySelectorAll('dialog[open]')].some(e => e.textContent.includes(" + JSON.stringify(label) + "))";
async function escape() {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
}
async function fill(id, text) {
  const el = "document.getElementById(" + JSON.stringify(id) + ")";
  await js("(() => { const field = " + el + "; field.focus(); field.select(); })()");
  if (text) await send("Input.insertText", { text });
  else {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 });
  }
}
async function select(selector, value) {
  await js("(() => { const field = document.querySelector(" + JSON.stringify(selector) + "); field.value = " + JSON.stringify(value) + "; field.dispatchEvent(new Event('change', { bubbles: true })); })()");
}
async function assertDialogFits() {
  assert.equal(await js("(() => {const active = [...document.querySelectorAll('dialog[open]')].at(-1); const b=active.getBoundingClientRect(); return b.width<=innerWidth && b.bottom<=innerHeight+1 && active.scrollWidth<=active.clientWidth;})()"), true);
}
const getMutations = (method, path) => requests.filter((entry) => entry.method === method && entry.path.startsWith(path));
async function runInteractions() {
  await size(390);
  await theme("dark");
  for (const count of [10, 50, 100]) {
    seed(count);
    const before = requests.length;
    await navigate("en", "products", "Charcoal chicken");
    const countRows = "document.querySelectorAll('.owner-product-row').length";
    assert.equal(await js(countRows), Math.min(12, count));
    const listCalls = () => requests.slice(before).filter((r) => r.method === "GET" && r.path === "/api/owner/products");
    assert.equal(listCalls().length, 1);
    assert.equal(new URLSearchParams(listCalls()[0].query).get("limit"), "12");
    const first = await js("document.querySelector('.owner-product-row h2').textContent");
    if (count > 12) {
      await click(textButton("Next"));
      await until("document.querySelector('.owner-product-row h2')?.textContent !== " + JSON.stringify(first) + " && Boolean(document.querySelector('.owner-product-row h2'))");
      assert.equal(await js(countRows), 12);
      assert.equal(listCalls().length, 2);
      assert.equal(new URLSearchParams(listCalls()[1].query).get("page"), "2");
      await click(textButton("Previous"));
      await until("document.querySelector('.owner-product-row h2')?.textContent === " + JSON.stringify(first));
    }
    interactions.push({ catalog: count, limit: 12, listRequests: listCalls().length });
  }

  assert.equal(await js("document.querySelector('.owner-product-row').textContent.includes('110.00')"), true);
  assert.equal(await js("document.querySelector('.owner-product-row').textContent.includes('Served with house')"), false);
  assert.equal(await js("document.querySelector('.owner-product-row img').getAttribute('src').endsWith('/small')"), true);
  assert.equal(await js("document.querySelectorAll('.owner-product-row img').length < document.querySelectorAll('.owner-product-row').length"), true);
  await click("document.querySelector('.owner-filter-trigger')");
  await select("select[aria-label='Filter by availability']", "false");
  await until("Boolean(document.querySelector('.owner-status--negative')) && !document.querySelector('.owner-status--positive')");
  await click("document.querySelector('.owner-filter-trigger')");
  assert.equal(await js("document.querySelector('.owner-filter-count').textContent"), "1");
  await click("document.querySelector('.owner-filter-trigger')");
  await select("select[aria-label='Filter by availability']", "all");
  await until("Boolean(document.querySelector('.owner-status--positive'))");

  const more = button("More actions for Charcoal chicken");
  await click(more);
  await until("Boolean(document.querySelector('dialog[open]'))");
  await assertDialogFits();
  await shot("en-390-product-actions");
  assert.ok(await js(more + ".getBoundingClientRect().height >= 44"));
  assert.ok(await js("document.activeElement.closest('dialog').open"));
  for (let i = 0; i < 7; i++) {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    assert.ok(await js("document.activeElement === document.body || Boolean(document.activeElement.closest('dialog[open]'))"));
  }
  await escape();
  await until("!document.querySelector('dialog[open]')");
  assert.ok(await js("document.activeElement === " + more));

  await click(more);
  await click(textButton("Manage images", dialog));
  await until(opened("Edit image links"));
  await until("document.querySelector('dialog[open] input[type=file]')");
  await js("(async () => { const el = document.querySelector('dialog[open] input[type=file]'); const canvas = document.createElement('canvas'); canvas.width = canvas.height = 16; const blob = await new Promise(resolve => canvas.toBlob(resolve)); const data = new DataTransfer(); data.items.add(new File([blob], 'fixture.png', {type:'image/png'})); el.files=data.files; el.dispatchEvent(new Event('change', {bubbles:true})); })()");
  await click(textButton("Replace image", dialog));
  await until("[...document.querySelectorAll('dialog[open] img')].some(e => e.src.includes(" + JSON.stringify(id(91)) + "))");
  assert.equal(getMutations("PUT", "/api/owner/media/products/").length, 1);
  await click(textButton("Remove uploaded image", dialog));
  await until("![...document.querySelectorAll('dialog[open] img')].some(e => e.src.includes(" + JSON.stringify(id(91)) + "))");
  assert.equal(getMutations("DELETE", "/api/owner/media/products/").length, 1);
  await click(textButton("Edit image links", dialog));
  await until("document.activeElement.id === 'product-imageUrl'");
  await escape();
  await click(button("Edit Charcoal chicken"));
  await until("document.querySelector('#product-name')?.value === 'Charcoal chicken'");
  assert.ok(await js("document.querySelector('#product-description').value.includes('Served with house')"));
  assert.ok(await js("document.querySelector('dialog').textContent.includes('Add variant')"));
  await click(textButton("Move down", dialog));
  await fill("product-name", "Charcoal chicken special");
  await size(320, 420);
  await assertDialogFits();
  await js("document.querySelector('#product-imageUrl').focus()");
  await until("document.activeElement.id === 'product-imageUrl' && document.activeElement.getBoundingClientRect().bottom <= visualViewport.height");
  await shot("en-320-product-editor-short-viewport");
  await size(390);
  await click(textButton("Save Product", dialog));
  await until("!document.querySelector('dialog[open]') && document.body.innerText.includes('Charcoal chicken special')");
  assert.ok(getMutations("PATCH", "/api/owner/products").at(-1).payload.variants);
  await click(button("More actions for Charcoal chicken special"));
  await click(textButton("Unfeature", dialog));
  await until("!document.querySelector('.owner-product-row .owner-featured') || !document.querySelector('.owner-product-row').querySelector('.owner-featured')");
  await click(button("More actions for Charcoal chicken special"));
  await click(textButton("Make unavailable", dialog));
  await until("document.querySelector('.owner-product-row .owner-status--negative')");
  await click(button("More actions for Charcoal chicken special"));
  await click(textButton("Delete", dialog));
  await until(opened("Delete Product"));
  assert.equal(getMutations("DELETE", "/api/owner/products").length, 0);
  await shot("en-390-delete-confirmation");
  await click(textButton("Delete Product", dialog));
  await until("!document.body.innerText.includes('Charcoal chicken special') || Boolean(document.querySelector('[role=status]'))");
  assert.equal(getMutations("DELETE", "/api/owner/products").length, 1);
  await click(textButton("Add Product"));
  await until("document.querySelector('#product-name')?.value === ''");
  await click(textButton("Save Product", dialog));
  await until("document.activeElement.id === 'product-name' && document.querySelector('#product-name').ariaInvalid === 'true'");
  await fill("product-name", "Lemon herb bowl");
  await fill("product-price", "155");
  await click(textButton("Save Product", dialog));
  await until("document.querySelector('.owner-product-row h2')?.textContent === 'Lemon herb bowl'");
  assert.equal(getMutations("POST", "/api/owner/products").length, 1);
  await js("document.querySelector('main input[type=search]').focus()");
  await send("Input.insertText", { text: "No fixture matches this search" });
  await until("document.body.innerText.includes('No products match on this page')");
  await click(button("Clear search"));
  await until("Boolean(document.querySelector('.owner-product-row'))");
  interactions.push("Product actions, focus restore, image replacement/removal, variant edit, validation, creation and search");

  seed(0);
  productDelay = 800;
  await send("Page.navigate", { url: base + "/en/dashboard/products" });
  await until("Boolean(document.querySelector('[aria-label=\"Loading products\"]'))");
  await until("document.body.innerText.includes('No products found')");
  productFailure = true;
  productDelay = 0;
  await navigate("en", "products", "Could not load products");
  productFailure = false;
  await click(textButton("Retry", "main"));
  await until("document.body.innerText.includes('No products found')");
  interactions.push("Product loading, empty and error recovery");

  categories = makeCategories();
  await navigate("en", "categories", "From the grill");
  await select("select[aria-label='Category sort']", "-sortOrder");
  await until("document.querySelector('.owner-category-row h2')?.textContent.includes('Seasonal dishes')");
  await click(button("More actions for From the grill"));
  await click(textButton("Change image", dialog));
  await until("document.activeElement.id === 'category-imageUrl'");
  await fill("category-imageUrl", image);
  await click(textButton("Save Category", dialog));
  await until("!document.querySelector('dialog[open]')");
  await click(button("Edit From the grill"));
  await until("Boolean(document.getElementById('category-sortOrder'))");
  assert.equal(await js("document.querySelector('#category-sortOrder').inputMode"), "numeric");
  await escape();
  await click(button("More actions for From the grill"));
  await click(textButton("Deactivate", dialog));
  await until("[...document.querySelectorAll('.owner-category-row')].some(e=>e.innerText.includes('From the grill')&&e.innerText.includes('Inactive'))");
  await click(button("More actions for From the grill"));
  await click(textButton("Delete", dialog));
  await until(opened("Delete Category"));
  assert.equal(getMutations("DELETE", "/api/owner/categories").length, 0);
  await click(textButton("Delete Category", dialog));
  await until("!document.querySelector('dialog[open]')");
  assert.equal(getMutations("DELETE", "/api/owner/categories").length, 1);
  await click(textButton("Add Category"));
  await until("Boolean(document.getElementById('category-name'))");
  await fill("category-name", "Bakery");
  await click(textButton("Save Category", dialog));
  await until("document.body.innerText.includes('Bakery') && !document.querySelector('dialog[open]')");
  interactions.push("Category sorting, image URL, edit, deactivation, confirmation, deletion and creation");

  await navigate("en", "orders", "Aya Hassan");
  await click(textButton("Mark as Delivered", "[data-testid=owner-orders-list]"));
  await until("Boolean(document.querySelector('[data-testid=status-confirmation]'))");
  assert.equal(getMutations("PATCH", "/api/owner/orders").length, 0);
  await click(textButton("Confirm Status", dialog));
  await until("document.body.innerText.includes('updated.')");
  assert.deepEqual(getMutations("PATCH", "/api/owner/orders").at(-1).payload, { status: "delivered" });
  await escape();
  await click("document.querySelector('.owner-filter-trigger')");
  await select(".owner-filter-fields select", "whatsapp");
  await until("document.querySelectorAll('.owner-order-row').length === 1 && document.querySelector('.owner-order-row').textContent.includes('Omar Ali')");
  await click(textButton("Reset", ".owner-filter-fields"));
  await until("document.querySelectorAll('.owner-order-row').length === 3");
  interactions.push("Order details, canonical status confirmation, WhatsApp filtering and reset");

  categories = makeCategories();
  seed(10);
  await navigate("en", "settings", "Restaurant Name");
  assert.equal(await js("document.querySelector('#settings-phone').inputMode"), "tel");
  await click("[...document.querySelectorAll('summary')].find(e=>e.textContent.includes('Social links and WhatsApp'))");
  assert.equal(await js("document.querySelector('#settings-whatsapp').inputMode"), "tel");
  await click("[...document.querySelectorAll('summary')].find(e=>e.textContent === 'Appearance')");
  await fill("settings-primaryColor", "#badcolor");
  await size(320);
  await click(textButton("Save Settings"));
  await until("document.activeElement.id === 'settings-primaryColor' && document.activeElement.ariaInvalid === 'true'");
  assert.equal(getMutations("PATCH", "/api/owner/restaurant").length, 0);
  await fill("settings-primaryColor", "#914012");
  await click(textButton("Save Settings"));
  await until("document.body.innerText.includes('Settings saved')");
  assert.equal(getMutations("PATCH", "/api/owner/restaurant").at(-1).payload.branding.primaryColor, "#914012");
  await click("[...document.querySelectorAll('summary')].find(e=>e.textContent === 'Storefront and menu images')");
  await click(button("Enlarge Storefront hero image URL"));
  await assertDialogFits();
  await escape();
  restaurant.onlineOrderingEnabled = false;
  await navigate("en", "settings", "Digital Menu Only");
  assert.equal(await js("document.querySelector('#settings-whatsapp').inputMode"), "tel");
  restaurant.onlineOrderingEnabled = true;
  interactions.push("Settings phone types, expandable validation, branding save, preview and Digital Menu Only");

  await navigate("en", "", "Order Activity");
  await select(".owner-heatmap-picker select", "12");
  assert.equal(await js("[...document.querySelectorAll('.owner-heatmap-cell')].filter(e=>e.getClientRects().length).length"), 28);
  await click("[...document.querySelectorAll('.owner-heatmap-cell')].find(e=>e.getClientRects().length)");
  await until("Boolean(document.querySelector('.owner-heatmap-cell[aria-pressed=true]'))");
  await click(button("Open dashboard menu"));
  await until("document.querySelector('dialog[open] [aria-current=page]')?.textContent === 'Overview'");
  await shot("en-320-navigation");
  await click("document.querySelector('dialog[open] a[href$=\"/dashboard/products\"]')");
  await until("location.pathname.endsWith('/dashboard/products') && document.querySelector('header h1')?.textContent === 'Products'");
  await until("document.querySelector('.owner-unread-dot')");
  await click(button("Notifications"));
  await until(opened("Check the Orders page"));
  assert.equal(await js("Boolean(document.querySelector('.owner-unread-dot'))"), false);
  assert.equal(await js("document.querySelector('dialog[open] a').getAttribute('href')"), "/en/dashboard/orders");
  await escape();
  await click(button("Owner account"));
  assert.equal(await js("document.querySelector('dialog[open] a').getAttribute('href')"), "/en/savora-demo");
  await escape();
  await click(button("Switch to light mode"));
  await until("document.documentElement.dataset.theme === 'light'");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: "new PerformanceObserver(() => { window.ownerFirstPaintTheme ??= document.documentElement.dataset.theme; }).observe({ type: 'paint', buffered: true });" });
  await navigate("en", "products", "Charcoal chicken");
  await until("window.ownerFirstPaintTheme === 'light'");
  await click(button("Open dashboard menu"));
  await click("document.querySelector('dialog[open] a[href$=\"/dashboard/settings\"]')");
  await until("location.pathname.endsWith('/dashboard/settings') && document.documentElement.dataset.theme === 'light'");
  await click(button("Owner account"));
  await click(textButton("Log out", dialog));
  await until("location.pathname.endsWith('/dashboard/login')");
  await send("Page.navigate", { url: base + "/en/dashboard/settings" });
  await until("location.pathname.endsWith('/dashboard/login') && Boolean(document.querySelector('#admin-email'))");
  assert.equal(await js("Boolean(document.querySelector('.owner-dashboard'))"), false);
  await fill("admin-email", user.email);
  await fill("admin-password", "fixture-password-only");
  await click(textButton("Login", "form"));
  await until("location.pathname.endsWith('/dashboard') && Boolean(document.querySelector('.owner-dashboard'))");
  interactions.push("Activity time range, active drawer navigation, unread notifications, first-paint theme and navigation persistence, logout, protected-route redirect and sign-in");
}

try {
  await send("Page.enable");
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await send("Fetch.enable", { patterns: [{ urlPattern: base + "/api/*", requestStage: "Request" }] });
  await size(390);
  seed(10);
  await navigate("en", "categories", expected.en.categories);
  const standardPairs = [["en", "dark"], ["ar", "light"]];
  const pairs = visualMatrix ? [...standardPairs, ["en", "light"], ["ar", "dark"]] : standardPairs;
  const widths = [390, 320, 360, 375, 412, 768, 1024, 1440];
  for (const [locale, mode] of pairs) {
    seed(10, locale);
    await theme(mode);
    for (const route of Object.keys(expected[locale])) {
      await navigate(locale, route, expected[locale][route]);
      for (const width of widths) {
        await size(width);
        await snapshot(route, locale, width, mode);
        if (visualMatrix ? (locale === "en" ? mode === "dark" : mode === "light") && [390, 1440].includes(width)
          : width === 390 || (phase === "after" && width === 1440 && locale === "en")) {
          await shot([locale, ...(visualMatrix ? [mode] : []), width, route || "overview"].join("-"));
        }
      }
      await size(390);
    }
    if (visualMatrix && (locale === "en" ? mode === "dark" : mode === "light")) {
      await click(button(locale === "ar" ? "فتح قائمة لوحة التحكم" : "Open dashboard menu"));
      await until("document.querySelector('dialog[open] [aria-current=page]')");
      await shot([locale, mode, "390", "drawer"].join("-"));
      await escape();
    }
  }
  authenticated = false;
  for (const [locale, mode] of pairs) {
    await theme(mode);
    await navigate(locale, "login", locale === "en" ? "Password" : "كلمة المرور");
    for (const width of widths) {
      await size(width);
      await snapshot("login", locale, width, mode);
      if (!visualMatrix && width === 390) await shot(locale + "-390-login");
    }
    await size(390);
  }
  authenticated = true;
  if (phase === "after") {
    // Interaction assertions follow the responsive matrix.
    await runInteractions();
  }
  assert.deepEqual(unexpected, []);
  process.stdout.write(phase + ": " + measurements.length + " viewport checks, " + interactions.length + " interaction groups passed.\n");
} finally {
  await writeFile(join(output, phase + "-measurements.json"), JSON.stringify({ measurements, interactions, unexpected }, null, 2) + "\n");
  socket.close();
}
