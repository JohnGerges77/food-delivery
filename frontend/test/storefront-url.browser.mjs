import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { once } from 'node:events';

// Isolated production Next + synthetic API. No MongoDB connection or real order POST.
const root = resolve(import.meta.dirname, '..');
const base = 'http://localhost:3118';
const profile = await mkdtemp(resolve(tmpdir(), 'savora-url-browser-'));
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check, label) {
  for (let attempt = 0; attempt < 150; attempt++) {
    try { if (await check()) return; } catch { /* startup or navigation */ }
    await delay(200);
  }
  throw new Error(`Timeout: ${label}`);
}
const fixture = (await readFile(resolve(root, 'test/phase101-visual-api.mjs'), 'utf8')).replace('.listen(5179,', '.listen(5187,');
const api = spawn(process.execPath, ['--input-type=module', '-e', fixture], { stdio: 'ignore' });
const app = spawn(process.execPath, [resolve(root, 'node_modules/next/dist/bin/next'), 'start', '--port', '3118'], {
  cwd: root, env: { ...process.env, SAVORA_SITE_URL: base,
    NEXT_PUBLIC_SAVORA_API_BASE_URL: 'http://127.0.0.1:5187', SAVORA_INTERNAL_API_URL: 'http://127.0.0.1:5187' }, stdio: 'ignore',
});
let chrome, socket, send, evaluate;
const posts = [];
const adminMutations = [];
let checkoutDisabled = false;
let allowSave;
let continueSave;
const navigationRedirects = [];
async function browser() {
  chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=9478', `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });
  await until(async () => (await fetch('http://127.0.0.1:9478/json/list')).ok, 'Chrome');
  const target = (await (await fetch('http://127.0.0.1:9478/json/list')).json()).find(item => item.type === 'page');
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await once(socket, 'open');
  let sequence = 0;
  const pending = new Map();
  send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }));
  });
  socket.addEventListener('message', async event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Network.requestWillBeSent' && message.params.redirectResponse) navigationRedirects.push(message.params.redirectResponse.url);
    if (message.method === 'Fetch.requestPaused') {
      const { requestId, request } = message.params;
      const pathname = new URL(request.url).pathname;
      if (pathname.startsWith('/api/admin/')) {
        const restaurant = { id: '507f1f77bcf86cd799439099', name: 'URL Test', slug: 'phase101-classic', currency: 'EGP',
          description: null, storefrontTheme: 'savora-classic', status: 'active',
          createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), owner: null };
        const result = pathname === '/api/admin/auth/me' ? { admin: { id: 'url-admin', email: 'admin@example.test' } } :
          pathname === '/api/admin/overview' ? { total: 1, active: 1, suspended: 0 } :
          pathname === '/api/admin/restaurants' ? { restaurants: [restaurant], page: 1, limit: 20, total: 1 } : { restaurant };
        if (!['GET', 'OPTIONS'].includes(request.method)) adminMutations.push(request);
        await send('Fetch.fulfillRequest', { requestId, responseCode: request.method === 'OPTIONS' ? 204 : 200,
          responseHeaders: [{ name: 'Content-Type', value: 'application/json' },
            { name: 'Access-Control-Allow-Origin', value: base }, { name: 'Access-Control-Allow-Credentials', value: 'true' }],
          body: request.method === 'OPTIONS' ? '' : Buffer.from(JSON.stringify(result)).toString('base64') }); return;
      }
      if (request.method === 'OPTIONS') {
        await send('Fetch.fulfillRequest', { requestId, responseCode: 204, responseHeaders: [
          { name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Methods', value: 'POST, OPTIONS' },
          { name: 'Access-Control-Allow-Headers', value: 'Content-Type, Idempotency-Key' },
        ] }); return;
      }
      assert.equal(request.method, 'POST');
      const body = JSON.parse(request.postData);
      posts.push({ url: request.url, body });
      if (allowSave) await allowSave;
      const method = body.submissionMethod;
      const result = checkoutDisabled ? { error: 'Online ordering is unavailable. Please contact the restaurant.' } : {
        order: { orderNumber: 'SV-URLTEST', status: 'pending', submissionMethod: method, currency: 'EGP',
          subtotal: 185, deliveryFee: 15, total: 200, savedInSavora: true },
        ...(method === 'whatsapp' ? { whatsapp: { url: 'https://wa.me/201000000000?text=saved', messageSent: false } } : {}),
      };
      await send('Fetch.fulfillRequest', { requestId, responseCode: checkoutDisabled ? 503 : 201,
        responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }],
        body: Buffer.from(JSON.stringify(result)).toString('base64') }); return;
    }
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.error) entry.reject(Error(message.error.message)); else entry.resolve(message.result);
  });
  evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  await send('Network.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*/api/public/restaurants/*/orders', requestStage: 'Request' }] });
}
async function closeBrowser() {
  const exited = once(chrome, 'exit');
  await Promise.race([send('Browser.close').catch(() => {}), exited]);
  await exited; socket.close(); await delay(500);
}
async function visit(path) {
  await send('Page.navigate', { url: base + path });
  await until(() => evaluate(`location.pathname === ${JSON.stringify(path)} && document.readyState === 'complete' && !!document.querySelector('main')`), path);
  await delay(300);
}
async function clickLink(path) {
  await evaluate(`document.querySelector('a[href=${JSON.stringify(path)}]').click()`);
  await until(() => evaluate(`location.pathname === ${JSON.stringify(path)}`), `link ${path}`);
  await delay(300);
}
async function addProduct(locale, slug, id) {
  await visit(`/${locale}/${slug}/menu/${id}`);
  await until(() => evaluate(`!![...document.querySelectorAll('main button')].find(button => /^(Add to cart|أضف إلى السلة)$/.test(button.textContent))`), 'purchase');
  await evaluate(`document.querySelector('main button') && [...document.querySelectorAll('main button')].find(button => /^(Add to cart|أضف إلى السلة)$/.test(button.textContent)).click()`);
  await until(() => evaluate(`!!localStorage.getItem('savora-cart-v2:${slug}')`), 'persisted cart');
}
async function checkout(locale, method, disabled = false) {
  const slug = 'phase101-classic';
  await addProduct(locale, slug, '507f1f77bcf86cd799439021');
  await visit(`/${locale}/${slug}/checkout`);
  await evaluate('window.open = () => null');
  for (const [name, value] of [['fullName', 'Synthetic Tester'], ['phone', '+201001234567'], ['address', 'Synthetic street'], ['city', 'Cairo']]) {
    await until(() => evaluate(`!!document.querySelector('[name=${name}]')`), name);
    await evaluate(`document.querySelector('[name=${name}]').focus()`); await send('Input.insertText', { text: value });
  }
  const next = async () => { await evaluate("document.querySelector('form button[type=submit]').click()"); await delay(150); };
  await next(); await next();
  await evaluate(`document.querySelector('input[value=${method}]').click()`);
  checkoutDisabled = disabled;
  allowSave = new Promise(resolve => { continueSave = resolve; });
  const count = posts.length;
  await next(); await until(() => posts.length === count + 1, 'checkout request');
  assert.equal(await evaluate("!!document.querySelector('[data-testid=checkout-confirmation]')"), false);
  assert.equal(await evaluate("!!document.querySelector('[data-testid=checkout-confirmation] a[href^=\"https://wa.me/\"]')"), false);
  assert.equal(posts.at(-1).body.submissionMethod, method);
  assert.ok(posts.at(-1).url.includes(`/api/public/restaurants/${slug}/orders`));
  assert.equal('total' in posts.at(-1).body, false);
  continueSave(); allowSave = null;
  await until(() => evaluate(`!!document.querySelector('[data-testid=${disabled ? 'checkout-error' : 'checkout-confirmation'}]')`), 'checkout result');
  if (disabled) {
    assert.equal(await evaluate("!!document.querySelector('[data-testid=checkout-confirmation]')"), false);
    assert.ok(await evaluate(`localStorage.getItem('savora-cart-v2:${slug}')`));
  } else {
    assert.equal(await evaluate(`localStorage.getItem('savora-cart-v2:${slug}')`), null);
    if (method === 'whatsapp') assert.equal(await evaluate("!!document.querySelector('[data-testid=checkout-confirmation] a[href^=\"https://wa.me/\"]')"), true);
  }
}

