// Link checker and resale search for Seamless "Where can I buy this?". The browser can't open other sites' pages
// (CORS), so the dev server opens each link the AI found, follows redirects (including Google's grounding
// redirects), and reads what the page really is: a product page with a name, SKU, and price, a resale listing, a
// homepage, or dead. It also searches resale sites that answer plain requests and returns their listings with small
// photos, so Gemini can compare them with the piece even when its own web search quota is used up.
// Only pages opened on this machine can use it, and it never connects to private or local network addresses.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';
import { searchStore } from './stores.mjs';

const MAX_HTML = 4 * 1024 * 1024, MAX_THUMB = 200 * 1024, HOP_MS = 8000, MAX_HOPS = 6, MAX_URLS = 14;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';

// ---------- address safety ----------
export function privateAddress(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19));
  }
  if (!net.isIPv6(ip)) return true; // not an address we can reason about: refuse it
  // expand to 8 groups, so every spelling of an address that carries IPv4 is checked as that IPv4 address:
  // mapped (::ffff:7f00:1 is 127.0.0.1), compatible (::a00:1), and NAT64 (64:ff9b::/96)
  const v = ip.toLowerCase().replace(/%.*$/, '');
  const tail4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(v);
  const head = tail4 ? v.slice(0, -tail4[1].length) + tail4[1].split('.').map(Number).reduce((h, n, i) => h + (i % 2 ? n.toString(16).padStart(2, '0') + (i === 1 ? ':' : '') : n.toString(16).padStart(2, '0')), '') : v;
  const [l, r = ''] = head.split('::'), L = l ? l.split(':') : [], R = r ? r.split(':') : [];
  const g = head.includes('::') ? [...L, ...Array(8 - L.length - R.length).fill('0'), ...R] : L;
  if (g.length !== 8) return true;
  const n = g.map((x) => parseInt(x || '0', 16));
  const v4 = () => `${n[6] >> 8}.${n[6] & 255}.${n[7] >> 8}.${n[7] & 255}`;
  if (n.slice(0, 5).every((x) => x === 0) && (n[5] === 0xffff || n[5] === 0)) return n[5] === 0 && n[6] === 0 && n[7] <= 1 ? true : privateAddress(v4());
  if (n[0] === 0x64 && n[1] === 0xff9b) return true;
  return (n[0] & 0xfe00) === 0xfc00 || (n[0] & 0xffc0) === 0xfe80 || (n[0] & 0xff00) === 0xff00;
}
// resolve once, refuse private answers, and connect to exactly the address we checked (no DNS rebinding)
function safeLookup(host, opts, cb) {
  dns.lookup(host, { all: true }, (err, list) => {
    if (err) return cb(err);
    const ok = list.filter((a) => !privateAddress(a.address));
    if (!ok.length) return cb(Object.assign(new Error('private address'), { code: 'EPRIVATE' }));
    if (opts && opts.all) return cb(null, ok);
    cb(null, ok[0].address, ok[0].family);
  });
}

