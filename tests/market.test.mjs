// Market data: the server function (key handling, validation, cache, agorot) and the browser layer (routing, stale, failures).
// Network calls are replaced by fakes; nothing leaves the machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, normalize } from '../netlify/functions/market.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const reply = (body, status = 200) => Promise.resolve({ ok: status === 200, status, json: async () => body });
const req = q => new Request('https://site.example/api/market' + q);

test('ping says whether a key is configured, without revealing it', async () => {
  const on = await (await handle(req('?ping=1'), { TWELVEDATA_API_KEY: 'secret-key' })).json();
  assert.deepEqual(on, { ok: true, provider: 'twelvedata' });
  // v136: without the key quotes come from Yahoo, so the site still has stock prices; daily history still needs the key.
  const off = await (await handle(req('?ping=1'), {})).json();
  assert.deepEqual(off, { ok: true, provider: 'yahoo' });
  const r = await handle(req('?history=AAA&start=2026-01-01&end=2026-02-01'), {});
  assert.equal(r.status, 503);
});

test('v136: without the key, quotes from Yahoo: US as is, Tel Aviv as .TA in agorot, an unknown symbol is an error', async () => {
  const seen = [];
  const f = url => {
    seen.push(url);
    if (/chart\/AAPL\?/.test(url)) return reply({ chart: { result: [{ meta: { regularMarketPrice: 187.2, chartPreviousClose: 185, currency: 'USD', regularMarketTime: 1797400000 } }] } });
    if (/chart\/TEVA\.TA\?/.test(url)) return reply({ chart: { result: [{ meta: { regularMarketPrice: 6150, chartPreviousClose: 6100, currency: 'ILA', regularMarketTime: 1797400000 } }] } });
    if (/chart\/BRK-B\?/.test(url)) return reply({ chart: { result: [{ meta: { regularMarketPrice: 480, currency: 'USD' } }] } });
    return reply({ chart: { result: null, error: { code: 'Not Found', description: 'No data found, symbol may be delisted' } } }, 404);
  };
  const body = await (await handle(req('?symbols=AAPL,TEVA:TASE,BRK.B,ZZZZQ'), {}, f, 3e12)).json();
  assert.equal(body.provider, 'yahoo');
  const by = Object.fromEntries(body.quotes.map(q => [q.symbol, q]));
  assert.equal(by.AAPL.price, 187.2); assert.equal(by.AAPL.source, 'yahoo'); assert.equal(by.AAPL.currency, 'USD');
  assert.equal(by['TEVA:TASE'].price, 61.5); assert.equal(by['TEVA:TASE'].currency, 'ILS'); assert.equal(by['TEVA:TASE'].previousClose, 61);
  assert.equal(by['BRK.B'].price, 480);
  assert.deepEqual(body.errors.map(e => e.symbol), ['ZZZZQ']);
  assert.ok(seen.every(u => /^https:\/\/query1\.finance\.yahoo\.com\/v8\/finance\/chart\//.test(u)));
  // the key, when there is one, still decides: Twelve Data and not Yahoo
  const keyed = [];
  await handle(req('?symbols=EEE'), { TWELVEDATA_API_KEY: 'k' }, url => { keyed.push(url); return reply({ close: '5', currency: 'USD' }); }, 4e12);
  assert.match(keyed[0], /twelvedata/);
});

test('symbols are validated; the key goes only to the provider', async () => {
  assert.equal((await handle(req('?symbols=AAA,<script>'), { TWELVEDATA_API_KEY: 'k' })).status, 400);
  let seen = '';
  const res = await handle(req('?symbols=aaa,bbb'), { TWELVEDATA_API_KEY: 'k1' }, url => { seen = url; return reply({ AAA: { close: '10.5', previous_close: '10', currency: 'USD', timestamp: 1795564800 }, BBB: { status: 'error', message: 'not found' } }); }, 1e12);
  const body = await res.json();
  assert.match(seen, /api\.twelvedata\.com\/quote\?symbol=AAA%2CBBB&apikey=k1/);
  assert.equal(body.quotes[0].price, 10.5);
  assert.equal(body.errors[0].symbol, 'BBB');
  assert.doesNotMatch(JSON.stringify(body), /k1/);
});

test('Tel Aviv prices in agorot become shekels', () => {
  const n = normalize('TLV1:TASE', { close: '1600', previous_close: '1580', currency: 'ILA', timestamp: 1795564800 });
  assert.equal(n.quote.price, 16);
  assert.equal(n.quote.previousClose, 15.8);
  assert.equal(n.quote.currency, 'ILS');
});

test('cache: a second request within a minute does not call the provider; provider failure returns cache only', async () => {
  let calls = 0;
  const f = () => { calls++; return reply({ close: '20', currency: 'USD' }); };
  await handle(req('?symbols=CCC'), { TWELVEDATA_API_KEY: 'k' }, f, 2e12);
  await handle(req('?symbols=CCC'), { TWELVEDATA_API_KEY: 'k' }, f, 2e12 + 30_000);
  assert.equal(calls, 1);
  const down = () => reply({}, 500);
  const later = await (await handle(req('?symbols=CCC,DDD'), { TWELVEDATA_API_KEY: 'k' }, down, 2e12 + 120_000)).json();
  assert.equal(later.quotes.length, 1);
  assert.equal(later.errors[0].symbol, 'DDD');
});

// Browser layer
const src = fs.readFileSync(path.join(dir, '..', 'scripts/src/97-market-data.js'), 'utf8');
const ctx = vm.createContext({ Date, Math, Number, String, Object, Array, Set, Map, JSON, Promise, Error, RegExp, setTimeout, clearTimeout, AbortController, encodeURIComponent });
vm.runInContext(src + '\nthis.M=MarketData;', ctx);
const { M } = ctx;
const NOW = Date.parse('2026-11-25T12:00:00Z');
const state = { instruments: { AAA: { market: 'US' }, BTC: { market: 'CRYPTO' }, TLV1: { market: 'TASE' } } };
function fakeNet(routes) {
  const calls = [];
  const fn = url => { calls.push(url); for (const [re, body] of routes) if (re.test(url)) return typeof body === 'function' ? body(url) : reply(body); return reply({}, 404); };
  fn.calls = calls; return fn;
}

test('crypto from Coinbase and the dollar rate from the ECB, with source and time', async () => {
  const net = fakeNet([[/coinbase.*BTC-USD\/ticker/, { price: '60000.5', time: '2026-11-25T11:59:00Z' }], [/frankfurter.*latest/, { date: '2026-11-24', rates: { ILS: 3.34 } }], [/\/api\/market\?ping/, { ok: false }]]);
  const r = await M.refresh(state, { quotes: {}, fx: {} }, { fetch: net, now: NOW, symbols: ['BTC', 'AAA'] });
  assert.equal(r.market.quotes.BTC.price, 60000.5);
  assert.equal(r.market.quotes.BTC.source, 'coinbase');
  assert.equal(r.market.fx.USDILS.rate, 3.34);
  assert.equal(r.market.fx.USDILS.asOf, '2026-11-24');
  assert.equal(r.report.unsupported.join(), 'AAA');   // no stock provider configured: stays manual
});

test('stocks go through the site function when it is configured (TASE marked)', async () => {
  const net = fakeNet([[/\/api\/market\?ping/, { ok: true, provider: 'twelvedata' }], [/\/api\/market\?symbols=AAA%2CTLV1%3ATASE/, { quotes: [{ symbol: 'AAA', price: 12, asOf: '2026-11-24T21:00:00Z', source: 'twelvedata' }, { symbol: 'TLV1:TASE', price: 16, source: 'twelvedata' }] }]]);
  const r = await M.refresh(state, { quotes: {}, fx: { USDILS: { rate: 3.3, asOf: '2026-11-24', source: 'ecb', fetchedAt: '2026-11-25T11:00:00Z' } } }, { fetch: net, now: NOW, symbols: ['AAA', 'TLV1'] });
  assert.equal(r.market.quotes.AAA.price, 12);
  assert.equal(r.market.quotes.TLV1.price, 16);
  assert.equal(r.report.updated.includes('USDILS'), false);   // fresh rate is not re-fetched
});

test('a failed provider keeps the last price and records the error', async () => {
  const old = { price: 59000, asOf: '2026-11-25T08:00:00Z', source: 'coinbase' };
  const net = fakeNet([[/coinbase/, () => reply({}, 503)], [/frankfurter/, { date: '2026-11-24', rates: { ILS: 3.34 } }]]);
  const r = await M.refresh(state, { quotes: { BTC: old }, fx: {} }, { fetch: net, now: NOW, symbols: ['BTC'] });
  assert.equal(r.market.quotes.BTC.price, 59000);
  assert.equal(r.report.failed.join(), 'BTC');
  assert.equal(M.isStale(r.market.quotes.BTC, 'crypto', NOW), true);
});

test('fresh prices are not fetched again; a forced refresh is', async () => {
  const fresh = { price: 60000, asOf: '2026-11-25T11:58:00Z', source: 'coinbase', fetchedAt: '2026-11-25T11:58:00Z' };
  const net = fakeNet([[/coinbase/, { price: '61000', time: '2026-11-25T12:00:00Z' }]]);
  const r = await M.refresh(state, { quotes: { BTC: fresh }, fx: { USDILS: { rate: 3.3, asOf: '2026-11-24', source: 'ecb', fetchedAt: '2026-11-25T10:00:00Z' } } }, { fetch: net, now: NOW, symbols: ['BTC'] });
  assert.equal(net.calls.length, 0);
  assert.equal(r.report.fresh.join(), 'BTC');
  const f = await M.refresh(state, { quotes: { BTC: fresh }, fx: {} }, { fetch: net, now: NOW, symbols: ['BTC'], force: true, fx: false });
  assert.equal(f.market.quotes.BTC.price, 61000);
});

test('simultaneous refreshes share one network call', async () => {
  let n = 0;
  const net = url => { n++; return new Promise(res => setTimeout(() => res({ ok: true, status: 200, json: async () => ({ price: '1', time: '2026-11-25T12:00:00Z' }) }), 5)); };
  await Promise.all([M.refresh(state, { quotes: {}, fx: {} }, { fetch: net, now: NOW, symbols: ['BTC'], fx: false }), M.refresh(state, { quotes: {}, fx: {} }, { fetch: net, now: NOW, symbols: ['BTC'], fx: false })]);
  assert.equal(n, 1);
});

test('stale rules: a manual price is shown with its date, a provider price ages out', () => {
  assert.equal(M.isStale({ price: 1, asOf: '2026-01-01', source: 'manual' }, 'stock', NOW), false);
  assert.equal(M.isStale({ price: 1, asOf: '2026-11-20T21:00:00Z', source: 'twelvedata' }, 'stock', NOW), true);
  assert.equal(M.isStale({ price: 1, asOf: '2026-11-24T21:00:00Z', source: 'twelvedata' }, 'stock', NOW), false);
  assert.equal(M.isStale({ price: 1, asOf: '2026-11-25T10:00:00Z', source: 'coinbase' }, 'crypto', NOW), true);
});

test('refresh timing is separate from staleness: a stock price from yesterday is still fetched again after 15 minutes', () => {
  const q = { price: 1, asOf: '2026-11-24T21:00:00Z', source: 'twelvedata', fetchedAt: '2026-11-25T11:50:00Z' };
  assert.equal(M.isStale(q, 'stock', NOW), false);
  assert.equal(M.needsRefresh(q, 'stock', NOW), false);
  assert.equal(M.needsRefresh({ ...q, fetchedAt: '2026-11-25T11:40:00Z' }, 'stock', NOW), true);
  assert.equal(M.needsRefresh({ price: 1, source: 'manual', asOf: '2026-11-25' }, 'stock', NOW), true);
});

test('history route: daily bars oldest first, agorot to shekels, plan limits passed on', async () => {
  const { normalizeSeries } = await import('../netlify/functions/market.mjs');
  const s = normalizeSeries({ meta: { currency: 'ILA' }, values: [{ datetime: '2026-06-02', open: '1600', high: '1650', low: '1590', close: '1620' }, { datetime: '2026-06-01', open: '1500', high: '1610', low: '1490', close: '1600' }], status: 'ok' });
  assert.equal(s.bars[0][0], '2026-06-01');
  assert.equal(s.bars[1][4], 16.2);
  assert.equal(s.currency, 'ILS');
  const res = await handle(req('?history=AAA&start=2026-06-01&end=2026-06-30'), { TWELVEDATA_API_KEY: 'k' }, () => reply({ code: 403, message: 'available starting with the Pro plan', status: 'error' }), 3e12);
  const body = await res.json();
  assert.equal(body.bars.length, 0);
  assert.match(body.error, /Pro plan/);
  const limited = await handle(req('?history=BBB&start=2026-06-01&end=2026-06-30'), { TWELVEDATA_API_KEY: 'k' }, () => reply({ code: 429, message: 'limit', status: 'error' }, 429), 3e12);
  assert.equal(limited.status, 429);
  assert.equal((await handle(req('?history=AAA&start=bad&end=2026-06-30'), { TWELVEDATA_API_KEY: 'k' })).status, 400);
});

// v073: the header strip goes through the site function, never through public CORS proxies.
test('strip: S&P 500, USD/ILS and Fear & Greed in one answer, without the key', async () => {
  const { resetStripCache } = await import('../netlify/functions/market.mjs');
  resetStripCache();
  const seen = [];
  const net = url => {
    seen.push(url);
    if (/dataviz\.cnn\.io/.test(url)) return reply({ fear_and_greed: { score: 41.6, rating: 'fear' }, fear_and_greed_historical: { data: [{ y: 30 }, { y: 35 }] }, market_momentum_sp500: { data: [{ y: 5000 }, { y: 5050 }] } });
    if (/%5EGSPC/.test(url)) return reply({ chart: { result: [{ meta: { regularMarketPrice: 5100, chartPreviousClose: 5000, regularMarketTime: 1795564800 } }] } });
    if (/ILS%3DX/.test(url)) return reply({ chart: { result: [{ meta: { regularMarketPrice: 3.71, chartPreviousClose: 3.7, regularMarketTime: 1795564800 } }] } });
    return reply({}, 404);
  };
  const body = await (await handle(req('?strip=1'), {}, net, 1e12)).json();
  assert.equal(body.fng.score, 41.6);
  assert.equal(body.fng.rating, 'FEAR');
  assert.deepEqual(body.fng.history, [30, 41.6]);
  assert.deepEqual([body.spx.price, body.spx.previousClose, body.spx.source], [5100, 5000, 'yahoo']);
  assert.deepEqual([body.usdils.price, body.usdils.previousClose, body.usdils.source], [3.71, 3.7, 'yahoo']);
  assert.ok(seen.every(u => !/corsproxy|allorigins|twelvedata/.test(u)));
});

test('strip: with the key USD/ILS comes from Twelve Data; a part that fails is null, the rest still answers', async () => {
  const { resetStripCache } = await import('../netlify/functions/market.mjs');
  resetStripCache();
  const net = url => {
    if (/twelvedata\.com\/quote\?symbol=USD%2FILS&apikey=k/.test(url)) return reply({ close: '3.705', previous_close: '3.69', currency: 'ILS', timestamp: 1795564800 });
    if (/dataviz\.cnn\.io/.test(url)) return reply({ fear_and_greed: { score: 60 }, market_momentum_sp500: { data: [{ y: 5000 }, { y: 5050 }] } });
    return reply({}, 503);   // Yahoo down
  };
  const body = await (await handle(req('?strip=1'), { TWELVEDATA_API_KEY: 'k' }, net, 2e12)).json();
  assert.deepEqual([body.usdils.price, body.usdils.source], [3.705, 'twelvedata']);
  assert.deepEqual([body.spx.price, body.spx.previousClose, body.spx.source], [5050, 5000, 'cnn']);   // S&P from CNN's own series
  assert.equal(body.fng.rating, null);
  assert.doesNotMatch(JSON.stringify(body), /"k"|apikey/);
});

test('the browser strip and the site policy no longer use public CORS proxies', () => {
  const strip = fs.readFileSync(path.join(dir, '../scripts/src/98-market-strip.js'), 'utf8');
  const headers = fs.readFileSync(path.join(dir, '../_headers'), 'utf8');
  for (const s of ['corsproxy', 'allorigins', 'query1.finance.yahoo.com', 'dataviz.cnn.io']) { assert.ok(!strip.includes(s), s); assert.ok(!headers.includes(s), s); }
  assert.match(strip, /\/api\/market\?strip=1/);
});

// v138: who a symbol is (name, exchange, logo) for the head of the position calculator. The logo is returned as a data: URL,
// since the site's CSP allows images only from itself and data:.
test('v138: a profile gives the name, the exchange and the logo as data:, and keeps nothing it cannot use', async () => {
 const { resetProfileCache, logoSymbol } = await import('../netlify/functions/market.mjs');
 resetProfileCache();
 const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(200, 1)]);
 const seen = [];
 const net = url => {
  seen.push(url);
  if (url.includes('finance.yahoo.com')) return Promise.resolve({ ok: true, status: 200, json: async () => ({ chart: { result: [{ meta: { longName: 'DLocal Limited', fullExchangeName: 'NasdaqGS', regularMarketPrice: 12 } }] } }) });
  return Promise.resolve({ ok: true, status: 200, headers: new Headers({ 'content-type': 'image/png' }), arrayBuffer: async () => png });
 };
 const r = await handle(req('?profile=dlo'), {}, net, 5e12);
 const j = await r.json();
 assert.equal(r.status, 200);
 assert.deepEqual({ ...j, logo: j.logo.slice(0, 22) }, { symbol: 'DLO', name: 'DLocal Limited', exchange: 'NasdaqGS', logo: 'data:image/png;base64,' });
 assert.equal(Buffer.from(j.logo.split(',')[1], 'base64').length, png.length);
 assert.ok(seen.some(u => u === 'https://financialmodelingprep.com/image-stock/DLO.png'));
 // cached for the day: no second call
 const n = seen.length; await handle(req('?profile=DLO'), {}, net, 5e12 + 60_000); assert.equal(seen.length, n);
 // symbols for the logo source: Tel Aviv, a class share, crypto
 assert.equal(logoSymbol('TEVA:TASE'), 'TEVA.TA'); assert.equal(logoSymbol('BRK.B'), 'BRK-B'); assert.equal(logoSymbol('BTC', true), 'BTCUSD');
 // not an image, or no answer: null, never a guess
 resetProfileCache();
 const html = url => url.includes('yahoo') ? Promise.reject(new Error('down')) : Promise.resolve({ ok: true, status: 200, headers: new Headers({ 'content-type': 'text/html' }), arrayBuffer: async () => new ArrayBuffer(10) });
 const k = await (await handle(req('?profile=ZZZZ'), {}, html, 6e12)).json();
 assert.deepEqual(k, { symbol: 'ZZZZ', name: null, exchange: null, logo: null });
 assert.equal((await handle(req('?profile=%3Cx%3E'), {}, net, 6e12)).status, 400);
 // crypto: the coin's name without "USD", no exchange
 resetProfileCache();
 const coin = url => url.includes('yahoo') ? Promise.resolve({ ok: true, status: 200, json: async () => ({ chart: { result: [{ meta: { shortName: 'Bitcoin USD', exchangeName: 'CCC' } }] } }) }) : Promise.resolve({ ok: false, status: 404, headers: new Headers({ 'content-type': 'text/html' }) });
 const c = await (await handle(req('?profile=BTC&kind=crypto'), {}, coin, 7e12)).json();
 assert.equal(c.name, 'Bitcoin'); assert.equal(c.exchange, null); assert.equal(c.logo, null);
});
