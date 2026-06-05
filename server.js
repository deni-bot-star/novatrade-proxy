/**
 * NovaTrade CORS Proxy — Render.com / любой Node 18+ хостинг
 *
 * Минимальный Express-free сервер (только встроенный http).
 * Принимает запросы только от novatrade.pplx.app и localhost.
 * Проксирует только разрешённые хосты.
 */

import http from 'node:http';
import { URL } from 'node:url';

const ALLOWED_HOSTS = new Set([
  'www.tradegate.de',
  'www.tradegatebsx.com',
  'api.frankfurter.dev',
  'api.frankfurter.app',
  'query1.finance.yahoo.com',
  'query2.finance.yahoo.com',
]);

const ALLOWED_ORIGINS = new Set([
  'https://novatrade.pplx.app',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:4173',
]);

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : 'https://novatrade.pplx.app';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

async function proxyTo(targetUrl, res, origin) {
  try {
    const upstream = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers: {
        'Accept': 'application/json,text/csv,text/plain,*/*',
        'User-Agent': 'Mozilla/5.0 (compatible; NovaTradeProxy/1.0)',
      },
      signal: AbortSignal.timeout(10000),
    });
    const body = await upstream.text();
    const ct = upstream.headers.get('content-type') || 'text/plain';
    res.writeHead(upstream.status, {
      'Content-Type': ct,
      'Cache-Control': 'public, max-age=5',
      'X-Proxied-From': targetUrl.hostname,
      ...corsHeaders(origin),
    });
    res.end(body);
  } catch (e) {
    send(res, 502, { error: 'Upstream failed', message: e.message }, corsHeaders(origin));
  }
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || '';
  const url = new URL(req.url, `http://${req.headers.host}`);

  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders(origin));
    res.end();
    return;
  }

  // Health check
  if (url.pathname === '/' || url.pathname === '/health') {
    send(res, 200, { ok: true, service: 'NovaTrade proxy', ts: Date.now() }, corsHeaders(origin));
    return;
  }

  // /tg?isin=XXX — shortcut for Tradegate
  if (url.pathname === '/tg') {
    const isin = url.searchParams.get('isin');
    if (!isin || !/^[A-Z]{2}[A-Z0-9]{10}$/.test(isin)) {
      send(res, 400, { error: 'Invalid ISIN' }, corsHeaders(origin));
      return;
    }
    await proxyTo(new URL(`https://www.tradegate.de/refresh.php?isin=${isin}`), res, origin);
    return;
  }

  // /fx?from=EUR&to=USD — shortcut for Frankfurter
  if (url.pathname === '/fx') {
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    if (!from || !to) {
      send(res, 400, { error: 'Missing from/to' }, corsHeaders(origin));
      return;
    }
    await proxyTo(new URL(`https://api.frankfurter.dev/v1/latest?from=${from}&to=${to}`), res, origin);
    return;
  }

  // /fetch?url=<encoded>
  if (url.pathname === '/fetch') {
    const target = url.searchParams.get('url');
    if (!target) {
      send(res, 400, { error: 'Missing ?url' }, corsHeaders(origin));
      return;
    }
    let targetUrl;
    try { targetUrl = new URL(target); } catch (_) {
      send(res, 400, { error: 'Invalid URL' }, corsHeaders(origin));
      return;
    }
    if (!ALLOWED_HOSTS.has(targetUrl.hostname)) {
      send(res, 403, { error: 'Host not allowed', host: targetUrl.hostname }, corsHeaders(origin));
      return;
    }
    await proxyTo(targetUrl, res, origin);
    return;
  }

  send(res, 404, {
    service: 'NovaTrade proxy',
    endpoints: ['/health', '/fetch?url=<encoded>', '/tg?isin=<ISIN>', '/fx?from=<XXX>&to=<YYY>'],
  }, corsHeaders(origin));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`NovaTrade proxy listening on :${PORT}`);
});