// one request through the address guard: any method, extra headers, and a body; redirects come back as { location }
export function request(url, { method = 'GET', headers = {}, body, accept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', max = MAX_HTML, timeout = HOP_MS } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol) || (u.port && !['80', '443'].includes(u.port))) return reject(Object.assign(new Error('unsupported URL'), { code: 'EURL' }));
    if (net.isIP(u.hostname.replace(/^\[|\]$/g, '')) && privateAddress(u.hostname.replace(/^\[|\]$/g, ''))) return reject(Object.assign(new Error('private address'), { code: 'EPRIVATE' }));
    const h = { 'User-Agent': UA, Accept: accept, 'Accept-Language': 'en-US,en;q=0.9', 'Accept-Encoding': 'gzip, deflate, br', ...headers };
    if (body != null) h['Content-Length'] = Buffer.byteLength(body);
    const req = (u.protocol === 'https:' ? https : http).request(u, { method, lookup: safeLookup, timeout, headers: h }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        try { return resolve({ status: res.statusCode, location: new URL(res.headers.location, u).href }); } catch { return reject(Object.assign(new Error('bad redirect'), { code: 'EURL' })); }
      }
      const enc = String(res.headers['content-encoding'] || '');
      const stream = enc.includes('br') ? res.pipe(zlib.createBrotliDecompress()) : enc.includes('gzip') ? res.pipe(zlib.createGunzip()) : enc.includes('deflate') ? res.pipe(zlib.createInflate()) : res;
      const chunks = []; let size = 0;
      let sent = false;
      const done = () => { if (sent) return; sent = true; const b = Buffer.concat(chunks); resolve({ status: res.statusCode, type: String(res.headers['content-type'] || ''), body: b, html: b.toString('utf8'), cut: size > max }); };
      stream.on('data', (c) => { size += c.length; if (size <= max) chunks.push(c); else { done(); stream.destroy(); req.destroy(); } });
      stream.on('end', done); stream.on('error', done);
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('timed out'), { code: 'ETIMEDOUT' })));
    req.on('error', reject);
    if (body != null) req.write(body);
    req.end();
  });
}
const get = (url, opts = {}) => request(url, opts);
// follows up to 5 redirects (each hop re-checked by the guard); the answer carries the final URL
export async function follow(url, opts = {}) {
  let at = url, r;
  for (let hop = 0; hop < 6; hop++) { r = await request(at, hop && [301, 302, 303].includes(r.status) ? { ...opts, method: 'GET', body: undefined } : opts); if (!r.location) break; at = r.location; }
  return { ...r, url: at };
}

