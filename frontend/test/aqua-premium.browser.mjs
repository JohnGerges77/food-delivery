import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createHash } from "node:crypto";

const base = process.env.AQUA_WEB || "http://localhost:3127";
const api = process.env.AQUA_API || "http://127.0.0.1:5179";
const baseline = process.env.AQUA_BASELINE_WEB;
for (const origin of [base, api, baseline].filter(Boolean)) {
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname), "Only local fixture hosts are allowed");
}
assert.ok((await fetch(api + "/__settings")).ok, "Start the synthetic Aqua API first");
const port = 9479;
const out = process.env.AQUA_SCREENSHOTS || resolve(import.meta.dirname, "../../.taste-skill/aqua-visuals");
await mkdir(out, { recursive: true });
const directory = await mkdtemp(resolve(tmpdir(), "savora-aqua-chrome-"));
const chrome = spawn(process.env.AQUA_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--hide-scrollbars", "--remote-debugging-port=" + port, "--user-data-dir=" + directory, "about:blank",
], { stdio: "ignore" });
const delay = ms => new Promise(done => setTimeout(done, ms));
async function wait(condition, message) {
  let last;
  for (let i = 0; i < 140; i++) {
    try { if (await condition()) return; } catch (error) { last = error; }
    await delay(150);
  }
  throw new Error(message, { cause: last });
}
const report = { viewports: [], screenshots: [], colors: [], unchanged: [], timing: [] };
let socket;
try {
  let target;
  await wait(async () => {
    const response = await fetch("http://127.0.0.1:" + port + "/json/list");
    target = (await response.json()).find(tab => tab.type === "page");
    return target;
  }, "Chrome started");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await once(socket, "open");
  let sequence = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const reply = JSON.parse(event.data);
    const entry = pending.get(reply.id);
    if (!entry) return;
    pending.delete(reply.id);
    if (reply.error) entry.reject(new Error(reply.error.message)); else entry.resolve(reply.result);
  };
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      pending.set(++sequence, { resolve, reject });
      socket.send(JSON.stringify({ id: sequence, method, params }));
    });
  }
  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", {
      expression: `Promise.resolve((${expression})).then(value => value instanceof Node ? true : value)`,
      returnByValue: true, awaitPromise: true,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || expression);
    return result.result.value;
  }
  await send("Page.enable");
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  const width = value => send("Emulation.setDeviceMetricsOverride", {
    width: value, height: value < 600 ? 844 : 900, deviceScaleFactor: 1, mobile: value < 600,
  });
  const ready = selector => "document.readyState === 'complete' && document.querySelector(" + JSON.stringify(selector) + ")";
  async function visit(path, selector = '[data-storefront-theme="savora-aqua"] main h1', origin = base) {
    await send("Page.navigate", { url: origin + path });
    await wait(() => evaluate("location.pathname === " + JSON.stringify(new URL(origin + path).pathname) + " && " + ready(selector)), "Render " + path);
    await wait(() => evaluate("document.fonts.status === 'loaded' && !!Object.keys(document.querySelector('main')).find(k => k.startsWith('__react'))"), "Hydrate " + path);
  }
  async function screenshot(name, full = true) {
    if (full) await evaluate("window.scrollTo({ top: 0, behavior: 'instant' })");
    await evaluate(`(async () => {
      for (const img of document.images) img.loading = 'eager';
      await Promise.allSettled(Array.from(document.images, img => img.decode()));
      await document.fonts.ready;
    })()`);
    await delay(140);
    const { cssContentSize: rect } = await send("Page.getLayoutMetrics");
    const image = await send("Page.captureScreenshot", { format: "jpeg", quality: 86,
      ...(full && { captureBeyondViewport: true, clip: { x: 0, y: 0, width: rect.width, height: rect.height, scale: 1 } }),
    });
    const file = name + ".jpg";
    const bytes = Buffer.from(image.data, "base64");
    await writeFile(resolve(out, file), bytes);
    report.screenshots.push(file);
    return createHash("sha256").update(bytes).digest("hex");
  }
  async function type(selector, value) {
    await evaluate("document.querySelector(" + JSON.stringify(selector) + ").focus()");
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
    await send("Input.insertText", { text: value });
  }
  const click = selector => evaluate("document.querySelector(" + JSON.stringify(selector) + ").click()");
  const first = "00000000000000000000000b";
  const second = "00000000000000000000000c";
  const seed = "/en/aqua-market";
  const get = async url => (await fetch(url)).json();
  const sizes = process.env.AQUA_SKIP_MATRIX ? [] : [320, 360, 390, 430, 768, 1024, 1440, 1920];
  for (const pixels of sizes) {
    await width(pixels);
    for (const locale of ["en", "ar"]) {
      for (const [page, suffix] of [["home", ""], ["menu", "/menu"], ["about", "/about"], ["product", "/menu/" + first], ["cart", "/cart"], ["checkout", "/checkout"]]) {
        await visit(`/${locale}/aqua-market${suffix}`);
        const state = await evaluate(`({ width: innerWidth, scroll: document.documentElement.scrollWidth, rtl: document.documentElement.dir,
          font: getComputedStyle(document.querySelector("main h1")).fontFamily,
          primary: getComputedStyle(document.querySelector("[data-storefront-theme]")).getPropertyValue("--sf-primary").trim(),
          optimized: Array.from(document.images).some(i => i.src.includes("/_next/image")) })`);
        assert.equal(state.width, pixels);
        assert.ok(state.scroll <= pixels, `${pixels}/${locale}/${page} overflows: ${state.scroll}`);
        assert.equal(state.rtl, locale === "ar" ? "rtl" : "ltr");
        if (locale === "ar") assert.match(state.font, /tajawal/i, page);
        assert.equal(state.primary, "#00d9df");
        assert.equal(state.optimized, false);
        report.viewports.push({ pixels, locale, page });
        if ([390, 1440].includes(pixels) && !["cart", "checkout"].includes(page)) await screenshot(`${locale}-${pixels}-${page}`);
      }
    }
    console.log("Responsive sweep passed", pixels);
  }
  await width(1440);
  await visit("/en/aqua-harbor");
  assert.match(await evaluate("document.querySelector('main').textContent"), /Harbor & Tide|Grilled seafood/);
  assert.match(await evaluate("document.querySelector('main img').src"), /\/whyChooseUs\.webp$/);
  for (const [page, suffix] of [["home", ""], ["menu", "/menu"], ["about", "/about"]]) {
    await visit("/en/aqua-harbor" + suffix);
    await screenshot("harbor-1440-" + page);
  }
  await visit("/en/aqua-no-photo");
  assert.equal(await evaluate("!!document.querySelector('main header img')"), false);
  await screenshot("no-photo");
  await visit(seed);
  await evaluate("window.aquaNavbar = document.querySelector('nav')");
  await type("input[name=q]", "rice");
  await click('main form button[type="submit"]');
  await wait(() => evaluate("location.pathname.endsWith('/menu') && document.querySelectorAll('[data-menu-card]').length === 1"), "Home search filters menu");
  assert.match(await evaluate("document.querySelector('[data-menu-card]').textContent"), /Seasoned rice bowl/);
  assert.equal(await evaluate("window.aquaNavbar === document.querySelector('nav')"), true, "Search keeps the same navbar mounted");
  await visit(seed);
  await click('main a[href*="?category="]');
  await wait(() => evaluate("location.pathname.endsWith('/menu') && document.querySelectorAll('[data-menu-card]').length === 1"), "Home category filters menu");
  await visit(seed + "/menu");
  await click('header a[href="/ar/aqua-market/menu"]');
  await wait(() => evaluate("location.pathname === '/ar/aqua-market/menu' && document.documentElement.dir === 'rtl'"), "Language switch");
  await visit("/en/aqua-digital/menu");
  assert.equal(await evaluate("document.querySelectorAll('[data-product-action], header a[href$=\"/cart\"]').length"), 0);
  await visit("/en/aqua-digital/menu/" + second);
  assert.equal(await evaluate("document.querySelectorAll('main input, main button').length"), 0);
  assert.match(await evaluate("document.querySelector('main').textContent"), /Sizes and variants/);
  for (const path of ["/cart", "/checkout"]) {
    await send("Page.navigate", { url: base + "/en/aqua-digital" + path });
    await wait(() => evaluate("location.pathname === '/en/aqua-digital/menu'"), "Digital menu redirects from " + path);
  }
  const stale = await fetch(base + "/ar/r/aqua-market/menu?q=rice", { redirect: "manual" });
  assert.equal(stale.status, 308);
  assert.equal(new URL(stale.headers.get("location"), base).pathname + new URL(stale.headers.get("location"), base).search, "/ar/aqua-market/menu?q=rice");

  await visit(seed + "/menu/" + second);
  await click('main input[type="radio"]');
  await click('main button[aria-label="Increase quantity"]');
  await click('main button:not([aria-label])');
  await visit(seed + "/cart");
  assert.match(await evaluate("document.querySelector('main article').textContent"), /Large/);
  assert.ok(await evaluate("JSON.parse(localStorage.getItem('savora-cart-v2:aqua-market')).items.some(x => x.variantName === 'Large' && x.quantity === 2)"));
  await visit("/en/aqua-harbor/cart");
  assert.equal(await evaluate("document.querySelectorAll('main article').length"), 0);
  await visit(seed + "/cart");
  await click('main button[aria-label^="Remove "]');
  await wait(() => evaluate("document.querySelectorAll('main article').length === 0"), "Remove variant from cart");
  await screenshot("en-1440-cart-empty");

  for (const [locale, pixels, method] of [["en", 1440, "direct"], ["en", 390, "whatsapp"], ["ar", 1440, "direct"], ["ar", 390, "whatsapp"]]) {
    await width(pixels);
    const home = "/" + locale + "/aqua-market";
    await visit(home + "/menu");
    await click("[data-product-action]");
    await visit(home + "/cart");
    await wait(() => evaluate("document.querySelector('main article')"), "Cart filled");
    await screenshot(`${locale}-${pixels}-cart`);
    await visit(home + "/checkout");
    await screenshot(`${locale}-${pixels}-checkout`);
    const submit = 'main form button[type="submit"]';
    await click(submit);
    assert.ok(await evaluate("document.querySelector('[aria-invalid=true]')"), "required field validation");
    for (const [name, value] of [["fullName", "Fixture Guest"], ["phone", "+201001234567"], ["address", "Fixture Address"], ["city", "Cairo"]]) {
      await type('input[name="' + name + '"]', value);
    }
    await click(submit);
    await wait(() => evaluate("document.querySelector('[data-testid=checkout-review]')"), "Checkout review");
    await click(submit);
    await wait(() => evaluate("document.querySelector('[data-testid=checkout-methods]')"), "Checkout methods");
    await click('input[value="' + method + '"]');
    await evaluate("window.open = () => null");
    await click(submit);
    await wait(() => evaluate("!!document.querySelector('[data-testid=checkout-confirmation], [data-testid=checkout-error]')"), "Mock checkout response");
    assert.equal(await evaluate("document.querySelector('[data-testid=checkout-error]')?.textContent ?? null"), null);
    assert.match(await evaluate("document.querySelector('[data-testid=checkout-confirmation]').textContent"), /#1001/);
    assert.ok(await evaluate("!!document.querySelector('[data-testid=checkout-confirmation] a[href$=\"/menu\"]')"));
    assert.equal(await evaluate("!!document.querySelector('main aside')"), false, "Confirmed Aqua order hides the cleared cart");
    assert.equal(await evaluate("!!document.querySelector('[data-testid=checkout-confirmation] a[href^=\"https://wa.me/\"]')"), method === "whatsapp");
    assert.equal(await evaluate("localStorage.getItem('savora-cart-v2:aqua-market')"), null);
    await screenshot(`${locale}-${pixels}-confirmation-${method}`);
    await visit(home + "/about#contact");
    assert.equal(await evaluate("document.querySelector('#contact a[href^=\"tel:\"]').getAttribute('href')"), "tel:+201001234567");
    await screenshot(`${locale}-${pixels}-contact`);
  }
  console.log("Search, variants, cart isolation, Direct and WhatsApp, menu-only, 308 and contact passed");
  const swatches = { cyan: "#00bfd5", blue: "#2768e7", green: "#20884d", red: "#c92e41", purple: "#8149ba", gold: "#c89a29" };
  const keys = ["primary", "ocean-deep", "ocean-dark", "ocean-mid", "background", "surface-alt", "highlight", "accent-ink", "photo-ink", "border", "glint"];
  const palette = () => evaluate(`Object.fromEntries(${JSON.stringify(keys)}.map(key =>
    [key, getComputedStyle(document.querySelector('[data-storefront-theme]')).getPropertyValue('--sf-' + key).trim()]))`);
  async function settingsPage() { await visit("/en/dashboard/settings", "#settings-primaryColor"); }
  async function saveSettings() {
    await click('form button[type="submit"]');
    await wait(() => evaluate("document.body.textContent.includes('Settings saved')"), "Settings save acknowledged");
  }
  await width(1440);
  for (const [name, value] of Object.entries(swatches)) {
    await settingsPage();
    await type("#settings-primaryColor", value);
    if (name === "cyan") {
      await type("#settings-brandName", "Market Table Kitchen");
      await type("#settings-logoUrl", base + "/logo.webp");
      await type("#settings-heroImageUrl", base + "/best2.webp");
      await type("#settings-aboutImageUrl", base + "/best3.webp");
    }
    await saveSettings();
    const saved = await get(api + "/__settings");
    assert.equal(saved.branding.primaryColor, value);
    await visit(seed);
    const roles = await palette();
    assert.equal(roles.primary, value);
    if (name === "cyan") {
      assert.match(await evaluate("document.querySelector('nav').textContent"), /Market Table Kitchen/);
      assert.ok(await evaluate("document.querySelector('nav img').src.endsWith('/logo.webp')"));
      assert.ok(await evaluate("document.querySelector('main header img').src.endsWith('/best2.webp')"));
      await visit(seed + "/about");
      assert.ok(await evaluate("Array.from(document.images).some(i => i.src.endsWith('/best3.webp'))"));
      await visit(seed);
    }
    report.colors.push({ name, value, roles });
    await screenshot("color-" + name, false);
    await visit(seed + "/menu");
    await click("[data-product-action]");
    await visit(seed + "/cart");
    assert.equal((await palette()).primary, value);
    await visit(seed + "/checkout");
    assert.equal((await palette()).primary, value);
    if (name === "purple") await screenshot("purple-checkout");
    await visit(seed + "/cart");
    await click('main button[aria-label^="Remove "]');
  }
  await settingsPage();
  await evaluate("[...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Reset to Theme Default').click()");
  await saveSettings();
  await visit(seed);
  assert.deepEqual(await palette().then(p => [p.primary, p["ocean-deep"], p["ocean-dark"], p["ocean-mid"], p.background, p.glint]),
    ["#00d9df", "#031e28", "#04343f", "#075b68", "#edf7f8", "#00f2f5"]);
  assert.equal((await get(api + "/__settings")).branding.primaryColor, "");
  assert.equal((await get(api + "/__settings")).branding.brandName, "Market Table Kitchen");
  await screenshot("owner-reset");
  console.log("Six real Owner Settings color saves and reset passed against synthetic API");
  if (baseline) {
    for (const theme of ["classic", "cafe", "luxury"]) {
      for (const [locale, pixels] of [["en", 1440], ["ar", 390]]) {
        await width(pixels);
        const selector = '[data-storefront-theme="savora-' + theme + '"] main h1';
        await visit(`/${locale}/r/${theme}`, selector, baseline);
        const before = await screenshot(`baseline-${theme}-${locale}-${pixels}`, false);
        await visit(`/${locale}/${theme}`, selector);
        const after = await screenshot(`candidate-${theme}-${locale}-${pixels}`, false);
        report.unchanged.push({ theme, locale, pixels, pixelIdentical: before === after });
      }
    }
    for (const page of ["", "/menu", "/about", "/menu/" + first]) {
      const samples = { baseline: [], candidate: [] };
      const reads = { baseline: [], candidate: [] };
      for (let i = 0; i < 7; i++) {
        for (const label of i % 2 ? ["candidate", "baseline"] : ["baseline", "candidate"]) {
          const build = label === "baseline" ? baseline + "/en/r/aqua-harbor" : base + "/en/aqua-harbor";
          const before = await get(api + "/__counts");
          const start = performance.now();
          const response = await fetch(build + page, { redirect: "manual" });
          assert.equal(response.status, 200);
          const bytes = (await response.arrayBuffer()).byteLength;
          const ms = performance.now() - start;
          const after = await get(api + "/__counts");
          if (i) {
            samples[label].push({ ms, bytes });
            reads[label].push(Object.keys(after).filter(key => key.startsWith("/api/public/restaurants/aqua-harbor")).reduce((sum, key) => sum + after[key] - (before[key] ?? 0), 0));
          }
        }
      }
      const summarize = entries => {
        const sorted = entries.toSorted((a, b) => a.ms - b.ms);
        return { medianMs: +((sorted[2].ms + sorted[3].ms) / 2).toFixed(2), responseBytes: sorted[3].bytes };
      };
      report.timing.push({ page: page || "/", baseline: summarize(samples.baseline), candidate: summarize(samples.candidate), fixtureReads: reads });
    }
  }
  await writeFile(resolve(out, "results.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ widths: report.viewports.length, screenshots: report.screenshots.length, colors: report.colors.length,
    unchanged: report.unchanged, timing: report.timing, out }));
} finally {
  socket?.close();
  chrome.kill();
}
