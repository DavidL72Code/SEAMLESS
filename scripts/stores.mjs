// Brand-store search for Seamless "Where can I buy this?". Big retailers run their site search on a handful of shared
// platforms, so each platform gets one reader and any store on it works with no code for that store: Shopify,
// Constructor.io, Bloomreach, Algolia (the Salesforce cartridge), Searchspring, Klevu, Sitecore Discover, Salesforce
// Commerce Cloud store pages, and SAP Commerce. A few big chains with their own search API get their own reader (Gap Inc,
// VF Corp, Zara, ASOS, Nike, Uniqlo). The keys are the public, client-side values each store's own page uses; they are
// read fresh and kept 12 hours. Stores behind bot protection, or on none of these, fall back to the one Google search.
// Every request goes through the link checker's guard (no private addresses). Demo use: stores' terms don't cover it.
import crypto from 'node:crypto';

const CONFIG_TTL = 12 * 3600e3;
const configs = new Map(); // host -> { at, cfg }
const m1 = (s, re) => { const m = re.exec(s || ''); return m ? m[1] : null; };
const json = (r) => { try { return JSON.parse(r.html); } catch { return null; } };
const abs = (u, origin) => { try { return new URL(String(u).replace(/^\/\//, 'https://'), origin).href.replace(/^http:/, 'https:'); } catch { return ''; } };
const money = (v) => (v == null || v === '' ? '' : String(typeof v === 'number' ? v.toFixed(2) : v).replace(/^\$/, ''));
const item = (x) => (x.title && x.url && /^https:\/\//.test(x.image || '') ? x : null);

// ---------- big chains with their own search API ----------
const GAP = { 'gap.com': ['gap', 'www.gap.com'], 'oldnavy.gap.com': ['on', 'oldnavy.gap.com'], 'oldnavy.com': ['on', 'oldnavy.gap.com'], 'bananarepublic.gap.com': ['br', 'bananarepublic.gap.com'], 'bananarepublic.com': ['br', 'bananarepublic.gap.com'], 'athleta.gap.com': ['at', 'athleta.gap.com'], 'athleta.com': ['at', 'athleta.gap.com'] };
const VF = new Set(['thenorthface.com', 'vans.com', 'timberland.com']);
const OWN = {
  async gap(host, q, n, { request }) {
    const [brand, site] = GAP[host];
    const r = await request(`https://api.gap.com/commerce/search/products/v2/cc?keyword=${encodeURIComponent(q)}&brand=${brand}&market=us&locale=en_US&pageSize=${n}&pageNumber=0`, { accept: 'application/json' });
    return (json(r)?.products || []).map((p) => { const c = p.styleColors?.[0] || {}, img = (c.images || []).find((i) => i.type === 'P01') || c.images?.[0]; return item({ title: p.styleName, url: `https://${site}/browse/product.do?pid=${c.ccId}`, image: img ? `https://${site}${img.path}` : '', price: money(c.effectivePrice), sku: String(p.styleId || '') }); });
  },
  async vf(host, q, n, { request, follow }) {
    const origin = `https://www.${host}`, page = await follow(`${origin}/`, { max: 6 * 1024 * 1024 }), siteId = m1(page.html, /siteId:\s*'([A-Z]+-[A-Z]+)'/), brand = m1(page.html, /brandPrefix:"([A-Z]+)"/);
    if (!siteId || !brand) return null;
    const r = await request(`${origin}/api/products/v2/search/productSearch?q=${encodeURIComponent(q)}&start=0&count=${Math.max(5, n)}`, { accept: 'application/json', headers: { siteId, brand, 'x-transaction-id': crypto.randomUUID() } });
    return (json(r)?.products || []).map((p) => item({ title: p.name, url: abs(p.url, origin), image: abs(p.gallery?.[0]?.src, origin), price: money(p.price?.lowCurrent), sku: String(p.styleId || p.id || '') }));
  },
  async zara(host, q, n, { request }) {
    const page = await request(`https://www.zara.com/us/en/search?searchTerm=${encodeURIComponent(q)}`), store = m1(page.html, /"storeId":(\d+)/) || '11719';
    const r = await request(`https://www.zara.com/itxrest/1/search/store/${store}/query?query=${encodeURIComponent(q)}&locale=en_US&limit=${n}&offset=0`, { accept: 'application/json' });
    return (json(r)?.results || []).map((x) => { const c = x.content || {}, seo = c.seo || {}; return item({ title: c.name, url: `https://www.zara.com/us/en/${seo.keyword}-p${seo.seoProductId}.html?v1=${seo.discernProductId}`, image: String(c.xmedia?.[0]?.url || '').replace('{width}', '750'), price: c.price != null ? money(c.price / 100) : '', sku: String(seo.seoProductId || '') }); });
  },
  async asos(host, q, n, { request }) {
    const r = await request(`https://www.asos.com/api/product/search/v2/?q=${encodeURIComponent(q)}&store=US&lang=en-US&currency=USD&country=US&limit=${n}&offset=0`, { accept: 'application/json' });
    return (json(r)?.products || []).map((p) => item({ title: p.name, url: `https://www.asos.com/us/${p.url}`, image: `https://${p.imageUrl}`, price: money(p.price?.current?.value), sku: String(p.id || '') }));
  },
  async nike(host, q, n, { request }) {
    const r = await request(`https://api.nike.com/discover/product_wall/v1/marketplace/US/language/en/consumerChannelId/d9a5bc42-4b9c-4976-858a-f159cf99c647?path=%2Fw&queryType=PRODUCTS&searchTerms=${encodeURIComponent(q)}&anchor=0&count=24`, { accept: 'application/json', headers: { 'nike-api-caller-id': 'nike:dotcom:browse:wall.client:2.0', Origin: 'https://www.nike.com' } });
    return (json(r)?.productGroupings || []).flatMap((g) => (g.products || []).slice(0, 1)).slice(0, n).map((p) => item({ title: `${p.copy?.title || ''} ${p.copy?.subTitle || ''}`.trim(), url: p.pdpUrl?.url, image: p.colorwayImages?.portraitURL, price: money(p.prices?.currentPrice), sku: String(p.productCode || '') }));
  },
  async uniqlo(host, q, n, { request }) {
    const r = await request(`https://www.uniqlo.com/us/api/commerce/v5/en/products?q=${encodeURIComponent(q)}&offset=0&limit=${n}`, { accept: 'application/json' });
    return (json(r)?.result?.items || []).map((x) => {
      const main = x.images?.main || {}, code = main[x.representativeColorDisplayCode] ? x.representativeColorDisplayCode : Object.keys(main)[0];
      return item({ title: `Uniqlo ${x.name || ''}`, url: `https://www.uniqlo.com/us/en/products/${encodeURIComponent(x.productId)}/${x.priceGroup || '00'}${code ? `?colorDisplayCode=${code}` : ''}`, image: main[code]?.image || '', price: money(x.prices?.promo?.value ?? x.prices?.base?.value), sku: String(x.productId || '') });
    });
  },
};
function ownReader(host) {
  if (GAP[host]) return 'gap';
  if (VF.has(host)) return 'vf';
  return { 'zara.com': 'zara', 'asos.com': 'asos', 'nike.com': 'nike', 'uniqlo.com': 'uniqlo' }[host] || null;
}

// ---------- shared platforms: spot one in the store's own page ----------
// where a store's product links don't come back usable, built from the product id instead
const URL_FIX = { 'jcrew.com': (d) => `https://www.jcrew.com/p/${d.id}`, 'ae.com': (d) => `https://www.ae.com/us/en${d.url}` };
export function detectPlatform(html, origin) {
  const shop = m1(html, /Shopify\.shop\s*=\s*"([^"]+)"/);
  if (shop) return { platform: 'shopify', root: m1(html, /Shopify\.routes\.root\s*=\s*"([^"]+)"/) || '/' };
  const ckey = m1(html, /\b(key_[A-Za-z0-9]{16})\b/);
  if (ckey) return { platform: 'constructor', key: ckey, host: m1(html, /"constructorApiUrl":"https:\/\/([a-z0-9.-]+)"/) || 'ac.cnstrc.com' };
  const acct = m1(html, /br_data\.acct_id\s*=\s*"(\d+)"/), dkey = m1(html, /br_data\.domain_key\s*=\s*"([^"]+)"/);
  if (acct && dkey) return { platform: 'bloomreach', account: acct, domain: dkey };
  const alg = m1(html, /var algoliaData = (\{.*?\});\s*<\/script>/s);
  if (alg) { try { const a = JSON.parse(alg); if (a.applicationID && a.searchApiKey && a.productsIndex) return { platform: 'algolia', app: a.applicationID, key: a.searchApiKey, index: a.productsIndex }; } catch {} }
  const ss = m1(html, /searchspring:\{siteId:"([a-z0-9]{6})"/) || m1(html, /searchspring[^<]{0,200}?siteId['"]?\s*[:=]\s*['"]([a-z0-9]{6})['"]/i);
  if (ss) return { platform: 'searchspring', site: ss };
  const kkey = m1(html, /apiKey:\s*"(klevu-\d+)"/), khost = m1(html, /([a-z0-9]+\.ksearchnet\.com)/);
  if (kkey && khost) return { platform: 'klevu', key: kkey, host: khost };
  const rfk = m1(html, /"reflektion_api_url":"([^"]+)"/), rid = m1(html, /"reflektion_search_page_widget_id":"(rfkid_\d+)"/);
  if (rfk && rid) return { platform: 'sitecore', api: rfk.replace(/\\\//g, '/'), widget: rid };
  const occ = m1(html, /<meta name="occ-backend-base-url" content="([^"]+)"/), base = m1(html, /"baseSite":\{"entities":\{"([A-Za-z0-9_-]+)"/);
  if (occ && base) return { platform: 'sap', base: occ, site: base };
  const sf = /\/on\/demandware\.store\/Sites-([A-Za-z0-9_-]+?)-Site\/([A-Za-z_]+)\//.exec(html);
  if (sf || /demandware\.static|dwvar_|\/dw\/image\//.test(html)) return { platform: 'sfcc', site: sf?.[1] || null, locale: sf?.[2] || null };
  return null;
}
const decodeAll = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&trade;|&reg;/g, '').replace(/\s+/g, ' ').trim();

// Salesforce Commerce Cloud store pages: one tile parser for every SFCC store front
export function parseSfccTiles(html, origin) {
  const re = /<(?:div|li|article|section)\b(?=[^>]*\bclass="[^"]*product[^"]*")(?=[^>]*\bdata-(?:pid|itemid|item-id)="([^"]+)")[^>]*>/g;
  const marks = []; let m; while ((m = re.exec(html))) marks.push({ pid: m[1], i: m.index, tag: m[0] });
  const out = [], seen = new Set();
  for (let k = 0; k < marks.length; k++) {
    const { pid, i, tag } = marks[k]; if (seen.has(pid)) continue; seen.add(pid);
    const chunk = html.slice(i, k + 1 < marks.length ? marks[k + 1].i : i + 20000).replace(/<script[\s\S]*?<\/script>/g, '').replace(/&quot;/g, '"').replace(/\\\//g, '/');
    const href = m1(chunk, /href="([^"#]+?\.html[^"]*)"/);
    const img = m1(chunk, /(?:data-src|src|srcset|data-srcset|"url")[=:]"((?:https?:)?\/\/[^"\s]+?(?:\/dw\/image\/|demandware\.static|scene7|\/is\/image\/)[^"\s]*)/);
    const name = m1(tag, /aria-label="([^"]+)"/) || m1(chunk, /data-pname="([^"]+)"/) || m1(chunk, /<a[^>]+\.html[^>]+title="([^"]+)"/) || m1(chunk, /data-product_name="([^"]+)"/)
      || m1(chunk, /class="[^"]*(?:pdp-link|product-name|tile-name|product-tile__name|name-link)[^"]*"[^>]*>\s*(?:<[^>]+>\s*)*([^<]{3,})/) || m1(chunk, /<img[^>]+alt="([^"]{3,})"/);
    const price = m1(chunk, /class="[^"]*(?:sales|price-sales|sale-price)[^"]*"[\s\S]{0,400}?content="([\d.]+)"/) || m1(chunk, /\$\s?([\d,]+\.\d{2})/);
    const x = item({ title: name && decodeAll(name).replace(/^View /, ''), url: href ? abs(decodeAll(href), origin) : '', image: img ? abs(decodeAll(img), origin) : '', price: money(price), sku: pid });
    if (x) out.push(x);
  }
  return out;
}

const PLATFORM = {
  async shopify(c, origin, q, n, { request }) {
    const r = await request(`${origin}${c.root}search/suggest.json?q=${encodeURIComponent(q)}&resources%5Btype%5D=product&resources%5Blimit%5D=${Math.min(10, n)}`, { accept: 'application/json' });
    return (json(r)?.resources?.results?.products || []).map((p) => item({ title: decodeAll(p.title), url: abs(String(p.url || `/products/${p.handle}`).split('?')[0], origin), image: abs(typeof p.image === 'string' ? p.image : p.featured_image?.url, origin), price: money(p.price), sku: String(p.id || '') }));
  },
  async constructor(c, origin, q, n, { request }, host) {
    const r = await request(`https://${c.host}/search/${encodeURIComponent(q)}?key=${c.key}&num_results_per_page=${n}&page=1&fmt_options%5Bshow_hidden_fields%5D=true`, { accept: 'application/json' });
    return (json(r)?.response?.results || []).map((x) => { const d = x.data || {}, fix = URL_FIX[host]; return item({ title: decodeAll(x.value), url: fix ? fix(d) : abs(d.url, origin), image: abs(d.image_url, origin), price: money(d.price ?? d.salePrice ?? d.price_data_AEO_US?.minSalePrice), sku: String(d.id || '') }); });
  },
  async bloomreach(c, origin, q, n, { request }) {
    const p = new URLSearchParams({ account_id: c.account, domain_key: c.domain, request_type: 'search', search_type: 'keyword', q, rows: String(n), start: '0', fl: 'pid,title,url,thumb_image,price,sale_price', url: `${origin}/search?q=${encodeURIComponent(q)}` });
    const r = await request(`https://core.dxpapi.com/api/v1/core/?${p}`, { accept: 'application/json' });
    return (json(r)?.response?.docs || []).map((d) => item({ title: decodeAll(d.title), url: abs(d.url, origin), image: abs(d.thumb_image, origin), price: money(d.sale_price ?? d.price), sku: String(d.pid || '') }));
  },
  async algolia(c, origin, q, n, { request }) {
    const r = await request(`https://${c.app}-dsn.algolia.net/1/indexes/${encodeURIComponent(c.index)}/query`, { method: 'POST', accept: 'application/json', body: JSON.stringify({ query: q, hitsPerPage: n }),
      headers: { 'X-Algolia-Application-Id': c.app, 'X-Algolia-API-Key': c.key, 'Content-Type': 'application/json', Referer: `${origin}/` } });
    return (json(r)?.hits || []).map((h) => item({ title: decodeAll(h.name || h.title), url: abs(h.pdpLink || h.url, origin), image: abs(h.image_groups?.[0]?.images?.[0]?.dis_base_link || h.image_groups?.[0]?.images?.[0]?.link || h.image || h.imageUrl, origin), price: money(h.variantData?.styleDataPrices?.USD ?? h.price?.USD ?? h.price), sku: String(h.masterID || h.objectID || '') }));
  },
  async searchspring(c, origin, q, n, { request }) {
    const r = await request(`https://${c.site}.a.searchspring.io/api/search/search.json?siteId=${c.site}&q=${encodeURIComponent(q)}&resultsFormat=native&resultsPerPage=${n}&page=1`, { accept: 'application/json' });
    return (json(r)?.results || []).map((x) => item({ title: decodeAll(x.name), url: abs(x.url, origin), image: abs(x.imageUrl || x.thumbnailImageUrl, origin), price: money(x.price), sku: String(x.uid || x.id || '') }));
  },
  async klevu(c, origin, q, n, { request }) {
    const body = { context: { apiKeys: [c.key] }, recordQueries: [{ id: 'productSearch', typeOfRequest: 'SEARCH', settings: { query: { term: q }, typeOfRecords: ['KLEVU_PRODUCT'], limit: n, offset: 0 } }] };
    const r = await request(`https://${c.host}/cs/v2/search`, { method: 'POST', accept: 'application/json', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
    return (json(r)?.queryResults?.[0]?.records || []).map((x) => item({ title: decodeAll(x.name), url: abs(x.url, origin), image: abs(x.imageUrl || x.image, origin), price: money(x.salePrice), sku: String(x.itemGroupId || x.id || '') }));
  },
  async sitecore(c, origin, q, n, { request }) {
    const data = { widget: { rfkid: c.widget }, query: { keyphrase: [q] }, n_item: n, page_number: 1, content: { product: {} } };
    const r = await request(`${c.api}?data=${encodeURIComponent(JSON.stringify(data))}`, { accept: 'application/json' });
    return (json(r)?.content?.product?.value || []).map((x) => item({ title: decodeAll(x.name), url: abs(x.product_url, origin), image: abs(x.image_url, origin), price: money(x.final_price ?? x.price), sku: String(x.product_group || x.id || '') }));
  },
  async sap(c, origin, q, n, { request }) {
    for (const prefix of ['/ws/v2/', '/occ/v2/']) {
      const r = await request(`${c.base}${prefix}${c.site}/products/search?query=${encodeURIComponent(q)}&pageSize=${n}&currentPage=0&fields=FULL&lang=en&curr=USD`, { accept: 'application/json' });
      const j = json(r); if (!j?.products) continue;
      return j.products.map((p) => item({ title: decodeAll(p.name), url: `${origin}/product/${p.baseProduct || p.code}`, image: abs(p.images?.[0]?.url, c.base), price: money(p.priceRange?.minPrice?.value ?? p.price?.value), sku: String(p.baseProduct || p.code || '') }));
    }
    return [];
  },
  async sfcc(c, origin, q, n, { request }) {
    const pages = [c.site && c.locale ? `${origin}/on/demandware.store/Sites-${c.site}-Site/${c.locale}/Search-UpdateGrid?q=${encodeURIComponent(q)}&start=0&sz=${n}` : null, `${origin}/search?q=${encodeURIComponent(q)}`].filter(Boolean);
    for (const u of pages) { const r = await request(u, { max: 6 * 1024 * 1024 }); if (r.status !== 200) continue; const got = parseSfccTiles(r.html, origin); if (got.length) return got.slice(0, n); }
    return [];
  },
};

// the store's front page, where its platform and keys are read; tries www. first, follows redirects (tommy.com -> usa.tommy.com)
async function storeConfig(host, { follow }) {
  const hit = configs.get(host); if (hit && Date.now() - hit.at < CONFIG_TTL) return hit.cfg;
  let cfg = { platform: null, origin: `https://www.${host}`, why: 'not reached' };
  for (const start of [`https://www.${host}/`, `https://${host}/`]) {
    let r; try { r = await follow(start, { max: 6 * 1024 * 1024 }); } catch { continue; }
    const origin = new URL(r.url).origin;
    const blocked = (x) => x.status !== 200 || /access denied|just a moment|client challenge|captcha/i.test(x.html.slice(0, 4000)) || x.html.length < 4000;
    if (blocked(r)) { // the front page is blocked, but the search page often isn't (Ralph Lauren)
      let s2; try { s2 = await follow(`${new URL(start).origin}/search?q=jacket`, { max: 6 * 1024 * 1024 }); } catch {}
      const found = s2 && !blocked(s2) ? detectPlatform(s2.html, new URL(s2.url).origin) : null;
      if (found) { cfg = { ...found, origin: new URL(s2.url).origin }; break; }
      cfg = { platform: null, origin, why: `blocked (${r.status})` }; continue;
    }
    let found = detectPlatform(r.html, origin);
    if (!found && host === 'ae.com') { try { const e = await follow(`${origin}/__/env.js`, { accept: '*/*' }); const key = m1(e.html, /"constructorApiKey":"(key_[^"]+)"/); if (key) found = { platform: 'constructor', key, host: m1(e.html, /"constructorApiUrl":"https:\/\/([a-z0-9.-]+)"/) || 'ac.cnstrc.com' }; } catch {} }
    if (!found) { // the search page sometimes carries what the front page doesn't (J.Crew's key)
      try { const s2 = await follow(`${origin}/search?q=jacket`, { max: 6 * 1024 * 1024 }); if (s2.status === 200) found = detectPlatform(s2.html, origin); } catch {}
    }
    cfg = found ? { ...found, origin } : { platform: null, origin, why: 'no known search platform' };
    break;
  }
  configs.set(host, { at: Date.now(), cfg });
  return cfg;
}

/** Search one store for a phrase: { platform, products: [{ title, url, image, price, sku }], why? }. host: "jcrew.com". */
export async function searchStore(host, q, { request, follow, limit = 8 }) {
  const own = ownReader(host);
  if (own) { try { const got = await OWN[own](host, q, limit, { request, follow }); if (got) return { platform: own, products: got.filter(Boolean).slice(0, limit) }; } catch (e) { return { platform: own, products: [], why: e.message }; } }
  const cfg = await storeConfig(host, { follow });
  if (!cfg.platform) return { platform: null, products: [], why: cfg.why };
  try { return { platform: cfg.platform, products: (await PLATFORM[cfg.platform](cfg, cfg.origin, q, limit, { request }, host)).filter(Boolean).slice(0, limit) }; }
  catch (e) { return { platform: cfg.platform, products: [], why: e.message }; }
}
