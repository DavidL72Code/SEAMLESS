/* Seam places: free map and encyclopedia lookups for the agents, in place of web search (the free Gemini key has about
 * 20 searches a day, often none). OpenStreetMap's Nominatim finds a town, a named place (what it is, where), or places
 * of a kind inside an area; Wikipedia says what a named venue is ("a multi-purpose arena"). No key. Nominatim allows one
 * request a second, so calls are spaced and every answer is kept for the session. */
(function (root) {
  const NOM = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1';
  // the kinds of place the agent can look for, as the words Nominatim knows for them (its "special phrases")
  const KINDS = {
    farm: ['farm shop'], beach: ['beach'], trail: ['nature reserve', 'park'], park: ['park'], nightclub: ['nightclub'],
    bar: ['bar', 'pub'], restaurant: ['restaurant'], cafe: ['cafe'], stadium: ['stadium'], theatre: ['theatre', 'arts centre'],
    event_venue: ['events venue'], gym: ['fitness centre'], ski_area: ['ski resort'], museum: ['museum'], church: ['church'],
    hotel: ['hotel'], mall: ['mall'], golf: ['golf course'], zoo: ['zoo'], theme_park: ['theme park'],
  };
  const enc = encodeURIComponent, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let next = 0;
  const cache = new Map();
  async function get(url) {
    if (cache.has(url)) return cache.get(url);
    const wait = next - Date.now(); next = Math.max(next, Date.now()) + 1100;
    if (wait > 0) await sleep(wait);
    const r = await fetch(url, { headers: { 'Accept-Language': 'en' } });
    if (!r.ok) throw new Error(`The map search answered ${r.status}.`);
    const j = await r.json(); cache.set(url, j); return j;
  }
  const townOf = (a = {}) => a.city || a.town || a.village || a.suburb || a.county || '';
  const describe = (g) => ({ name: g.name || g.display_name.split(',')[0], kind: String(g.type || '').replace(/_/g, ' '), town: townOf(g.address) });

  /** A town or area: its name and center. */
  async function town(name) {
    const [g] = await get(`${NOM}&limit=1&q=${enc(name)}`);
    return g ? { name: g.name || name, lat: +g.lat, lon: +g.lon } : null;
  }
  /** Places of a kind (a key of KINDS) within about km of a town. */
  async function near(kind, place, km = 30) {
    const words = KINDS[kind]; if (!words) return { error: `Unknown kind "${kind}".` };
    const t = await town(place); if (!t) return { error: `Couldn't find "${place}" on the map.` };
    const d = km / 111, dl = d / Math.cos((t.lat * Math.PI) / 180);
    const box = [t.lon - dl, t.lat + d, t.lon + dl, t.lat - d].map((x) => x.toFixed(4)).join(',');
    const seen = new Set(), places = [];
    for (const w of words) {
      for (const g of await get(`${NOM}&limit=10&bounded=1&viewbox=${box}&q=${enc(w)}`)) {
        const p = describe(g); if (!g.name || seen.has(p.name)) continue;
        seen.add(p.name); places.push(p);
      }
      if (places.length >= 6) break;
    }
    return { near: t.name, kind, places: places.slice(0, 6) };
  }
  /** What a named place is: the map's kind and town, and Wikipedia's first lines when it has a page. */
  async function about(name, place = '') {
    const [g] = await get(`${NOM}&limit=1&q=${enc(place ? `${name}, ${place}` : name)}`);
    const wiki = await wikipedia(name, place);
    return { found: !!(g || wiki), ...(g ? describe(g) : {}), ...(wiki ? { wikipedia: wiki } : {}) };
  }
  // the first lines of the page whose title carries the name; nothing for a near miss
  async function wikipedia(name, place) {
    try {
      const s = await (await fetch(`https://en.wikipedia.org/w/api.php?action=opensearch&limit=3&format=json&origin=*&search=${enc(`${name} ${place}`.trim())}`)).json();
      const key = String(name).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const title = (s[1] || []).find((t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').includes(key));
      if (!title) return '';
      const p = await (await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${enc(title)}`)).json();
      return p.type === 'disambiguation' ? '' : String(p.extract || '').slice(0, 420);
    } catch { return ''; }
  }
  const api = { KINDS, town, near, about };
  root.SeamPlaces = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
