import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// SAVORA_URL_BASELINE_FRONTEND points to a clean archived HEAD build using the same API origin.
const baseline = process.env.SAVORA_URL_BASELINE_FRONTEND;
assert.ok(baseline, 'An independently built baseline is required');
const root = resolve(import.meta.dirname, '..');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const fixture = (await readFile(resolve(root, 'test/phase101-visual-api.mjs'), 'utf8'))
  .replace('createServer((request, response) => {', 'let count = 0; createServer(async (request, response) => {')
  .replace('const url = new URL(request.url, "http://localhost");', `const url = new URL(request.url, "http://localhost");
    if (url.pathname === '/__requests') { response.end(JSON.stringify({ count })); count = 0; return; }
    count++; await new Promise(resolve => setTimeout(resolve, 30));`)
  .replace('.listen(5179,', '.listen(5187,');
const api = spawn(process.execPath, ['--input-type=module', '-e', fixture], { stdio: 'ignore' });
const env = { ...process.env, NEXT_PUBLIC_SAVORA_API_BASE_URL: 'http://127.0.0.1:5187', SAVORA_INTERNAL_API_URL: 'http://127.0.0.1:5187' };
const apps = [root, baseline].map((cwd, index) => spawn(process.execPath,
  [resolve(root, 'node_modules/next/dist/bin/next'), 'start', '--port', String(3118 + index)], { cwd, env, stdio: 'ignore' }));
const counts = async () => (await (await fetch('http://127.0.0.1:5187/__requests')).json()).count;
const median = values => values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)];
try {
  for (const [port, prefix] of [[3118, ''], [3119, '/r']]) {
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { if ((await fetch(`http://localhost:${port}/en${prefix}/phase101-classic/menu`)).ok) { ready = true; break; } } catch { /* startup */ }
      await delay(100);
    }
    assert.ok(ready, `app ${port} started`);
  }
  const samples = [];
  for (const [index, theme] of ['classic', 'aqua', 'cafe', 'luxury'].entries()) {
    for (const locale of ['en', 'ar']) {
      const slug = `phase10${index + 1}-${theme}`;
      for (const kind of ['document', 'rsc']) {
        const pair = { theme, locale, kind, baseline: [], candidate: [], baselineApi: [], candidateApi: [] };
        for (let round = 0; round < 7; round++) {
          for (const name of round % 2 ? ['candidate', 'baseline'] : ['baseline', 'candidate']) {
            const port = name === 'baseline' ? 3119 : 3118;
            const prefix = name === 'baseline' ? '/r' : '';
            await counts();
            const start = performance.now();
            const response = await fetch(`http://localhost:${port}/${locale}${prefix}/${slug}/menu${kind === 'rsc' ? '?_rsc' : ''}`, {
              redirect: 'manual', headers: kind === 'rsc' ? { RSC: '1' } : {},
            });
            assert.equal(response.status, 200, `${name}/${locale}/${theme}/${kind}: ${response.headers.get('location')}`);
            await response.text();
            const elapsed = performance.now() - start;
            const apiCount = await counts();
            if (round) { pair[name].push(elapsed); pair[`${name}Api`].push(apiCount); }
          }
        }
        assert.deepEqual(pair.candidateApi, pair.baselineApi, `${theme}/${locale}/${kind}: unchanged API reads`);
        samples.push({ theme, locale, kind, baselineMedianMs: +median(pair.baseline).toFixed(2),
          candidateMedianMs: +median(pair.candidate).toFixed(2), apiReads: pair.candidateApi[0] });
      }
    }
  }
  const baselineMedian = median(samples.map(sample => sample.baselineMedianMs));
  const candidateMedian = median(samples.map(sample => sample.candidateMedianMs));
  assert.ok(candidateMedian <= baselineMedian * 1.2 + 10, 'no material local SSR/RSC latency regression (20% + 10ms noise allowance)');
  const report = { baselineCommit: process.env.SAVORA_URL_BASELINE_SHA, apiLatencyMs: 30,
    roundsAfterWarmup: 6, samples, aggregateMedianMs: { baseline: baselineMedian, candidate: candidateMedian },
    normalNavigationRedirects: 0, scope: 'Local production menu document + RSC requests; not an Internet/Core Web Vitals benchmark' };
  const output = resolve(root, '../docs/clean-restaurant-urls-performance.json');
  await writeFile(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
} finally { apps.forEach(app => app.kill()); api.kill(); }