// ---------- reading a page ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'" };
export const decode = (s) => String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e) => ENT[e.toLowerCase()] ?? (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : m)).replace(/\s+/g, ' ').trim();
function attrs(tag) { const o = {}; for (const m of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g)) o[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5]; return o; }
const typeHas = (o, t) => [].concat(o?.['@type'] || []).some((x) => String(x).toLowerCase() === t);
function findProduct(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 6) return null;
  if (Array.isArray(node)) { for (const n of node) { const p = findProduct(n, depth + 1); if (p) return p; } return null; }
  if (typeHas(node, 'product') || typeHas(node, 'productgroup') || typeHas(node, 'individualproduct')) return node;
  for (const k of ['@graph', 'mainEntity', 'itemListElement', 'item']) { const p = findProduct(node[k], depth + 1); if (p) return p; }
  return null;
}
const first = (v) => (Array.isArray(v) ? v[0] : v);
// marketplace item pages, which often don't carry Product data but are still one specific listing
const LISTING = [/ebay\.[a-z.]+\/itm\//, /poshmark\.[a-z.]+\/listing\//, /depop\.com\/products\//, /grailed\.com\/listings\//, /mercari\.com\/(us\/)?item\//, /therealreal\.com\/products\//, /vestiairecollective\.com\/.+\.shtml/, /etsy\.com\/listing\//, /thredup\.com\/product\//, /vinted\.[a-z.]+\/items\//, /stockx\.com\/[a-z0-9-]{8,}/, /goat\.com\/(sneakers|apparel)\//];
const BLOCKED = /access denied|has been denied|just a moment|attention required|captcha|are you a (human|robot)|pardon our interruption|request unsuccessful|bot detection|verify you are human|client challenge/i;
const GENERIC_IMG = /social|logo|share|default|placeholder|sprite|icon|favicon|banner/i;
export const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** What a fetched page is, from its HTML: title, image, price, SKU, and whether it shows one of the given IDs. */
export function pageFacts(html, finalUrl, ids = []) {
  const meta = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) { const a = attrs(m[0]); const k = (a.property || a.name || a.itemprop || '').toLowerCase(); if (k && a.content != null && !(k in meta)) meta[k] = decode(a.content); }
  const canonical = attrs((/<link\b[^>]*rel=["']?canonical["']?[^>]*>/i.exec(html) || [''])[0]).href;
  let product = null;
  for (const m of html.matchAll(/<script\b[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { product = findProduct(JSON.parse(m[1].replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '').trim())); } catch {}
    if (product) break;
  }
  const offer = first(product?.offers?.offers || product?.offers || product?.hasVariant?.[0]?.offers);
  const sku = [product?.sku, product?.mpn, product?.productID, product?.productGroupID, product?.gtin13, product?.gtin12, product?.gtin].filter(Boolean).map(String)[0] || meta['product:retailer_item_id'] || '';
  const title = decode(product?.name || meta['og:title'] || meta['twitter:title'] || (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '');
  let rawImage = first(product?.image)?.url || first(product?.image) || meta['og:image'] || '';
  // some stores share one logo image for every page: use the first real product photo in the page instead
  if (!rawImage || GENERIC_IMG.test(rawImage)) {
    const pageId = (/(\d{5,})/.exec(new URL(finalUrl).pathname) || [])[1];
    const score = (u) => (/\/is\/image\//.test(u) ? 3 : 0) + (/product|prod|pdp|zoom|large/i.test(u) ? 2 : 0) + (pageId && u.includes(pageId) ? 3 : 0);
    const found = [...html.matchAll(/https?:\/\/[^"'\s<>()]+?(?:\/is\/image\/[^"'\s<>()&]+|\.(?:jpe?g|webp)(?=[?"'\s&]))/gi)].map((m) => decode(m[0])).filter((u) => !GENERIC_IMG.test(u));
    rawImage = found.reduce((best, u) => (score(u) > score(best) ? u : best), found[0] || rawImage);
  }
  const price = String(offer?.price ?? offer?.lowPrice ?? meta['product:price:amount'] ?? meta['og:price:amount'] ?? '') || '';
  const currency = String(offer?.priceCurrency || meta['product:price:currency'] || meta['og:price:currency'] || '');
  const availability = String(offer?.availability || meta['product:availability'] || '').replace(/^https?:\/\/schema\.org\//, '');
  const u = new URL(finalUrl);
  const listing = LISTING.some((re) => re.test(u.host + u.pathname));
  const isProduct = !!product || /product/i.test(meta['og:type'] || '') || !!meta['product:price:amount'];
  // a store's root is its homepage even when it tags itself as a product (L.L.Bean's does)
  const home = !listing && u.pathname.replace(/\/(index\.html?)?$/, '').replace(/^\/[a-z]{2}([-_][a-z]{2})?$/i, '') === '';
  const text = norm(html);
  const idMatch = ids.find((id) => { const n = norm(id); return n.length >= 5 && (text.includes(n) || norm(finalUrl).includes(n)); }) || '';
  return {
    title: title.slice(0, 160), image: typeof rawImage === 'string' && rawImage ? new URL(rawImage, finalUrl).href : '', price, currency, availability, sku: String(sku).slice(0, 40),
    canonical: canonical ? new URL(decode(canonical), finalUrl).href : '', kind: home ? 'home' : isProduct ? 'product' : listing ? 'listing' : 'page', idFound: !!idMatch, idMatch,
    blocked: BLOCKED.test(title) && !isProduct,
  };
}

// a link whose path itself looks like one product (used when the store blocks our check)
export function looksLikeProduct(url) {
  try {
    const u = new URL(url), p = u.pathname;
    if (LISTING.some((re) => re.test(u.host + p))) return true;
    if (/\/(search|sch|s|c|category|categories|collections?|brands?)(\/|$)|[?&](q|query|_nkw|searchterm|keyword)=/i.test(p + u.search)) return false;
    return /\/(p|prd|product|products|productpage|dp|item|itm|listing|listings|style)[/.]/i.test(p) || /\d{5,}/.test(p) || /[?&](id|pid|productid|sku|itemid|style)=\w{4,}/i.test(u.search);
  } catch { return false; }
}

export async function checkLink(url, ids = []) {
  let at = url, hop = 0, r;
  try {
    for (; hop <= MAX_HOPS; hop++) { r = await get(at); if (!r.location) break; at = r.location; }
    if (r.location) return { url, finalUrl: at, ok: false, status: r.status, reason: 'too many redirects' };
  } catch (e) {
    return { url, finalUrl: at, ok: false, status: 0, reason: e.code === 'EPRIVATE' ? 'private address' : e.code === 'ENOTFOUND' ? 'site not found' : e.code === 'ETIMEDOUT' ? 'timed out' : e.code === 'EURL' ? 'unsupported URL' : 'could not connect', looksLikeProduct: looksLikeProduct(at) };
  }
  const facts = /html|xml/i.test(r.type) || !r.type ? pageFacts(r.html, at, ids) : { kind: 'page', title: '', idFound: false };
  const blocked = facts.blocked || [401, 403, 429, 503].includes(r.status) && facts.kind !== 'product';
  return { url, finalUrl: at, status: r.status, ok: r.status >= 200 && r.status < 300 && !blocked, blocked, looksLikeProduct: looksLikeProduct(at), ...facts };
}

// ---------- resale search ----------
// Sites whose search pages answer a plain request (checked Oct 15, 2026): Poshmark, The RealReal, Vinted, and Amazon.
// eBay, Depop, Mercari, Etsy, thredUP, Vestiaire, and Curtsy refuse server requests, and Grailed loads its listings only
// in the browser, so the app links to their search pages instead. Reading these pages is fine for a demo on your own
// machine, one search per question; the sites' terms don't allow automated collection, so it isn't a production plan.
// The RealReal leaves the brand out of the photo's alt text but puts it first in the link: add it back
function withBrand(alt, path) {
  const slug = path.split('/').pop().replace(/-[a-z0-9]{5}$/, ''), a = alt.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const i = a ? slug.indexOf(a) : -1;
  return i > 1 ? slug.slice(0, i - 1).split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') + ' ' + alt : alt;
}
const slugTitle = (path) => decode(path.split('/').pop().replace(/-[0-9a-f]{24}$|-[a-z0-9]{5}$/i, '').replace(/-/g, ' '));
export const MARKETS = {
  poshmark: { store: 'Poshmark', search: (q) => `https://poshmark.com/search?query=${encodeURIComponent(q)}&type=listings`, base: 'https://poshmark.com', link: /href="(\/listing\/[^"?#]+-[0-9a-f]{24})"/g },
  therealreal: { store: 'The RealReal', search: (q) => `https://www.therealreal.com/products?keywords=${encodeURIComponent(q)}`, base: 'https://www.therealreal.com', link: /href="(\/products\/(?:men|women|kids|home)\/[^"?#]+)"/g },
  // Vinted puts each listing's title, brand, condition, size, and price in its photo's alt text
  vinted: { store: 'Vinted', search: (q) => `https://www.vinted.com/catalog?search_text=${encodeURIComponent(q)}`, parse: (html, limit) => {
    const out = [], seen = new Set();
    for (const m of html.matchAll(/<img\b[^>]*data-testid="product-item-id-(\d+)--image--img"[^>]*>/g)) {
      const id = m[1]; if (seen.has(id) || out.length >= limit) continue; seen.add(id);
      const a = attrs(m[0]), alt = decode(a.alt || ''), path = (new RegExp(`href="(/items/${id}-[^"?#]*)`).exec(html) || [])[1];
      if (!path) continue;
      out.push({ store: 'Vinted', url: 'https://www.vinted.com' + path, title: alt.split(/, Brand:|, Condition:/)[0] || slugTitle(path), price: (/([\d,]+\.\d{2}) \$/.exec(alt) || [])[1] ? `$${/([\d,]+\.\d{2}) \$/.exec(alt)[1]}` : '', image: decode(a.src || '') });
    }
    return out;
  } },
  // Amazon: new products, each with its ASIN, the store's own product ID
  amazon: { store: 'Amazon', search: (q) => `https://www.amazon.com/s?k=${encodeURIComponent(q)}`, parse: (html, limit) => {
    const heads = [...html.matchAll(/<div\b[^>]*data-asin="([A-Z0-9]{10})"[^>]*data-component-type="s-search-result"[^>]*>/g)], out = [], seen = new Set();
    heads.forEach((h, i) => {
      const asin = h[1]; if (seen.has(asin) || out.length >= limit) return; seen.add(asin);
      const block = html.slice(h.index, heads[i + 1]?.index ?? h.index + 30000);
      const img = attrs((/<img\b[^>]*class="s-image"[^>]*>/.exec(block) || [''])[0]);
      const title = decode((/<h2\b[^>]*>[\s\S]*?<span\b[^>]*>([^<]+)<\/span>/.exec(block) || [])[1] || img.alt || '');
      if (!title) return;
      out.push({ store: 'Amazon', url: `https://www.amazon.com/dp/${asin}`, title, price: decode((/<span class="a-offscreen">([^<]+)<\/span>/.exec(block) || [])[1] || ''), image: decode(img.src || ''), sku: asin });
    });
    return out;
  } },
};
/** Listings on a resale search page: each tile's link, title (image alt), first price, and photo. */
export function parseListings(market, html, limit = 12) {
  const m = MARKETS[market];
  if (m.parse) return m.parse(html, limit);
  const hits = [...html.matchAll(m.link)], out = [], seen = new Set();
  for (let i = 0; i < hits.length && out.length < limit; i++) {
    const path = hits[i][1]; if (seen.has(path)) continue; seen.add(path);
    let end = html.length; for (let j = i + 1; j < hits.length; j++) if (hits[j][1] !== path) { end = hits[j].index; break; }
    const tile = html.slice(hits[i].index, Math.min(end, hits[i].index + 20000));
    const img = attrs((/<img\b[^>]*>/i.exec(tile) || [''])[0]);
    const src = decode(img.src || (img.srcset || '').split(/\s+/)[0] || '');
    const price = (/>\s*(\$\s?[\d,]+(?:\.\d{2})?)\s*</.exec(tile) || [])[1] || '';
    const alt = decode(img.alt || '').replace(/\u200e/g, '');
    out.push({ store: m.store, url: m.base + path, title: alt.length > 8 ? withBrand(alt, path) : slugTitle(path), price: price.replace(/\s/g, ''), image: src.startsWith('http') ? src : '' });
  }
  return out;
}
// small photo for Gemini to compare (Poshmark has an s_ size; The RealReal resizes on request)
const thumbUrl = (u) => u.replace(/\/l_(wp_)?([0-9a-f]+\.(jpe?g|webp|png))/, '/s_$2').replace(/(therealreal\.com\/[^?]+)(\?.*)?$/, '$1?width=256&quality=60')
  .replace(/((?:cdn\.shopify\.com|\/cdn\/shop)\/[^?]+)(\?.*)?$/, '$1?width=384'); // Shopify sizes on request
// sharp (a dev dependency) shrinks product photos, which are often 1 MB or more; without it, only small photos pass
let sharp;
async function shrink(buf, type, size) {
  try { sharp ??= (await import('sharp')).default; return { type: 'image/jpeg', body: await sharp(buf).rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#fff' }).jpeg({ quality: size > 400 ? 80 : 72 }).toBuffer() }; }
  catch { return buf.length <= MAX_THUMB ? { type, body: buf } : null; }
}
export const thumb = (url) => photo(thumbUrl(url), 384);
/** A product photo as a data URL, at most size pixels on its longest side. */
export async function photo(url, size = 640) {
  try {
    let at = url, r;
    for (let hop = 0; hop < 4; hop++) { r = await get(at, { accept: 'image/jpeg,image/webp,image/png,*/*;q=0.5', max: 4 * 1024 * 1024 }); if (!r.location) break; at = r.location; }
    const type = /image\/(jpeg|png|webp)/.exec(r.type)?.[0];
    if (r.status !== 200 || !type || r.cut) return '';
    const small = await shrink(r.body, type, size);
    return small ? `data:${small.type};base64,${small.body.toString('base64')}` : '';
  } catch { return ''; }
}
export async function searchResale(queries, limit = 12) {
  const searched = [], results = [], seen = new Set();
  for (const q of queries.slice(0, 2)) {
    await Promise.all(Object.keys(MARKETS).map(async (k) => {
      const url = MARKETS[k].search(q);
      try {
        const r = await get(url);
        const found = r.status === 200 ? parseListings(k, r.html, limit) : [];
        // a tiny 200 page with no listings is a bot check (Amazon does this after a few searches)
        searched.push({ store: MARKETS[k].store, query: q, url, status: r.status, found: found.length, blocked: r.status !== 200 || (!found.length && r.html.length < 20000) });
        for (const x of found) if (!seen.has(x.url)) { seen.add(x.url); results.push(x); }
      } catch { searched.push({ store: MARKETS[k].store, query: q, url, status: 0, found: 0 }); }
    }));
    if (results.length >= limit) break; // the specific query found enough; skip the broader one
  }
  // interleave stores so one site doesn't fill every slot, then fetch photos
  const by = Object.values(MARKETS).map((m) => results.filter((x) => x.store === m.store));
  const mixed = []; for (let i = 0; mixed.length < limit && by.some((l) => l[i]); i++) by.forEach((l) => { if (l[i] && mixed.length < limit) mixed.push(l[i]); });
  await Promise.all(mixed.map(async (x) => { x.thumb = x.image ? await thumb(x.image) : ''; }));
  return { searched, results: mixed };
}

// ---------- a brand's own store ----------
// The shopping agent names the brand's store; scripts/stores.mjs reads its search, whatever shared platform it runs on.
export const storeHost = (s) => {
  const h = String(s || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/^www\./, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) && !net.isIP(h) ? h : '';
};
// The brand's own store, or, when the brand isn't known, up to 6 big stores at once: each store's results are
// interleaved so no one store fills the photos the agent compares (12 for one or two stores, 24 for more).
export async function searchStores(sites, queries, limit = 8) {
  const searched = [], seen = new Set();
  const hosts = [...new Set(sites.map(storeHost).filter(Boolean))].slice(0, 6);
  const per = await Promise.all(hosts.map(async (host) => {
    const mine = [];
    for (const q of queries.slice(0, 2)) {
      const r = await searchStore(host, q, { request, follow, limit });
      searched.push({ store: host, query: q, platform: r.platform, found: r.products.length, answers: r.products.length > 0, ...(r.why ? { why: r.why } : {}) });
      for (const x of r.products) mine.push({ store: host, ...x });
      if (!r.platform) break; // a store we can't read won't answer the second phrasing either
    }
    return mine;
  }));
  const results = [];
  for (let k = 0; per.some((m) => k < m.length); k++) for (const m of per) { const x = m[k]; if (x && !seen.has(x.url)) { seen.add(x.url); results.push(x); } }
  const shown = results.slice(0, hosts.length > 2 ? 24 : 12);
  await Promise.all(shown.map(async (x) => { x.thumb = await thumb(x.image); }));
  return { searched, results: shown };
}

// ---------- size guides ----------
/** Size-guide links in a product page's HTML, on the same site, best first: many stores open the guide in a pop-up
 *  whose page a reader won't see, but the link sits in the HTML (Nike's /size-fit/mens_tops_alpha). */
export function sizeGuideLinks(html, base, hint = '') {
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '').split('.').slice(-2).join('.'); } catch { return ''; } };
  const out = new Set();
  for (const m of String(html || '').matchAll(/(?:href=|["'])((?:https?:)?\/\/[^"'\s<>]+|\/[^"'\s<>]+)/gi)) {
    const raw = decode(m[1]); if (!/size[-_ ]?(chart|guide|fit)|sizechart|sizeguide|size-fit/i.test(raw) || /\.(js|css|png|jpe?g|svg|webp|gif)(\?|$)/i.test(raw)) continue;
    let u; try { u = new URL(raw, base).toString(); } catch { continue; }
    if (/^https?:/.test(u) && host(u) === host(base)) out.add(u.replace(/#.*$/, ''));
  }
  // the guide for this kind and cut first (mens_tops for a men's tee), then a general size-charts page
  // whole words, so "mens" never matches inside "womens"; a plural matches its singular
  const words = String(hint).toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
  const same = (t, w) => t === w || t === `${w}s` || `${t}s` === w;
  const score = (u) => { const toks = new URL(u).pathname.toLowerCase().split(/[^a-z]+/); return words.filter((w) => toks.some((t) => same(t, w))).length * 2 + (/help|chart/i.test(u) ? 0 : 1); };
  return [...out].sort((a, b) => score(b) - score(a)).slice(0, 4);
}

export function createLinkCheck() {
  const cache = new Map(); // url+ids+thumbs -> { at, result }, kept 15 minutes, at most 500 entries
  const remember = (k, result) => { cache.delete(k); cache.set(k, { at: Date.now(), result }); if (cache.size > 500) cache.delete(cache.keys().next().value); };
  const send = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
  return async function handle(req, res, path) {
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    if (!local) return send(res, 403, { error: 'Link checks only run for pages opened on this computer.' });
    if (req.method !== 'POST') return send(res, 405, { error: 'POST JSON' });
    // a JSON body can't be sent cross-site without a preflight, so other web pages can't drive these fetches
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'send Content-Type: application/json' });
    let body = '';
    for await (const c of req) { body += c; if (body.length > 64 * 1024) return send(res, 413, { error: 'too large' }); }
    let q; try { q = JSON.parse(body || '{}'); } catch { return send(res, 400, { error: 'bad json' }); }
    if (path === '/api/photos') {
      const urls = (Array.isArray(q.urls) ? q.urls : []).slice(0, 6); // same order as asked; '' where there's no photo
      return send(res, 200, { photos: await Promise.all(urls.map((u) => (typeof u === 'string' && /^https?:\/\//.test(u) ? photo(u, Math.min(768, +q.size || 640)) : ''))) });
    }
    if (path === '/api/stores') {
      const sites = (Array.isArray(q.sites) ? q.sites : []).filter((x) => typeof x === 'string');
      const queries = (Array.isArray(q.queries) ? q.queries : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 100));
      if (!sites.length || !queries.length) return send(res, 400, { error: 'sites and queries required' });
      return send(res, 200, await searchStores(sites, queries, Math.min(10, +q.limit || 8)));
    }
    if (path === '/api/sitemap') {
      const site = typeof q.site === 'string' ? q.site.trim().slice(0, 120) : '';
      if (!site) return send(res, 400, { error: 'site required' });
      const { sitemapProducts } = await import('./charts.mjs');
      return send(res, 200, { pages: await sitemapProducts(site, String(q.group || 'top'), Math.min(10, +q.limit || 6)).catch(() => []) });
    }
    if (path === '/api/brandsite') {
      const brand = typeof q.brand === 'string' ? q.brand.trim().slice(0, 60) : '';
      if (!brand) return send(res, 400, { error: 'brand required' });
      const { brandSite } = await import('./charts.mjs');
      return send(res, 200, { site: await brandSite(brand) });
    }
    if (path === '/api/sizechart') {
      const url = typeof q.url === 'string' && /^https?:\/\//.test(q.url) ? q.url : '';
      if (!url) return send(res, 400, { error: 'url required' });
      const { chartText } = await import('./charts.mjs');
      return send(res, 200, (await chartText({ url, cut: String(q.cut || ''), group: String(q.group || 'top'), browse: q.browse !== false })) || { text: '' });
    }
    if (path === '/api/sizeguide') {
      const url = typeof q.url === 'string' && /^https?:\/\//.test(q.url) ? q.url : '';
      if (!url) return send(res, 400, { error: 'url required' });
      const r = await follow(url).catch(() => null);
      return send(res, 200, { links: r?.status === 200 ? sizeGuideLinks(r.html || '', r.url || url, String(q.hint || '')) : [] });
    }
    if (path === '/api/resale') {
      const queries = (Array.isArray(q.queries) ? q.queries : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 100));
      if (!queries.length) return send(res, 400, { error: 'queries required' });
      return send(res, 200, await searchResale(queries, Math.min(16, +q.limit || 12)));
    }
    const urls = [...new Set((Array.isArray(q.urls) ? q.urls : []).filter((u) => typeof u === 'string' && /^https?:\/\//.test(u)))].slice(0, MAX_URLS);
    const ids = (Array.isArray(q.ids) ? q.ids : []).filter((x) => typeof x === 'string').slice(0, 4);
    const results = await Promise.all(urls.map(async (u) => {
      const k = `${u}|${ids.join('|')}|${q.thumbs ? 1 : 0}`, hit = cache.get(k);
      if (hit && Date.now() - hit.at < 15 * 60000) return hit.result;
      const result = await checkLink(u, ids).catch(() => ({ url: u, ok: false, status: 0, reason: 'could not connect' }));
      // a small copy of the page's product photo, so the app can compare it with the piece before calling it a match
      if (q.thumbs && result.ok && result.image && ['product', 'listing'].includes(result.kind)) result.thumb = await thumb(result.image);
      remember(k, result);
      return result;
    }));
    send(res, 200, { results });
  };
}