try {
  await until(async () => (await fetch(`${base}/en/phase101-classic`)).ok, 'Next');
  if (process.env.SAVORA_URL_BROWSER_PART !== 'dashboards') {
  const themes = ['classic', 'aqua', 'cafe', 'luxury'];
  for (const [index, theme] of themes.entries()) {
    const slug = `phase10${index + 1}-${theme}`;
    for (const locale of ['en', 'ar']) {
      for (const suffix of ['', '/menu', '/about', '/cart', '/checkout', '/menu/507f1f77bcf86cd799439021']) {
        // Café has its own product snapshot IDs.
        const path = suffix.replace('439021', theme === 'cafe' ? '439041' : '439021');
        const old = `${base}/${locale}/r/${slug}${path}?category=x&tag=a%20b&tag=c`;
        const redirected = await fetch(old, { redirect: 'manual' });
        assert.equal(redirected.status, 308, old);
        assert.equal(new URL(redirected.headers.get('location'), base).href, old.replace(`/${locale}/r/`, `/${locale}/`));
        const direct = await fetch(`${base}/${locale}/${slug}${path}`, { redirect: 'manual' });
        assert.equal(direct.status, 200);
        const html = await direct.text();
        assert.ok(html.includes(`rel="canonical" href="${base}/${locale}/${slug}${path}"`), 'canonical');
        assert.ok(html.includes(`property="og:url" content="${base}/${locale}/${slug}${path}"`), 'sharing URL');
      }
    }
    const sitemap = await fetch(`${base}/en/${slug}/sitemap.xml`);
    assert.equal(sitemap.status, 200); assert.doesNotMatch(await sitemap.text(), /\/r\/|\/cart|\/checkout/);
  }
  console.log('PASS 48 legacy redirects + query strings; 48 clean pages; SEO canonical/Open Graph; four tenant sitemaps.');
  await browser();
  console.log('Checking Chrome navigation for all themes...');
  for (const [index, theme] of themes.entries()) {
    const slug = `phase10${index + 1}-${theme}`;
    await visit(`/en/${slug}`);
    assert.equal(await evaluate("document.querySelector('[data-storefront-theme]').dataset.storefrontTheme"), `savora-${theme}`);
    assert.deepEqual(await evaluate("[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')).filter(h=>/^\\/(en|ar)\\/r\\//.test(h))"), []);
    await clickLink(`/en/${slug}/menu`);
    await clickLink(`/ar/${slug}/menu`);
    assert.equal(await evaluate('document.documentElement.dir'), 'rtl');
    await clickLink(`/ar/${slug}/about`);
    assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
  }
  await addProduct('en', 'phase101-classic', '507f1f77bcf86cd799439021');
  console.log('Restarting Chrome to verify persistent tenant carts...');
  await closeBrowser(); await browser();
  await visit('/ar/phase101-classic/cart');
  assert.match(await evaluate('document.querySelector("main").textContent'), /House beef burger/);
  console.log('Checking Direct, WhatsApp and disabled checkout...');
  await addProduct('en', 'phase102-aqua', '507f1f77bcf86cd799439022');
  await visit('/en/phase102-aqua/cart');
  assert.doesNotMatch(await evaluate('document.querySelector("main").textContent'), /House beef burger/);
  await visit('/en/phase101-classic/cart');
  assert.match(await evaluate('document.querySelector("main").textContent'), /House beef burger/);
  await checkout('en', 'direct');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await checkout('ar', 'whatsapp');
  await checkout('en', 'direct', true);
  assert.deepEqual(navigationRedirects, [], 'normal storefront navigation needs no redirects');
  console.log('PASS all themes EN/AR navigation; Product Details; full Chrome restart persistence; two isolated tenant carts; Direct/WhatsApp saved-only confirmation; disabled ordering retains cart. Normal navigation redirects: 0.');
  } else { await browser(); }
  // Existing dashboard regression scripts intercept all owner API traffic.
  await send('Fetch.disable');
  console.log('Checking Owner Orders and Analytics with isolated API mocks...');
  for (const file of ['owner-orders.browser.mjs', 'owner-analytics.browser.mjs']) {
    const source = (await readFile(resolve(root, 'test', file), 'utf8'))
      .replaceAll('await screenshot(', 'await Promise.resolve(')
      .replaceAll('*://localhost:5000/api/*', '*://*/api/*')
      .replace('throw new Error(`Timed out: ${label}`);', 'throw new Error(`Timed out: ${label}: ${await evaluate("JSON.stringify({svg:document.querySelectorAll(\\\"svg[role=img]\\\").length,text:document.body.innerText.slice(0,1500)})")} Requests=${JSON.stringify(requests)} Errors=${JSON.stringify(errors)}`);');
    const child = spawn(process.execPath, ['--input-type=module', '-e', source], {
      cwd: root, env: { ...process.env, SAVORA_CDP_PORT: '9478', SAVORA_STOREFRONT_URL: base }, stdio: 'inherit',
    });
    const [code] = await once(child, 'exit'); assert.equal(code, 0, file);
  }
  await send('Fetch.enable', { patterns: [{ urlPattern: '*/api/admin/*', requestStage: 'Request' }] });
  for (const locale of ['en', 'ar']) {
    await visit(`/${locale}/admin/restaurants/507f1f77bcf86cd799439099`);
    await until(() => evaluate(`!!document.querySelector('a[href="/${locale}/phase101-classic"]')`), 'Admin clean preview');
    await visit(`/${locale}/admin/restaurants/new`);
    for (const [name, value] of [['name', 'URL Test'], ['slug', 'admin'], ['ownerName', 'Owner'],
      ['ownerEmail', 'owner@example.test'], ['ownerPassword', 'Synthetic password 123!']]) {
      await until(() => evaluate(`!!document.querySelector('input[name=${name}]')`), name);
      await evaluate(`document.querySelector('input[name=${name}]').focus()`); await send('Input.insertText', { text: value });
    }
    await evaluate('document.querySelector("form").requestSubmit()');
    await until(() => evaluate('!!document.querySelector("[role=alert]")'), 'reserved slug feedback');
  }
  assert.deepEqual(adminMutations, [], 'reserved Admin slugs never reach a write API');
  console.log('PASS Platform Admin EN/AR preview and reserved-slug creation feedback.');
  await closeBrowser();
} finally { socket?.close(); chrome?.kill(); app.kill(); api.kill(); }
