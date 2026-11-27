import { AsyncLocalStorage } from 'node:async_hooks';
import { performance } from 'node:perf_hooks';

const scope = new AsyncLocalStorage();
const clients = new WeakSet();
const enteredModuleAt = performance.now();
const menuPath = /^\/api\/public\/restaurants\/[^/]+(?:\/(categories|catalog|products(?:\/[^/]+)?))?\/?$/;
const readCommands = new Set(['find', 'aggregate', 'count', 'distinct', 'getMore', 'listIndexes']);

function publicRoute(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return null;
  if (req.path === '/api/health') return 'health';
  const match = menuPath.exec(req.path);
  if (!match) return null;
  return match[1]?.startsWith('products/') ? 'product' : match[1] ?? 'restaurant';
}

export function createPublicTimingMiddleware() {
  let first = true;
  let lastLog = -Infinity;

  return (req, res, next) => {
    const route = publicRoute(req);
    if (!route) return next();

    const start = performance.now();
    const durations = Object.create(null);
    const timing = {
      durations,
      dispatch: start,
      add(name, ms) {
        if (Number.isFinite(ms) && ms >= 0) durations[name] = (durations[name] ?? 0) + ms;
      },
    };
    if (first) timing.add('module_age', start - enteredModuleAt);
    first = false;

    const originalJson = res.json;
    res.json = function timedJson(payload) {
      const serializeStart = performance.now();
      const send = this.send;
      this.send = function timedSend(body) {
        this.send = send;
        timing.add('serialize', performance.now() - serializeStart);
        timing.add('response_ready', performance.now() - start);
        this.set('Server-Timing', Object.entries(durations)
          .map(([name, ms]) => `${name};dur=${ms.toFixed(1)}`).join(', '));
        return send.call(this, body);
      };
      try { return originalJson.call(this, payload); }
      finally { this.send = send; }
    };

    res.once('finish', () => {
      const now = performance.now();
      if (durations.module_age === undefined && (now - start < 1500 || now - lastLog < 10_000)) return;
      lastLog = now;
      // Keep this schema fixed. Driver payloads, URLs, headers and errors are excluded.
      console.info(JSON.stringify({ event: 'public_timing', route, status: res.statusCode,
        ms: Object.fromEntries(Object.entries({ ...durations, total: now - start })
          .map(([name, ms]) => [name, Math.round(ms)])) }));
    });
    return scope.run({ timing }, next);
  };
}

export function recordPublicTiming(name, ms) {
  scope.getStore()?.timing.add(name, ms);
}

export function markExpressDispatch() {
  const state = scope.getStore();
  if (state) state.timing.dispatch = performance.now();
}

export function markPublicHandler() {
  const state = scope.getStore();
  if (state) state.timing.add('express', performance.now() - state.timing.dispatch);
}

export async function timePublicOperation(name, run) {
  const start = performance.now();
  try { return await run(); }
  finally { recordPublicTiming(name, performance.now() - start); }
}

export function timePublicDto(run) {
  const start = performance.now();
  try { return run(); }
  finally { recordPublicTiming('dto', performance.now() - start); }
}

export async function timeMongoRead(run) {
  const context = scope.getStore();
  if (!context) return run();
  const query = { wire: 0, pool: 0, observed: false };
  const start = performance.now();
  try { return await scope.run({ ...context, query }, async () => await run()); }
  finally {
    // The residual includes Mongoose and driver preparation, decoding and scheduling.
    if (query.observed) context.timing.add('odm_driver', Math.max(0, performance.now() - start - query.wire - query.pool));
  }
}

export function watchPublicMongoClient(client) {
  if (!client || clients.has(client)) return;
  clients.add(client);
  client.on('connectionReady', ({ durationMS }) => recordPublicTiming('mongo_socket_ready', durationMS));
  client.on('connectionCheckedOut', ({ durationMS }) => {
    const context = scope.getStore();
    if (!context || !Number.isFinite(durationMS)) return;
    context.timing.add('mongo_pool', durationMS);
    if (context.query) context.query.pool += durationMS;
  });
  const command = ({ commandName, duration }) => {
    const context = scope.getStore();
    if (!context || !readCommands.has(commandName) || !Number.isFinite(duration)) return;
    context.timing.add('mongo_wire', duration);
    if (context.query) {
      context.query.wire += duration;
      context.query.observed = true;
    }
  };
  client.on('commandSucceeded', command);
  client.on('commandFailed', command);
}
