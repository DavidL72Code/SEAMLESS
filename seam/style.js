/* Seam style: what a stylist knows, written as code. Garment colors and palettes, layers, warmth, formality, and how
 * to dress for a forecast. Pure (no DOM, no network), unit-tested in Node. The agents read its facts in their brief and
 * get its verdicts back from their check tools; none of it is left to a model to guess. Warmth and formality are 1-5,
 * the same scale the closet scan gives each piece. */
(function (root) {
  // ---------- colors ----------
  // garment colors, not screen primaries: "brown" is a leather brown, "khaki" a chino khaki
  const COLOR = {
    black: '#1d1d1f', white: '#f7f7f5', offwhite: '#f1eee6', ivory: '#f3efe3', cream: '#f1e8d4', ecru: '#e8e2d0', bone: '#e6dfcf', oatmeal: '#d8ccb4',
    beige: '#d9c7a7', stone: '#cfc6b4', sand: '#d4c09a', taupe: '#8b7d6b', tan: '#c39b6d', camel: '#b98a55', khaki: '#b4a479',
    brown: '#6b4a33', chocolate: '#4a3022', espresso: '#3b2a20', mocha: '#7a5c48', cognac: '#9a5a2c',
    grey: '#8e8e93', heather: '#9a9a9a', silver: '#c0c0c4', charcoal: '#3a3d42',
    navy: '#1f2a44', denim: '#4f6f9f', lightwash: '#8fa9c9', indigo: '#2f3a63', olive: '#6b6b3a',
    rust: '#a4502a', terracotta: '#b5603f', brick: '#9c3e2b', orange: '#d9772f', coral: '#e07a5f', mustard: '#c99a2e', ochre: '#b8862b', yellow: '#e3c34a', gold: '#c9a54a',
    red: '#b3343a', burgundy: '#6e1f2e', pink: '#e3a3b1', blush: '#e8c4c0', fuchsia: '#c2357d',
    purple: '#6d4c7d', plum: '#5a2e4f', lavender: '#b7a6d6', lilac: '#c8a2c8',
    blue: '#4f6f9f', cobalt: '#2f55a4', sky: '#8fb8de', teal: '#2f6f73', turquoise: '#3fb0ac',
    green: '#4e6a3e', forest: '#2e4a33', emerald: '#2e7d5b', sage: '#a3ae8f', mint: '#a8d8c0',
  };
  // the colors that go with everything; navy, denim, khaki, camel, and olive work as neutrals in clothes
  const NEUTRAL = new Set(['black', 'white', 'offwhite', 'ivory', 'cream', 'ecru', 'bone', 'oatmeal', 'beige', 'stone', 'sand', 'taupe', 'tan', 'camel', 'khaki',
    'brown', 'chocolate', 'espresso', 'mocha', 'cognac', 'grey', 'heather', 'silver', 'charcoal', 'navy', 'denim', 'lightwash', 'indigo', 'olive']);
  const ALIAS = { gray: 'grey', 'off white': 'offwhite', 'light wash': 'lightwash', 'light-wash': 'lightwash', 'mid wash': 'denim', 'medium wash': 'denim',
    'dark wash': 'indigo', 'raw denim': 'indigo', 'heather grey': 'heather', 'heather gray': 'heather', maroon: 'burgundy', wine: 'burgundy', oxblood: 'burgundy',
    'army green': 'olive', army: 'olive', 'navy blue': 'navy', 'sky blue': 'sky', 'light blue': 'sky', 'baby blue': 'sky', 'powder blue': 'sky',
    'royal blue': 'cobalt', royal: 'cobalt', 'hunter green': 'forest', hunter: 'forest', 'dark green': 'forest', 'light grey': 'silver', 'light gray': 'silver',
    'dark grey': 'charcoal', 'dark gray': 'charcoal', 'dark brown': 'chocolate', 'light brown': 'tan', magenta: 'fuchsia', 'hot pink': 'fuchsia', clay: 'terracotta' };
  const PHRASES = Object.keys(ALIAS).filter((k) => /[ -]/.test(k));
  const norm = (s) => ` ${String(s || '').toLowerCase().replace(/[^a-z]+/g, ' ')} `;
  // every color word in a string, in order of appearance (two-word names first, so "light wash" isn't "wash")
  function colorWords(s) {
    let t = norm(s); const found = [];
    for (const p of PHRASES) { const k = t.indexOf(` ${p.replace('-', ' ')} `); if (k >= 0) { found.push([k, ALIAS[p]]); t = t.slice(0, k) + ' '.repeat(p.length + 1) + t.slice(k + p.length + 1); } }
    for (const m of t.matchAll(/[a-z]+/g)) { const w = ALIAS[m[0]] || m[0]; if (COLOR[w]) found.push([m.index, w]); }
    return [...new Set(found.sort((a, b) => a[0] - b[0]).map((x) => x[1]))];
  }
  const DENIM = /\b(jeans?|denim|chambray)\b/;
  const textOf = (i) => norm(`${i.name || ''} ${i.type || ''}`);
  /** A piece's colors as known color names: from its colors, else read off its name, else what the garment usually is. */
  function colorsOf(item) {
    const txt = textOf(item), denim = DENIM.test(txt);
    let cs = colorWords((item.colors || []).join(' / '));
    if (!cs.length) cs = colorWords(`${item.name || ''}`);
    if (!cs.length && /\bbreton\b/.test(txt)) cs = ['white', 'navy'];
    if (!cs.length && denim) cs = ['denim'];
    if (!cs.length && /\b(chinos?|khakis)\b/.test(txt)) cs = ['khaki'];
    // blue jeans are denim, a neutral, not a blue accent
    if (denim) cs = cs.map((c) => (c === 'blue' || c === 'cobalt' ? 'denim' : c === 'sky' ? 'lightwash' : c));
    return cs;
  }
  function hsl(hex) {
    const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return { h: 0, s: 0, l };
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, s, l };
  }
  const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  // a dark, dusty, or pale color is quiet enough to sit beside its opposite (burgundy and forest, not red and green)
  const muted = (c) => { const { s, l } = hsl(COLOR[c]); return s < 0.5 || l < 0.32 || l > 0.78; };

  // ---------- patterns ----------
  const LOUD = new Set(['striped', 'plaid', 'graphic', 'floral']);
  function patternOf(item) {
    const p = String(item.pattern || '').toLowerCase();
    if (LOUD.has(p)) return p;
    const t = textOf(item);
    if (/\b(stripe[sd]?|striped|breton|pinstripe)\b/.test(t)) return 'striped';
    if (/\b(plaid|tartan|gingham|check|checked|houndstooth)\b/.test(t)) return 'plaid';
    if (/\b(graphic|logo|print|printed)\b/.test(t)) return 'graphic';
    if (/\b(floral|flowers?)\b/.test(t)) return 'floral';
    return p === 'other' ? 'other' : 'solid';
  }

  // ---------- layers ----------
  // base: worn against the skin; mid: over a base, can be worn alone (except a blazer or vest); outer: the jacket or coat
  const LAYERS = [
    ['mid', 'tailored', /\b(blazer|sport ?coat|suit jacket|waistcoat)\b/],
    // jacket-weight shirts: worn open over a tee, never as the inner shirt (heavy flannel, wool, cord, quilted, CPO)
    ['mid', 'overshirt', /\b(overshirt|shacket|shirt jacket|chore shirt|chore|cpo|quilted shirt|work shirt|heavyweight shirt|heavy shirt|wool shirt|corduroy shirt|cord shirt|fleece shirt|padded shirt|sherpa shirt|flannel shirt|flannel|plaid shirt jacket)\b/],
    ['mid', 'vest', /\b(puffer vest|down vest|sweater vest|vest|gilet)\b/],
    ['outer', 'outer', /\b(coat|overcoat|topcoat|pea ?coat|parka|puffer|anorak|windbreaker|raincoat|rain jacket|trench|jacket|bomber|trucker|harrington)\b/],
    ['mid', 'knit', /\b(sweater|jumper|pullover|knit|cardigan|sweatshirt|hoodie|hoody|fleece|quarter zip|half zip)\b/],
    ['base', 'base', /\b(tee|t ?shirt|tank|cami|camisole|polo|henley|shirt|oxford|button (down|up)|blouse|turtleneck|bodysuit|top|long ?sleeve)\b/],
  ];
  // what Gemini saw in the piece's photo (item.read, from Seamless's piece read) wins over what its name suggests
  const READ_LAYER = { base: ['base', 'base'], mid: ['mid', 'knit'], overshirt: ['mid', 'overshirt'], outer: ['outer', 'outer'], tailored: ['mid', 'tailored'], vest: ['mid', 'vest'] };
  /** Where a piece sits in the layers: { layer: base|mid|outer|dress|null, kind }. */
  function layerOf(item) {
    const cat = item.category;
    if (cat === 'dress') return { layer: 'dress', kind: 'dress' };
    if (cat !== 'top' && cat !== 'outerwear') return { layer: null, kind: null };
    const r = item.read && READ_LAYER[item.read.layer];
    // a read that says inner shirt but rates it warm (3+) and not a knit is a jacket-weight shirt: the photo read
    // tends to call a heavy flannel or work shirt a shirt. A turtleneck, thermal, or sweatshirt stays what it is.
    if (r && r[1] === 'base' && Number(item.read.warmth) >= 3 && item.read.knit !== true && !/\b(turtleneck|thermal|waffle|henley|sweatshirt|hoodie|long ?sleeve tee)\b/.test(textOf(item))) return { layer: 'mid', kind: 'overshirt' };
    if (r) return { layer: r[0], kind: r[1] === 'knit' && item.read.knit === false ? 'mid' : r[1] };
    const t = textOf(item);
    for (const [layer, kind, re] of LAYERS) if (re.test(t)) return { layer, kind };
    return cat === 'outerwear' ? { layer: 'outer', kind: 'outer' } : { layer: 'base', kind: 'base' };
  }

  // ---------- warmth and formality ----------
  // what each garment usually is; the scan's own number wins inside that range ("lightweight sweater" stays a 3)
  const WARMTH = [
    [/\b(puffer|down) vest\b/, 3, 3], [/\blinen\b/, 1, 2],
    [/\b(down|puffer|parka|shearling|sherpa)\b/, 5, 5], [/\b(overcoat|topcoat|pea ?coat|wool coat|duffle)\b/, 4, 5],
    [/\b(trench|raincoat|rain jacket|windbreaker|anorak)\b/, 2, 3], [/\b(cable|chunky|fisherman|cashmere|fleece)\b/, 4, 4],
    [/\b(sweater|jumper|pullover|knit|cardigan)\b/, 3, 4], [/\b(hoodie|hoody|sweatshirt|quarter zip|half zip)\b/, 3, 3],
    [/\b(blazer|sport ?coat|suit jacket)\b/, 2, 3], [/\b(overshirt|shacket|shirt jacket|flannel)\b/, 2, 3],
    [/\b(jacket|bomber|trucker|coat)\b/, 2, 4], [/\b(vest|gilet)\b/, 2, 3],
    [/\b(turtleneck|long ?sleeve|henley)\b/, 2, 2], [/\b(oxford|button (down|up)|shirt|blouse|polo)\b/, 1, 2],
    [/\b(tee|t ?shirt|tank|cami|camisole)\b/, 1, 1], [/\b(shorts|skort)\b/, 1, 1],
    [/\b(jeans|denim|chinos?|trousers|pants|slacks|cords?|corduroys?|joggers|sweatpants)\b/, 2, 3], [/\bskirt\b/, 1, 2], [/\bdress\b/, 1, 3],
  ];
  const FORMALITY = [
    [/\b(tux|tuxedo|gown|black tie)\b/, 5, 5], [/\b(suit|blazer|sport ?coat|dress shirt|dress pants|slacks|trousers|waistcoat)\b/, 3, 5],
    [/\b(overcoat|topcoat|pea ?coat|wool coat|trench)\b/, 3, 5],
    [/\b(sweatpants|joggers|leggings|track|gym|athletic|running|flip ?flops|slides|pajamas?|pyjamas?|lounge)\b/, 1, 1],
    [/\b(hoodie|hoody|sweatshirt|graphic|tank)\b/, 1, 2], [/\bshorts\b/, 1, 2], [/\b(tee|t ?shirt)\b/, 1, 2],
    [/\b(sneakers?|trainers?|canvas)\b/, 1, 3], [/\b(jeans|denim)\b/, 1, 3],
  ];
  const SHOE_FORMALITY = [[/\b(oxfords?|derby|derbies|brogues?|monk|dress shoes?|heels|pumps)\b/, 3, 5], [/\bloafers?\b/, 3, 4], [/\b(chelsea|chukka)\b/, 2, 4]];
  function scaled(item, table, own) {
    const t = textOf(item);
    const hit = table.find(([re]) => re.test(t));
    const v = Number.isFinite(own) ? own : null;
    if (!hit) return v;
    const [, lo, hi] = hit;
    return v == null ? Math.round((lo + hi) / 2) : Math.min(hi, Math.max(lo, v));
  }
  const TOPWEAR = new Set(['top', 'outerwear', 'dress']);
  /** A sweater-like knit texture, sweater polos and waffle or thermal knits included: two of these never stack. */
  const isKnit = (i) => (i.read && typeof i.read.knit === 'boolean' ? i.read.knit && TOPWEAR.has(i.category) : layerOf(i).kind === 'knit');
  /** Looks wrong with nothing under it: jackets and coats always; overshirts, blazers, vests, open cardigans as read. */
  // an overshirt the read promoted from 'base' (see layerOf) needs a tee whatever the read said about needs_under
  const promoted = (i) => i.read?.layer === 'base' && layerOf(i).kind === 'overshirt';
  // a cardigan worn alone reads as a missing shirt: it always wants a top under it
  const cardigan = (i) => /\bcardigan\b/.test(textOf(i));
  const needsUnder = (i) => { const l = layerOf(i); return l.layer === 'outer' || promoted(i) || cardigan(i) || (i.read && typeof i.read.needsUnder === 'boolean' ? i.read.needsUnder : ['tailored', 'vest', 'overshirt'].includes(l.kind)); };
  const isDenim = (i) => (i.read && typeof i.read.denim === 'boolean' ? i.read.denim : DENIM.test(textOf(i)));
  /** Warmth 1-5. Bottoms and shoes count for less on top: warmth here is about what's on your top half. */
  // sleeveless is cold whatever the fabric: a knit sleeveless dress is still bare arms
  const warmthOf = (item) => (/\b(sleeveless|strappy|spaghetti|slip dress|tank|cami|camisole|halter)\b/.test(textOf(item)) ? 1 : scaled(item, WARMTH, item.read?.warmth ?? item.warmth) ?? (item.category === 'outerwear' ? 3 : 2));
  const formalityOf = (item) => scaled(item, item.category === 'shoes' ? SHOE_FORMALITY.concat(FORMALITY) : FORMALITY, item.read?.formality ?? item.formality);

  // ---------- the forecast, as what to wear ----------
  // top layers add up: tee 1 + sweater 4 + jacket 3. What the coldest hour needs, by feels-like low (°F):
  const warmthNeed = (feelsLo) => (feelsLo >= 68 ? 1 : feelsLo >= 58 ? 2 : feelsLo >= 48 ? 3 : feelsLo >= 38 ? 5 : feelsLo >= 28 ? 6 : 8);
  const EXAMPLE = { 1: 'a tee', 2: 'a shirt, or a tee and a light layer', 3: 'a sweater, or a shirt and an overshirt', 5: 'a shirt and a jacket, or a sweater and a jacket', 6: 'a sweater under a jacket', 8: 'a sweater under a warm coat' };
  const needsOuter = (w) => w.feelsLo <= 44 || (w.rain >= 50 && w.hi < 80);
  // layers on top: two is plenty; three once the day needs warmth 5 (feels below about 48°F), where a shirt and a sweater
  // fall short and want a coat over them (the cap said 38°F while warmth asked for a coat: a shirt, sweater, and overcoat
  // on a 42°F morning was sent back both ways). Unknown weather: three.
  const maxLayers = (w) => (!w || !Number.isFinite(w.feelsLo) ? 3 : warmthNeed(w.feelsLo) >= 5 ? 3 : 2);
  const tooColdForLegs = (w) => w.feelsLo < 55 && w.hi < 72;
  /** One line for the brief: what this forecast asks of an outfit, from the same thresholds checkLook uses. With the
   *  pool, it names the outer layers that fit, so a first draft doesn't forget the jacket. */
  function dressFor(w, { pool = [] } = {}) {
    if (!w) return '';
    const need = warmthNeed(w.feelsLo), parts = [`top layers adding up to warmth ${need} or more (${EXAMPLE[need]})`];
    const outers = pool.filter((i) => layerOf(i).layer === 'outer').sort((a, b) => warmthOf(b) - warmthOf(a)).slice(0, 3);
    if (needsOuter(w)) parts.push(`${w.feelsLo <= 44 ? 'an outer layer' : 'an outer layer for the rain'}${outers.length ? ` (yours: ${outers.map((i) => `${i.name} ${i.id}`).join(', ')})` : ''}`);
    parts.push(`at most ${maxLayers(w)} layers on top, and not much more warmth than ${need + 4}`);
    if (tooColdForLegs(w)) parts.push('long pants or a long skirt, and closed shoes');
    if (w.rain >= 60) parts.push('no suede');
    if (w.hi >= 82) parts.push('nothing heavy (warmth 5)');
    if (w.hi - w.feelsLo >= 15 && need >= 3) parts.push(`layers that come off, since it reaches ${w.hi}°F`);
    return parts.join('; ');
  }

  // ---------- the palette ----------
  const WORN = new Set(['top', 'outerwear', 'bottom', 'skirt', 'dress', 'shoes']);
  /**
   * The outfit's colors: { colors: [hex], label, clash: null | { why, pieces } }. Neutrals go with anything. Accent
   * colors group into hue families; one family is an accent, two are fine side by side on the color wheel, or opposite
   * when one is quiet. Three families, or two loud ones that neither sit together nor oppose, clash. A patterned
   * piece counts once, by its main color: the pattern is one unit.
   */
  function palette(pieces) {
    const worn = pieces.filter((i) => WORN.has(i.category));
    const all = [], fams = [];
    for (const i of worn) {
      const cs = colorsOf(i);
      cs.forEach((c) => all.push(c));
      const counted = patternOf(i) === 'solid' && i.category !== 'shoes' ? cs : cs.slice(0, 1);
      for (const c of counted) {
        if (NEUTRAL.has(c)) continue;
        const { h } = hsl(COLOR[c]);
        const f = fams.find((x) => hueGap(x.h, h) <= 35);
        if (f) { if (!f.pieces.includes(i)) f.pieces.push(i); if (!f.names.includes(c)) f.names.push(c); }
        else fams.push({ h, names: [c], pieces: [i] });
      }
    }
    const uniq = [...new Set(all)];
    const colors = uniq.slice(0, 5).map((c) => COLOR[c]);
    if (!uniq.length) return { colors, label: '', clash: null };
    const quiet = (f) => f.names.every(muted);
    let clash = null;
    if (fams.length >= 3) clash = { why: `${fams.map((f) => say(f.names[0])).join(', ')} is too many colors`, fams };
    else if (fams.length === 2) {
      const gap = hueGap(fams[0].h, fams[1].h), [a, b] = fams;
      const ok = gap <= 60 || (gap >= 140 && (quiet(a) || quiet(b))) || (quiet(a) && quiet(b));
      if (!ok) clash = { why: `${say(a.names[0])} and ${say(b.names[0])} clash`, fams };
    }
    // name it only when most of the outfit's colors are known: one khaki piece beside two unknowns isn't "All khaki"
    const known = worn.filter((i) => colorsOf(i).length).length;
    const names = fams.length === 1 ? fams[0].names.map(say) : fams.map((f) => say(f.names[0]));
    const label = clash || known < 2 || known < worn.length * 0.6 ? ''
      : !fams.length ? (uniq.length === 1 ? `All ${say(uniq[0])}` : 'Neutrals')
        : uniq.every((c) => !NEUTRAL.has(c)) && fams.length === 1 ? `Tonal ${names[0]}`
          : names.length === 1 ? `${cap(names[0])} accent` : `${cap(names[0])} and ${names[1]}`;
    return { colors, label, clash };
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const say = (c) => ({ offwhite: 'off-white', lightwash: 'light wash' }[c] || c);

  // ---------- style lanes ----------
  // How people who dress well actually build a look (fit-inspo lookbooks, stylists' breakdowns): every piece belongs to
  // a style, and an outfit stays inside one style or two neighbouring ones. A puffer on a prep look, joggers under a
  // blazer, or running shoes with pleated trousers read as clashing even when the colors and formality pass.
  // minimal: plain staples (a white tee, straight jeans, clean leather sneakers) that go with every style.
  const LANES = ['minimal', 'classic', 'preppy', 'workwear', 'street', 'sport', 'outdoor', 'soft'];
  const LANE_OK = {
    classic: ['preppy', 'workwear', 'soft'],
    // a bomber over a cable knit and chinos, or a quilted vest on a prep look, is everyday menswear: prep sits beside street and outdoor
    preppy: ['classic', 'workwear', 'soft', 'street', 'outdoor'],
    workwear: ['classic', 'preppy', 'street', 'outdoor', 'soft'],
    street: ['preppy', 'workwear', 'sport', 'outdoor'],
    sport: ['street', 'outdoor'],
    outdoor: ['preppy', 'workwear', 'street', 'sport'],
    soft: ['classic', 'preppy', 'workwear'],
  };
  // named aesthetics (docs/aesthetics-men.md, docs/aesthetics-women.md): which styles each allows. Plain staples
  // (minimal) fit all of them. When the user asks for one, every piece must sit in it: no hoodie in an old-money look.
  const AESTHETIC_LANES = {
    streetwear: ['street', 'sport', 'outdoor', 'workwear'], 'old-money': ['classic', 'preppy'], minimalist: ['classic', 'preppy'], workwear: ['workwear', 'outdoor', 'classic'],
    preppy: ['preppy', 'classic'], gorpcore: ['outdoor', 'sport', 'street'], techwear: ['street', 'outdoor', 'sport'], 'city-boy': ['workwear', 'street', 'preppy'],
    scandinavian: ['classic', 'workwear'], 'smart-casual': ['classic', 'preppy', 'workwear'], 'business-casual': ['classic', 'preppy'], athleisure: ['sport', 'street'],
    skater: ['street', 'sport', 'workwear'], 'vintage-90s': ['street', 'workwear', 'sport'], 'dark-academia': ['classic', 'preppy', 'soft'], 'mediterranean-summer': ['classic', 'preppy', 'soft'],
    'old-money-women': ['classic', 'preppy', 'soft'], 'clean-girl': ['classic', 'sport', 'soft'], 'french-girl': ['classic', 'soft', 'preppy'], coquette: ['soft'],
    y2k: ['street', 'soft', 'sport'], boho: ['soft', 'workwear'], coastal: ['soft', 'preppy', 'classic'], 'streetwear-women': ['street', 'sport', 'outdoor'],
    'minimalist-capsule': ['classic', 'preppy'], 'business-casual-women': ['classic', 'preppy', 'soft'], 'office-siren': ['classic', 'soft'], cottagecore: ['soft', 'workwear'],
    grunge: ['street', 'workwear'], 'sporty-chic': ['sport', 'street', 'classic'], 'mob-wife': ['classic', 'soft'], 'scandi-women': ['classic', 'soft', 'workwear'],
  };
  const LANE_SAY = { classic: 'tailored', preppy: 'preppy', workwear: 'workwear', street: 'streetwear', sport: 'athletic', outdoor: 'outdoor', soft: 'soft and dressy', minimal: 'plain' };
  // what each garment word usually says about its style; a piece can sit in two (loafers: classic and preppy)
  const LANE_WORDS = [
    ['classic', /\b(blazer|sport ?coat|suit|trousers|slacks|dress (shirt|pants|shoes?)|derbys?|derbies|brogues?|monk ?straps?|oxfords? shoes?|overcoat|topcoat|wool coat|trench|merino|cashmere|turtleneck|chelsea|loafers?|pleated|smart|midi dress|black dress|pencil|heels|pumps|knit blazer)\b/],
    ['preppy', /\b(polo|pique|cable|oxford shirt|button ?(down|up)|chinos?|loafers?|breton|harrington|cardigan|quarter ?zip|half ?zip|v ?neck|boat shoes?|penny|crewneck sweater|knit polo)\b/],
    ['workwear', /\b(overshirt|shirt jacket|shacket|chore|flannel|barn|work ?(shirt|jacket|pants)|cord|cords|corduroys?|cargo pants|carpenter|trucker|denim (jacket|shirt)|chambray|waffle|henley|plaid|moc|boots?|chelsea|olive (wool )?coat|field jacket|canvas)\b/],
    ['street', /\b(hoodie|hoody|logo|graphic|oversized|baggy|cargo joggers?|bomber|ma ?1|puffer jacket|sweatshirt|cortez|air ?force|af1|jordans?|dunks?|coach jacket|faux leather|leather jacket|varsity|track jacket|skate|beanie)\b/],
    ['sport', /\b(sweat ?(shorts|pants)|sweatpants|joggers?|track ?(pants|suit)|running|athletic|gym|tank|leggings|bike shorts|training|trainers?|zip hoodie|performance|tech fleece)\b/],
    ['outdoor', /\b(puffer|down (jacket|vest)|fleece|packable|rain jacket|raincoat|anorak|shell|parka|hiking|gilet|puffer vest|windbreaker|hooded jacket|faux fur|sherpa|trail)\b/],
    ['soft', /\b(fluffy|mohair|angora|blouse|ruffles?|lace|satin|silk|slip dress|skirt|midi|maxi|floral|knit dress|wrap dress|camisole|cami|ballet flats?|mary ?janes?)\b/],
  ];
  /** A piece's styles: what its photo read says, else what its name says, else minimal (a plain staple). */
  function lanesOf(item) {
    const said = Array.isArray(item.read?.style) ? item.read.style.filter((s) => LANES.includes(s)) : [];
    if (said.length) return said;
    const t = textOf(item);
    const hit = LANE_WORDS.filter(([, re]) => re.test(t)).map(([l]) => l);
    return hit.length ? [...new Set(hit)] : ['minimal'];
  }
  const laneFits = (a, b) => a === 'minimal' || b === 'minimal' || a === b || LANE_OK[a]?.includes(b);
  /** Two pieces go together when some style of one sits beside some style of the other. */
  const piecesFit = (x, y) => lanesOf(x).some((a) => lanesOf(y).some((b) => laneFits(a, b)));
  const sayLanes = (i) => lanesOf(i).map((l) => LANE_SAY[l]).join(' and ');

  // ---------- length ----------
  // A piece's usual length in cm (shoulder to hem, waist to hem; a shoe's height), from what the garment is. The rail
  // hangs pieces at these lengths so a coat, a sweater, and trousers keep their real proportions to each other.
  const LENGTHS = [
    [/\b(maxi)\b/, 135], [/\b(overcoat|topcoat|long coat|trench|parka|duster|maxi coat)\b/, 95], [/\b(midi dress|slip dress|shirt dress|wrap dress)\b/, 115], [/\bmini dress\b/, 85], [/\bdress\b/, 105],
    [/\b(coat|pea ?coat|duffle)\b/, 84], [/\b(blazer|sport ?coat|suit jacket)\b/, 74], [/\b(puffer vest|vest|gilet)\b/, 62],
    [/\b(jacket|bomber|harrington|trucker|parka|anorak|windbreaker|fleece|shacket|overshirt|shirt jacket)\b/, 68],
    [/\b(hoodie|hoody|sweatshirt)\b/, 70], [/\b(sweater|jumper|pullover|cardigan|knit|crewneck|half ?zip|quarter ?zip)\b/, 66],
    [/\b(tank|cami|camisole|crop)\b/, 58], [/\b(tee|t ?shirt|polo|henley|long ?sleeve|turtleneck)\b/, 70], [/\b(shirt|oxford|button (down|up)|blouse|flannel)\b/, 76], [/\btop\b/, 66],
    [/\b(shorts|skort)\b/, 48], [/\bmidi skirt\b/, 78], [/\bmini skirt\b/, 42], [/\bskirt\b/, 62], [/\b(culottes?)\b/, 82],
    [/\b(jeans|chinos?|trousers|pants|slacks|joggers|sweatpants|cords?|corduroys?|leggings|cargos?)\b/, 102],
    [/\b(boots?|chelsea|chukka)\b/, 17], [/\b(sneakers?|trainers?|cortez|air ?force|af1|dunks?)\b/, 11], [/\b(loafers?|derby|derbies|oxfords?|brogues?|heels|pumps|flats|mules|sandals?|slides)\b/, 9],
  ];
  const CAT_LENGTH = { outerwear: 70, top: 70, bottom: 102, skirt: 62, dress: 105, shoes: 11, accessory: 20 };
  /** Usual length in cm: the name's garment word, else the category's. */
  const lengthOf = (item) => { const t = textOf(item); const hit = LENGTHS.find(([re]) => re.test(t)); return hit ? hit[1] : CAT_LENGTH[item.category] || 70; };

  // ---------- cut ----------
  /** How a piece is cut: skinny, slim, regular, relaxed, or baggy. The tag you set wins, then the photo read, then the
   * name (oversized and wide count as baggy). */
  const CUTS = ['skinny', 'slim', 'regular', 'relaxed', 'baggy'];
  function cutDetail(item) {
    if (CUTS.includes(item.cut)) return item.cut;
    const said = item.read?.silhouette;
    if (said === 'oversized' || said === 'wide' || said === 'baggy') return 'baggy';
    if (CUTS.includes(said)) return said;
    const t = textOf(item);
    if (/\b(skinny|body ?con)\b/.test(t)) return 'skinny';
    if (/\b(oversized|baggy|wide|wide leg|boxy|balloon|barrel|culottes?|palazzo|puffer|parka)\b/.test(t)) return 'baggy';
    if (/\b(relaxed|easy|loose)\b/.test(t)) return 'relaxed';
    if (/\b(slim|fitted|tapered|cropped fit)\b/.test(t)) return 'slim';
    return 'regular';
  }
  /** loose (relaxed or baggy), slim (skinny or slim), or regular. */
  function cutOf(item) { const d = cutDetail(item); return d === 'baggy' || d === 'relaxed' ? 'loose' : d === 'skinny' || d === 'slim' ? 'slim' : 'regular'; }

  // ---------- color count ----------
  // The three-color rule from fit breakdowns: an outfit reads as planned when it shows three colors at most. Shades of
  // one family count once (beige chinos and brown boots are one earth family), denim counts as no color, and white
  // sneakers count as no color. A patterned piece shows all its colors.
  const EARTH = new Set(['brown', 'chocolate', 'espresso', 'mocha', 'cognac', 'tan', 'camel', 'beige', 'stone', 'sand', 'taupe', 'oatmeal', 'khaki']);
  const GREYS = new Set(['grey', 'heather', 'silver', 'charcoal']);
  function groupOf(c) {
    if (WHITES_C.has(c)) return 'white';
    if (c === 'black') return 'black';
    if (GREYS.has(c)) return 'grey';
    if (c === 'navy' || c === 'indigo') return 'navy';
    if (c === 'denim' || c === 'lightwash') return 'denim';
    if (EARTH.has(c)) return 'earth';
    if (c === 'olive') return 'olive';
    const { h } = hsl(COLOR[c]);
    return `hue${Math.round(h / 40) % 9}`;
  }
  const WHITES_C = new Set(['white', 'offwhite', 'ivory', 'cream', 'ecru', 'bone']);
  const GROUP_SAY = { white: 'white', black: 'black', grey: 'grey', navy: 'navy', earth: 'brown/beige', olive: 'olive' };
  /** A color's family for taste counts: { key, name }; denim counts as no color. */
  const familyOf = (c) => { if (!COLOR[c]) return null; const g = groupOf(c); return g === 'denim' ? null : { key: g, name: GROUP_SAY[g] || say(c) }; };
  /** The color families an outfit shows, each with the pieces that show it. */
  const LEATHER_TONE = /^(brown|tan|cognac|chocolate|espresso|mocha|burgundy|oxblood)$/;
  function colorGroups(pieces) {
    const groups = new Map();
    // a white inner shirt or tee under a sweater or jacket only peeks out at the collar: it reads as no color
    const covered = (i) => TOPWEAR.has(i.category) && layerOf(i).layer === 'base' && pieces.some((x) => x !== i && ['mid', 'outer'].includes(layerOf(x).layer));
    for (const i of pieces.filter((x) => WORN.has(x.category))) {
      for (const c of colorsOf(i)) {
        const g = groupOf(c);
        if (g === 'denim' || (i.category === 'shoes' && (g === 'white' || c !== colorsOf(i)[0] || LEATHER_TONE.test(c))) || (g === 'white' && covered(i))) continue;
        if (!groups.has(g)) groups.set(g, { name: GROUP_SAY[g] || say(c), pieces: [] });
        if (!groups.get(g).pieces.includes(i)) groups.get(g).pieces.push(i);
      }
    }
    return groups;
  }

  // ---------- the check ----------
  const SHORTS =/\b(shorts|skort)\b/, OPEN_SHOES = /\b(sandals?|slides|flip ?flops|espadrilles?|mules)\b/, SUEDE = /\bsuede\b/;
  // from the style guide (docs/style-guide.md): what each garment word says about how a piece is worn
  const LONG_OUTER = /\b(coat|overcoat|topcoat|parka|trench|duffle|duffel)\b/; // covers what's under it, an overshirt included
  const SHORT_OUTER = /\b(bomber|trucker|denim jacket|jean jacket|harrington|cropped|moto|biker|coach jacket|varsity)\b/;
  const RAIN_OUTER = /\b(rain|trench|shell|anorak|parka|waxed|mac|windbreaker|packable)\b/; // not puffer: warm, not dry
  const POLISHED_SHOES = /\b(loafers?|oxfords?|derbys?|derbies|brogues?|monk ?straps?|dress shoes?|heels|pumps|ballet flats?|flats|mules)\b/;
  const COLLARED = (t) => /\b(oxford|dress shirt|button ?(down|up)|blouse|shirt)\b/.test(t) && !/\b(overshirt|shirt jacket|t ?shirt|tee|sweatshirt)\b/.test(t);
  const SOAKS = /\b(wool|overcoat|topcoat|pea ?coat|fleece|denim|trucker|knit|cardigan|sweatshirt|hoodie)\b/;
  const DRESS_SHOES = /\b(oxfords?|derbys?|derbies|brogues?|monk ?straps?|dress shoes?)\b/;
  const SNEAKERS = /\b(sneakers?|trainers?|running|training|court shoes?)\b/;
  const ATHLETIC = /\b(joggers?|leggings|track|sweatpants|running|training|athletic|gym|sports?|bike shorts)\b/;
  const WHITES = new Set(['white', 'offwhite', 'ivory', 'cream', 'ecru', 'bone']);
  const BROWNS = new Set(['brown', 'tan', 'cognac', 'chocolate', 'espresso', 'mocha', 'camel']);
  const mainColor = (i) => colorsOf(i)[0] || '';
  const order2 = { shoes: 0, accessory: 1, outerwear: 2 }; // the cheapest piece to swap for color: shoes, then the jacket
  const coldOuter = (w) => !!w && Number.isFinite(w.feelsLo) && w.feelsLo <= 50;
  const nameId = (i) => `${i.name} (${i.id})`;
  const list = (xs) => xs.slice(0, 3).map(nameId).join(', ');
  /**
   * Checks one outfit against what a stylist would: layers, the weather, formality, colors, and patterns.
   * pieces: the outfit's items. wx: { lo, hi, feelsLo, rain } or null. formality: the occasion's, if known.
   * pool: every piece that may be worn, to tell a fixable problem (sent back to the agent, naming pieces that fix it)
   * from a limit of the closet (a note for the user; nothing is ever bought). tag starts each message.
   * Returns { problems, notes, palette, warmth, need }.
   */
  // kind: the occasion's kind when it has rules of its own (wedding, funeral, gym, interview, black_tie), as the stylist
  // named it; code never reads it off the occasion's words
  // aesthetic: a named style the user asked for (an AESTHETIC_LANES key), as the stylist named it
  // wanted: ids of pieces the user asked to wear (their own words name them). The weather never vetoes those: a weather
  // problem about one, or one the outfit can't fix while keeping it, rides along as a note instead (a bomber in Miami
  // because they want it). requireWanted: every outfit must wear them (the stylist's drafts; a plan's days don't).
  function checkLook(pieces, { wx = null, formality = null, pool = [], tag = 'This outfit', kind = null, aesthetic = null, wanted = [], requireWanted = false } = {}) {
    // a workout (a run, a ride, yoga, the gym): moving warms you, so dress about 10°F warmer than the forecast (the
    // style playbook's running videos)
    // (the Boston jog run put a down parka and jeans on a runner)
    const active = kind === 'gym' || kind === 'workout';
    if (active && wx && Number.isFinite(wx.feelsLo)) wx = { ...wx, feelsLo: wx.feelsLo + 10, lo: (wx.lo ?? wx.feelsLo) + 10, hi: (wx.hi ?? wx.feelsLo) + 10, moving: true };
    const problems = [], notes = [], has = (i) => pieces.includes(i), spare = pool.filter((i) => !has(i));
    const L = (i) => layerOf(i), tops = pieces.filter((i) => TOPWEAR.has(i.category));
    const outers = tops.filter((i) => L(i).layer === 'outer'), knits = tops.filter(isKnit);
    // the fixes it names come best first: a piece in the outfit's style, near the occasion, then a neutral one (code repairs
    // with the first that passes, and the model reads the list in order): never a yellow polo under an all-dark look
    const rank = (x) => (pieces.filter((j) => WORN.has(j.category) && j.category !== x.category).every((j) => piecesFit(x, j)) ? 4 : 0) + (fitsOccasion(x) ? 2 : 0) + (colorsOf(x).length && colorsOf(x).every((c) => NEUTRAL.has(c)) ? 1 : 0);
    const fix = (msg, alts, note) => { if (alts.length) problems.push(`${msg} (${list([...alts].sort((a, b) => rank(b) - rank(a)))}).`); else if (note) notes.push(note); };
    // a swap stays near the occasion: for a wedding in the rain, a trench, never a puffer
    const fitsOccasion = (i) => !Number.isFinite(formality) || Math.abs(formalityOf(i) - formality) <= 1;

    // layers: something under the jacket, one jacket, one knit
    if (tops.length && tops.every(needsUnder))
      fix(`${tag} has nothing under ${tops.map((i) => i.name).join(' and ')}: add a top`, spare.filter((i) => TOPWEAR.has(i.category) && i.category !== 'dress' && !needsUnder(i)));
    if (outers.length > 1) problems.push(`${tag} has two outer layers (${outers.map((i) => i.name).join(', ')}): keep one.`);
    // a shirt jacket or overshirt is a jacket too: never one under another jacket
    // (under a long coat it's a layer like a sweater: the coat covers it)
    const shirtJackets = tops.filter((i) => L(i).kind === 'overshirt');
    // a thin rain shell goes over a flannel the way a coat does: it's cut roomy for layers (the eval's judge passed it)
    const SHELL = /\b(rain|shell|anorak|packable|windbreaker)\b/;
    if (outers.length === 1 && shirtJackets.length && !LONG_OUTER.test(textOf(outers[0])) && !SHELL.test(textOf(outers[0]))) problems.push(`${tag} wears two jackets (${outers[0].name} over ${shirtJackets.map((i) => i.name).join(', ')}): keep one.`);
    // a blazer hangs out below a short jacket
    const tailored = tops.filter((i) => L(i).kind === 'tailored'), shortOver = outers.filter((i) => SHORT_OUTER.test(textOf(i)));
    if (tailored.length && shortOver.length)
      fix(`${tag} puts ${shortOver[0].name} over ${tailored[0].name}: the blazer hangs out below it. Wear a longer coat, or drop the blazer`, spare.filter((i) => L(i).layer === 'outer' && LONG_OUTER.test(textOf(i))),
        `${shortOver[0].name} is shorter than ${tailored[0].name}; a longer coat would cover it.`);
    // a vest goes over a fleece or a knit, or under a long coat; with another short jacket it's two outer layers
    const vests = tops.filter((i) => L(i).kind === 'vest' && !/\b(sweater vest|knit vest|waistcoat)\b/.test(textOf(i)));
    const shortJackets = outers.filter((o) => !LONG_OUTER.test(textOf(o)) && !/\b(fleece)\b/.test(textOf(o)));
    if (vests.length && shortJackets.length) problems.push(`${tag} wears ${vests[0].name} with ${shortJackets[0].name}: that's two jackets. Keep one, or wear the vest over a sweater or fleece.`);
    // a waffle or rib tee is a knit base layer, not a sweater: under a cardigan it's the shirt (the eval's errands run)
    const sweaters = knits.filter((i) => L(i).layer !== 'base');
    if (sweaters.length > 1) problems.push(`${tag} layers two knits (${sweaters.map((i) => i.name).join(', ')}): two sweater textures stacked read as one bulky layer, so keep one.`);
    // menswear or womenswear, not both in one look: a suit with heeled boots, a blouse with a necktie (the 10-city run).
    // The side with fewer pieces is the one to swap, for a unisex piece or one from the other side.
    const sideOf = (i) => audienceOf(i);
    const mens = pieces.filter((i) => sideOf(i) === 'men'), womens = pieces.filter((i) => sideOf(i) === 'women');
    if (mens.length && womens.length) {
      const [odd, keep] = mens.length <= womens.length ? [mens, 'women'] : [womens, 'men'];
      fix(`${tag} mixes menswear and womenswear (${mens.map((i) => i.name).join(', ')} with ${womens.map((i) => i.name).join(', ')}): keep to one. Swap ${odd[0].name}`,
        spare.filter((x) => x.category === odd[0].category && (sideOf(x) === keep || !sideOf(x)) && (!TOPWEAR.has(x.category) || L(x).layer === L(odd[0]).layer) && fitsOccasion(x)),
        `${odd[0].name} is cut for the other side of the closet from the rest.`);
      if (!problems.some((p) => p.includes('mixes menswear'))) problems.push(`${tag} mixes menswear and womenswear (${mens[0].name} with ${womens[0].name}): keep to one.`);
    }
    // a suit is one cloth: its jacket goes with its own trousers, never another suit's (navy jacket, grey suit trousers)
    const suitJ = pieces.find((i) => /\bsuit jacket\b/.test(textOf(i))), suitT = pieces.find((i) => /\bsuit (trousers|pants)\b/.test(textOf(i)));
    if (suitJ && suitT && mainColor(suitJ) !== mainColor(suitT))
      fix(`${tag} splits two suits (${suitJ.name} with ${suitT.name}): wear the jacket with its own trousers`, spare.filter((x) => /\bsuit (trousers|pants)\b/.test(textOf(x)) && mainColor(x) === mainColor(suitJ)),
        `${suitJ.name} and ${suitT.name} come from different suits.`);
    // under a sweatshirt or hoodie: nothing, a short-sleeve tee, or (dressier) a button-up; a long-sleeve tee or thermal
    // bunches at the cuffs and reads as a mistake (the user's note on the school-day run)
    const LONG_BASE = /\b(long[- ]?sleeves?|thermal|waffle|henley|turtleneck|mock ?neck)\b/;
    const sweat = tops.find((i) => /\b(sweatshirt|hoodie)\b/.test(textOf(i)) && L(i).layer !== 'outer');
    const longUnder = sweat && tops.find((i) => i !== sweat && L(i).layer === 'base' && LONG_BASE.test(textOf(i)) && !COLLARED(textOf(i)));
    if (longUnder) fix(`${tag} wears ${longUnder.name} under ${sweat.name}: under a sweatshirt or hoodie wear nothing, a short-sleeve tee, or a button-up shirt. Swap it or take it off`,
      spare.filter((i) => TOPWEAR.has(i.category) && L(i).layer === 'base' && !LONG_BASE.test(textOf(i)) && (/\b(tee|t-shirt)\b/.test(textOf(i)) || COLLARED(textOf(i)))),
      `Take off ${longUnder.name}: a sweatshirt or hoodie looks right on its own.`);
    // a hoodie or sweatshirt under a jacket or puffer is fine on a cold day, but not when it's warm (feels 55°F or up: the
    // hoodie alone covers it), and never under a rain jacket or shell (the user's rules)
    const HOODED = /\b(hoodie|sweatshirt)\b/;
    const jacket = outers[0], hoodUnder = jacket && tops.find((i) => i !== jacket && HOODED.test(textOf(i)) && L(i).layer !== 'outer');
    const rainJacket = jacket && /\b(rain|shell|anorak|packable)\b/.test(textOf(jacket));
    const realFeels = wx && Number.isFinite(wx.feelsLo) ? wx.feelsLo - (wx.moving ? 10 : 0) : null; // the gym trip is in the real weather
    // a sweater in the hoodie's place first (code can make that swap itself), then a tee under the jacket
    const inPlace = hoodUnder ? [...spare.filter((i) => TOPWEAR.has(i.category) && L(i).layer === L(hoodUnder).layer && isKnit(i) && !HOODED.test(textOf(i)) && L(i).kind !== 'tailored'),
      ...spare.filter((i) => TOPWEAR.has(i.category) && L(i).layer === 'base' && /\b(tee|t-shirt)\b/.test(textOf(i)) && !/\blong[- ]?sleeve/.test(textOf(i)))] : [];
    const what = hoodUnder && (/sweatshirt/.test(textOf(hoodUnder)) ? 'sweatshirt' : 'hoodie');
    if (hoodUnder && rainJacket)
      fix(`${tag} wears ${hoodUnder.name} under ${jacket.name}: no ${what} under a rain jacket. Wear the rain jacket over a tee or a sweater`, inPlace,
        `No ${what} under ${jacket.name}: wear it over a tee or sweater.`);
    else if (hoodUnder && realFeels != null && realFeels >= 55)
      fix(`${tag} wears ${hoodUnder.name} under ${jacket.name} when it feels like ${realFeels}°F: too warm for both. Wear the ${what} on its own, or the jacket over a tee`, inPlace,
        `Too warm for both: take off ${hoodUnder.name} or ${jacket.name}.`);
    // a turtleneck is its own neckline: a shirt or blouse with it ends up worn over the knit (the judge's hard fail)
    const tneck = tops.find((i) => /\b(turtleneck|mock ?neck)\b/.test(textOf(i)) && L(i).layer !== 'outer');
    const shirtToo = tneck && tops.find((i) => i !== tneck && L(i).layer !== 'outer' && L(i).kind !== 'tailored' && COLLARED(textOf(i)));
    if (shirtToo) problems.push(`${tag} wears ${shirtToo.name} with ${tneck.name}: two necklines, and the shirt ends up over the knit. Keep one.`);
    // running shoes go with athletic clothes; with jeans or chinos they read as gym shoes (the judge's hard fail)
    const runner = !active && pieces.find((i) => i.category === 'shoes' && /\b(running|training|trainers?|runners?)\b/.test(textOf(i)));
    if (runner && pieces.some((i) => i.category === 'bottom' && (isDenim(i) || /\b(jeans|chinos|trousers|slacks|cords?|corduroy)\b/.test(textOf(i)))))
      fix(`${tag} wears ${runner.name} with ${pieces.find((i) => i.category === 'bottom').name}: running shoes are for athletic outfits. Wear casual sneakers or boots`,
        spare.filter((i) => i.category === 'shoes' && !/\b(running|training|trainers?|runners?)\b/.test(textOf(i)) && fitsOccasion(i)));
    // formality 4 and up wants a jacket (a blazer, sport coat, or suit jacket) or a dress: a shirt and trousers alone is a step under
    if (Number.isFinite(formality) && formality >= 4 && !active && !pieces.some((i) => i.category === 'dress' || L(i).kind === 'tailored'))
      fix(`${tag} is formality ${formality} with no jacket: add a blazer, sport coat, or suit jacket`, spare.filter((i) => L(i).kind === 'tailored' && fitsOccasion(i)),
        'Formality 4 usually wants a jacket; your closet has none that fits.');
    // a wedding guest skips short sleeves, polos, tees, and shorts
    if (kind === 'wedding') { const casualTop = tops.find((i) => /\b(polo|tee|t-shirt|short[- ]?sleeve|tank)\b/.test(textOf(i)) && L(i).layer !== 'outer');
      if (casualTop) fix(`${tag} is a wedding: ${casualTop.name} is too casual. Wear a collared shirt`, spare.filter((i) => i.category === 'top' && COLLARED(textOf(i)) && !/\bpolo\b/.test(textOf(i)))); }
    // two collars: a polo with a collared shirt stacks one collar on another (the eval's wedding look)
    const collars = tops.filter((i) => L(i).layer !== 'outer' && (COLLARED(textOf(i)) || /\bpolo\b/.test(textOf(i))) && L(i).kind !== 'overshirt');
    if (collars.length > 1 && collars.some((i) => /\bpolo\b/.test(textOf(i)))) {
      const polo = collars.find((i) => /\bpolo\b/.test(textOf(i)));
      fix(`${tag} wears ${collars.map((i) => i.name).join(' and ')}: two collars stack. Take off ${polo.name}, or swap it for a sweater`, spare.filter((i) => i.category === polo.category && isKnit(i) && !/\bpolo\b/.test(textOf(i)) && !needsUnder(i) && L(i).layer === 'mid'),
        `Two collars: take off ${polo.name}.`);
      if (!problems.some((x) => x.includes('two collars'))) problems.push(`${tag} wears ${collars.map((i) => i.name).join(' and ')}: two collars stack. Take off ${polo.name}.`);
    }
    // a sweatshirt or hoodie is sweater-weight even when it isn't a knit: one pullover layer, never one over another
    const pulls = tops.filter((i) => L(i).layer === 'mid' && (L(i).kind === 'knit' || L(i).kind === 'mid'));
    if (pulls.length > 1 && knits.length <= 1) problems.push(`${tag} stacks two sweater-weight layers (${pulls.map((i) => i.name).join(', ')}): keep one, and put a jacket over it if it needs more warmth.`);
    // denim on denim: never two on top, never three in all
    const denimTops = tops.filter(isDenim), denimAll = pieces.filter((i) => WORN.has(i.category) && i.category !== 'shoes' && isDenim(i));
    if (denimTops.length > 1) fix(`${tag} wears denim over denim on top (${denimTops.map((i) => i.name).join(', ')}): keep one`, spare.filter((i) => denimTops.some((d) => d.category === i.category) && !isDenim(i)));
    else if (denimAll.length > 2) problems.push(`${tag} has ${denimAll.length} denim pieces (${denimAll.map((i) => i.name).join(', ')}): two at most.`);
    // a blazer under a coat is the cold-day office outfit, so tailoring doesn't count against the cap once there's a coat
    const cap = maxLayers(wx), layers = tops.filter((i) => i.category !== 'dress'), counted = layers.filter((i) => !(outers.length && L(i).kind === 'tailored'));
    if (counted.length > cap) problems.push(`${tag} piles ${layers.length} layers on top (${layers.map((i) => i.name).join(', ')}): ${cap} is plenty${wx && Number.isFinite(wx.feelsLo) ? ` when it feels like ${wx.feelsLo}°F` : ''}, so take one off.`);

    // the weather
    const warmth = tops.reduce((s, i) => s + warmthOf(i), 0);
    let need = null;
    const wxFrom = problems.length;
    if (wx && Number.isFinite(wx.feelsLo)) {
      need = warmthNeed(wx.feelsLo);
      if (warmth < need) {
        // what would add warmth: any mid layer, or an outer layer or knit warmer than the one it has (a swap). With the
        // layers already at the limit, only a swap helps: a warmer jacket, or a sweater in place of the shirt.
        const full = counted.length >= cap;
        const most = (kind, layer) => Math.max(0, ...tops.filter((i) => (layer ? L(i).layer === layer : L(i).kind === kind)).map(warmthOf));
        const adds = spare.filter((i) => TOPWEAR.has(i.category) && i.category !== 'dress' && L(i).kind !== 'base'
          && (L(i).layer === 'outer' ? warmthOf(i) > most(null, 'outer') : L(i).kind === 'knit' ? warmthOf(i) > most('knit') : true)
          && (!full || L(i).layer === 'outer' || L(i).kind === 'knit')
          // a workout only takes light layers: the heavy-coat rule below would send a puffer straight back (Chicago gym run)
          && !(active && L(i).layer === 'outer' && (warmthOf(i) >= 4 || /\b(puffer|down|wool|overcoat|fur|sherpa)\b/.test(textOf(i)))))
          .sort((a, b) => warmthOf(b) - warmthOf(a));
        const anyWarm = pool.some((i) => i.category === 'outerwear' || warmthOf(i) >= 4);
        fix(`${tag} feels like ${wx.feelsLo}°F at its coldest: ${full ? 'swap a layer for a warmer one' : 'add outerwear or a warmer layer'}; its top layers add up to warmth ${warmth} of the ${need} it needs`, adds,
          active ? `It's cold for ${kind === 'gym' ? 'the trip to the gym' : 'a workout'}: wear long sleeves, gloves, and a hat; you'll warm up once moving.` : anyWarm ? `It feels like ${wx.feelsLo}°F: this is as warm as your closet goes, so add a scarf or wear layers under it.` : `It feels like ${wx.feelsLo}°F and nothing warm in your closet fits, so layer what you have.`);
      } else if (needsOuter(wx) && !outers.length) {
        fix(wx.feelsLo <= 44 ? `${tag} feels like ${wx.feelsLo}°F at its coldest: add an outer layer` : `${tag} has a ${wx.rain}% chance of rain: add an outer layer`,
          spare.filter((i) => L(i).layer === 'outer'));
      }
      // one heavy piece on a mild day is as wrong as too many layers
      const tooHeavy = tops.filter((i) => (warmthOf(i) >= 5 && wx.feelsLo >= 55) || (L(i).layer === 'outer' && warmthOf(i) >= 4 && wx.feelsLo >= 62));
      if (tooHeavy.length && !(wx.hi >= 78)) {
        const lightest = Math.min(...tooHeavy.map(warmthOf));
        fix(`${tag} feels like ${wx.feelsLo}°F at its coldest: ${tooHeavy.map((i) => i.name).join(', ')} is far warmer than that needs. Swap it for a lighter layer`,
          spare.filter((i) => tooHeavy.some((h) => L(h).layer === L(i).layer) && warmthOf(i) < lightest && fitsOccasion(i)), `${tooHeavy[0].name} is warm for ${wx.feelsLo}°F, and nothing lighter goes in its place.`);
      }
      if (layers.length >= 2 && warmth > need + 4) problems.push(`${tag} is more than the weather needs: its top layers add up to warmth ${warmth} where ${need} is enough (feels like ${wx.feelsLo}°F). Take a layer off, or swap one for something lighter.`);
      if (tooColdForLegs(wx)) {
        const legs = pieces.filter((i) => SHORTS.test(textOf(i)));
        if (legs.length) fix(`${tag} is too cold for ${legs.map((i) => i.name).join(', ')} (feels like ${wx.feelsLo}°F, high ${wx.hi}°F): wear long pants`,
          spare.filter((i) => i.category === 'bottom' && !SHORTS.test(textOf(i))), `It's cool for ${legs.map((i) => i.name).join(', ')}, but nothing longer fits.`);
      }
      const open = pieces.filter((i) => i.category === 'shoes' && OPEN_SHOES.test(textOf(i)));
      if (open.length && (tooColdForLegs(wx) || wx.rain >= 60))
        fix(`${tag} is too ${wx.rain >= 60 ? 'wet' : 'cold'} for ${open.map((i) => i.name).join(', ')}: wear closed shoes`, spare.filter((i) => i.category === 'shoes' && !OPEN_SHOES.test(textOf(i))));
      const heavy = tops.filter((i) => warmthOf(i) >= 5 || (wx.feelsLo >= 60 && wx.hi >= 78 && warmthOf(i) >= 4));
      if (heavy.length && wx.hi >= 78 && (wx.hi >= 82 || wx.feelsLo >= 60)) problems.push(`${tag} reaches ${wx.hi}°F: ${heavy.map((i) => i.name).join(', ')} will be too warm.`);
      // in real cold (feels 40°F or under) a wool coat is the right call even in rain: an umbrella covers it, and the rain
      // shell it would be swapped for fails the warmth check (the Chicago funeral run got no outfit at all)
      const WOOL_COAT = /\b(wool|overcoat|topcoat|pea ?coat)\b/;
      const coldRain = wx.rain >= 60 && Number.isFinite(wx.feelsLo) && wx.feelsLo <= 40 && outers.some((i) => WOOL_COAT.test(textOf(i)) && !RAIN_OUTER.test(textOf(i)));
      if (coldRain) notes.push(`Rain is likely and it's cold: wear ${outers.find((i) => WOOL_COAT.test(textOf(i))).name} and take an umbrella.`);
      else if (wx.rain >= 60 && outers.length && outers.every((i) => !RAIN_OUTER.test(textOf(i)) && (SOAKS.test(textOf(i)) || /\b(puffer|down)\b/.test(textOf(i)))))
        fix(`${tag} has a ${wx.rain}% chance of rain: ${outers[0].name} will soak through. Wear something made for rain`, spare.filter((i) => L(i).layer === 'outer' && RAIN_OUTER.test(textOf(i)) && fitsOccasion(i)),
          `Rain is likely, and ${outers[0].name} isn't made for it: take an umbrella.`);
      // rain gear when rain is unlikely: a rain jacket or shell is for wet days; otherwise a regular jacket, coat, or hoodie
      // (the rain parka kept showing up at 18-27% rain). A windbreaker on a workout is for the wind, so it stays.
      const RAIN_GEAR = /\b(rain|anorak|packable|shell)\b/;
      const dryShell = wx.rain < 40 && outers.find((i) => RAIN_GEAR.test(textOf(i)) && !/\b(trench|mac)\b/.test(textOf(i)) && !(active && /\bwindbreaker\b/.test(textOf(i))));
      if (dryShell) fix(`${tag} has only a ${wx.rain}% chance of rain: ${dryShell.name} is rain gear. Wear a regular jacket or coat`,
        spare.filter((i) => L(i).layer === 'outer' && !RAIN_GEAR.test(textOf(i)) && fitsOccasion(i)), // warmth is the warmth rule's job
        `${dryShell.name} is rain gear for a dry day: a regular jacket fits better if you have one.`);
      const outermost = tops.find((i) => L(i).layer === 'outer') || tops.find((i) => L(i).layer === 'mid');
      if (wx.wind >= 15 && wx.feelsLo <= 50 && !outers.length && outermost && (isKnit(outermost) || /\b(fleece|sweatshirt|hoodie)\b/.test(textOf(outermost))))
        fix(`${tag} is windy (${wx.wind} mph): ${outermost.name} lets the wind through. Add a jacket`, spare.filter((i) => L(i).layer === 'outer'));
      if (tooColdForLegs(wx)) { const mini = pieces.filter((i) => ['dress', 'skirt', 'bottom'].includes(i.category) && /\b(mini|short|skort)\b/.test(textOf(i)) && !SHORTS.test(textOf(i))); if (mini.length) notes.push(`It's cold for ${mini[0].name}: wear tights, or a longer one if you have it.`); }
      const suede = pieces.filter((i) => SUEDE.test(textOf(i)));
      if (wx.rain >= 60 && suede.length) {
        if (suede.some((s) => spare.some((i) => i.category === s.category && !SUEDE.test(textOf(i))))) problems.push(`${tag} has a ${wx.rain}% chance of rain: swap the suede (${suede.map((i) => i.name).join(', ')}).`);
        else notes.push(`Rain is likely and your only option is suede (${suede.map((i) => i.name).join(', ')}).`);
      }
    }
    // the user's own pick stands: its weather problems become notes, never a refusal
    const want = pieces.filter((i) => wanted.includes(i.id));
    if (want.length && need != null) {
      const others = tops.filter((i) => !want.includes(i)), keptWarmth = want.filter((i) => TOPWEAR.has(i.category)).reduce((s, i) => s + warmthOf(i), 0) + (others.length ? Math.min(...others.map(warmthOf)) : 0);
      const theirs = (p) => want.some((i) => p.includes(i.name)) || (/more than the weather needs/.test(p) && keptWarmth > need + 4);
      const all = problems.splice(wxFrom), kept = all.filter((p) => !theirs(p)), waived = all.filter(theirs);
      problems.push(...kept);
      // a heads-up, not the fix the check would ask for ("take a layer off" contradicts keeping it)
      const hot = waived.some((p) => /too warm|more than the weather needs|heavy|far warmer/.test(p));
      if (waived.length) notes.push(`You asked for ${want.map((i) => i.name).join(' and ')}, so it stays. ${hot ? `It's warm (${wx.hi}°F, feels like ${wx.feelsLo}°F): wear it open, or carry it once you're too warm.` : `It feels like ${wx.feelsLo}°F at its coldest${wx.rain >= 60 ? ` with a ${wx.rain}% chance of rain` : ''}: ${waived[0].replace(`${tag} `, 'the outfit ').split(/(?<=[.:])\s/)[0].replace(/[.:]$/, '')}.`}`);
    }
    if (requireWanted) for (const id of wanted) { const i = pool.find((x) => x.id === id); if (i && !has(i)) problems.push(`${tag} leaves out ${i.name} (${i.id}), which the user asked to wear: put it in.`); }

    // formality: within one step of the occasion, or, with no occasion level, no piece three steps from another
    // on a cold day the coat is there for warmth, not the occasion, except on a casual one: a wool overcoat for coffee or
    // movie night is too much when a casual jacket would do (the user's note)
    const coldDay = wx && wx.feelsLo <= 50 && !(Number.isFinite(formality) && formality <= 2);
    const underneath = (i) => TOPWEAR.has(i.category) && i.category !== 'dress' && L(i).layer === 'base' && tops.some((x) => x !== i && ['mid', 'outer'].includes(L(x).layer));
    const rated = pieces.filter((i) => !['accessory', 'fragrance'].includes(i.category) && Number.isFinite(formalityOf(i)) && !(coldDay && i.category === 'outerwear')
      // only a dressed-down piece hides under the jacket (a tee under a trench); a dressier one still shows indoors
      && !(underneath(i) && Number.isFinite(formality) && formalityOf(i) < formality && formality - formalityOf(i) <= 2));
    if (Number.isFinite(formality)) {
      const near = (i) => Number.isFinite(formalityOf(i)) && Math.abs(formalityOf(i) - formality) <= 1;
      const off = rated.filter((i) => Math.abs(formalityOf(i) - formality) >= 2);
      const fixable = off.filter((i) => spare.some((x) => x.category === i.category && near(x))), stuck = off.filter((i) => !fixable.includes(i));
      if (fixable.length) problems.push(`${tag} is formality ${formality}, but ${fixable.map((i) => `${i.name} is ${formalityOf(i)}`).join(', ')}.`);
      if (stuck.length) notes.push(`Nothing in your closet is closer to the occasion than ${stuck.map((i) => i.name).join(', ')}.`);
    } else if (rated.length > 1) {
      const lo = rated.reduce((a, b) => (formalityOf(b) < formalityOf(a) ? b : a)), hi = rated.reduce((a, b) => (formalityOf(b) > formalityOf(a) ? b : a));
      if (formalityOf(hi) - formalityOf(lo) >= 3) problems.push(`${tag} mixes ${hi.name} (formality ${formalityOf(hi)}) with ${lo.name} (${formalityOf(lo)}): keep one level.`);
    }

    // colors and patterns
    const pal = palette(pieces);
    if (pal.clash) {
      const loud = pal.clash.fams.flatMap((f) => f.pieces);
      const calmer = spare.filter((i) => loud.some((p) => p.category === i.category) && colorsOf(i).length && colorsOf(i).every((c) => NEUTRAL.has(c)));
      fix(`${tag}: ${pal.clash.why}. Swap one of ${loud.map((i) => i.name).join(', ')} for a neutral piece`, calmer, `The colors are bold: nothing neutral fits in their place.`);
    }
    const loud = pieces.filter((i) => WORN.has(i.category) && i.category !== 'shoes' && LOUD.has(patternOf(i)));
    // a suit's jacket and trousers in one cloth read as one pattern
    const suitOf = (i) => (/\bsuit\b/.test(textOf(i)) ? `${patternOf(i)}|${mainColor(i)}` : null);
    const patterned = loud.filter((i, k) => !suitOf(i) || loud.findIndex((j) => suitOf(j) === suitOf(i)) === k);
    if (patterned.length > 1) {
      const solid = spare.filter((i) => patterned.some((p) => p.category === i.category) && patternOf(i) === 'solid');
      fix(`${tag} has two patterns (${patterned.map((i) => i.name).join(', ')}): keep one and make the rest solid`, solid, 'Two patterns: nothing solid fits in their place.');
    }
    const denims = pieces.filter((i) => isDenim(i) && i.category !== 'shoes');
    if (denims.length > 1) {
      const l = denims.map((i) => hsl(COLOR[colorsOf(i)[0] || 'denim'] || COLOR.denim).l);
      if (Math.max(...l) - Math.min(...l) < 0.15) fix(`${tag} pairs ${denims.map((i) => i.name).join(' and ')} in the same wash: change one`, spare.filter((i) => denims.some((d) => d.category === i.category) && !isDenim(i)));
    }

    // style: every piece sits in the outfit's style or a neighbouring one. The piece that clashes with the most others is
    // the one to swap; its stand-in must suit the rest, the occasion, and (for the outer layer on a cold day) be as warm.
    const styled = pieces.filter((i) => WORN.has(i.category));
    const clashes = styled.map((i) => ({ i, with: styled.filter((j) => j !== i && !piecesFit(i, j)) })).filter((x) => x.with.length);
    if (clashes.length) {
      const order = { shoes: 0, outerwear: 1 };
      const worst = clashes.sort((a, b) => b.with.length - a.with.length || (order[a.i.category] ?? 2) - (order[b.i.category] ?? 2))[0];
      const rest = styled.filter((j) => j !== worst.i), warmOuter = coldOuter(wx) && L(worst.i).layer === 'outer';
      const alts = spare.filter((x) => x.category === worst.i.category && (L(x).layer === L(worst.i).layer || x.category !== 'top') && rest.every((j) => piecesFit(x, j)) && fitsOccasion(x)
        && (!warmOuter || warmthOf(x) >= warmthOf(worst.i) - 1));
      fix(`${tag} mixes styles: ${worst.i.name} is ${sayLanes(worst.i)}, but ${worst.with.slice(0, 2).map((j) => `${j.name} is ${sayLanes(j)}`).join(' and ')}. Swap it for a piece in the same style`, alts,
        `${worst.i.name} is a different style from the rest; nothing that suits them goes in its place.`);
    }
    // a named aesthetic: every piece in its styles; the swap is a piece that is
    const allowed = AESTHETIC_LANES[aesthetic];
    if (allowed) {
      const inIt = (i) => lanesOf(i).some((l) => l === 'minimal' || allowed.includes(l));
      const out = styled.filter((i) => !inIt(i));
      if (out.length) fix(`${tag} is meant to be ${aesthetic.replace(/-/g, ' ')}, but ${out.slice(0, 2).map((i) => `${i.name} is ${sayLanes(i)}`).join(' and ')}. Swap it for a piece that fits the look`,
        spare.filter((x) => out.some((o) => o.category === x.category && (x.category !== 'top' || L(x).layer === L(o).layer)) && inIt(x) && fitsOccasion(x)),
        `Your closet has nothing more ${aesthetic.replace(/-/g, ' ')} for ${out[0].name}'s place.`);
    }
    // cut: one loose half balances a fitted one. Loose on loose is a streetwear or athletic look only.
    const topCut = tops.filter((i) => L(i).layer !== 'outer' && i.category !== 'dress').at(-1), bottom = pieces.find((i) => i.category === 'bottom' || i.category === 'skirt');
    const relaxedLook = (i) => lanesOf(i).some((l) => l === 'street' || l === 'sport');
    const roomy = (i) => ({ baggy: 2, relaxed: 1 }[cutDetail(i)] || 0);
    if (topCut && bottom && roomy(topCut) + roomy(bottom) >= 3 && !(relaxedLook(topCut) && relaxedLook(bottom)))
      fix(`${tag} is ${cutDetail(topCut)} on top and ${cutDetail(bottom)} below (${topCut.name}, ${bottom.name}): the outfit loses its shape. Keep one roomy half and make the other slim or regular`,
        spare.filter((i) => (i.category === bottom.category || (TOPWEAR.has(i.category) && L(i).layer === L(topCut).layer)) && cutOf(i) !== 'loose' && piecesFit(i, i.category === bottom.category ? topCut : bottom)).slice(0, 3));
    if (outers.some((o) => LONG_OUTER.test(textOf(o))) && pieces.some((i) => SHORTS.test(textOf(i))))
      fix(`${tag} puts a long coat over shorts: the proportions fight. Wear long pants or a shorter jacket`, spare.filter((i) => i.category === 'bottom' && !SHORTS.test(textOf(i))));
    // the three-color rule: a fourth color family is the one to swap, for a piece in colors the outfit already shows
    const groups = colorGroups(pieces);
    if (groups.size > 3) {
      const shown = [...groups.entries()], lone = shown.filter(([, g]) => g.pieces.length === 1).map(([k, g]) => ({ k, i: g.pieces[0] }));
      const blame = lone.sort((a, b) => (order2[a.i.category] ?? 3) - (order2[b.i.category] ?? 3))[0] || { k: shown.at(-1)[0], i: shown.at(-1)[1].pieces[0] };
      const keepGroups = new Set(shown.map(([k]) => k).filter((k) => k !== blame.k));
      const inPalette = (x) => colorsOf(x).length && colorsOf(x).every((c) => { const g = groupOf(c); return keepGroups.has(g) || g === 'denim' || (x.category === 'shoes' && g === 'white'); });
      const alts = spare.filter((x) => x.category === blame.i.category && (x.category !== 'top' || L(x).layer === L(blame.i).layer) && inPalette(x) && styled.filter((j) => j !== blame.i).every((j) => piecesFit(x, j)) && fitsOccasion(x));
      fix(`${tag} shows ${groups.size} colors (${shown.map(([, g]) => g.name).join(', ')}): three at most reads as planned. Swap ${blame.i.name} for one in colors the outfit already has`, alts); // guidance only when the closet can't narrow it: no note for the user
    }

    // leather goes together: the belt matches the shoes, and black dress trousers take black shoes
    const shoes = pieces.filter((i) => i.category === 'shoes'), dress = shoes.filter((i) => !SNEAKERS.test(textOf(i)) && formalityOf(i) >= 3);
    const fam = (c) => (c === 'black' ? 'black' : BROWNS.has(c) ? 'brown' : '');
    const belt = pieces.find((i) => i.category === 'accessory' && /\bbelt\b/.test(textOf(i)) && !/\b(canvas|woven|webbing|elastic)\b/.test(textOf(i)));
    if (belt && dress.length && fam(mainColor(belt)) && fam(mainColor(dress[0])) && fam(mainColor(belt)) !== fam(mainColor(dress[0])))
      fix(`${tag} pairs ${belt.name} with ${dress[0].name}: match the belt to the shoes`, spare.filter((i) => (i.category === 'accessory' && /\bbelt\b/.test(textOf(i)) && fam(mainColor(i)) === fam(mainColor(dress[0]))) || (i.category === 'shoes' && fam(mainColor(i)) === fam(mainColor(belt)))));
    const blackTrousers = pieces.find((i) => i.category === 'bottom' && mainColor(i) === 'black' && !isDenim(i) && formalityOf(i) >= 3);
    if (blackTrousers && dress.some((i) => fam(mainColor(i)) === 'brown'))
      fix(`${tag}: black ${blackTrousers.name} want black shoes`, spare.filter((i) => i.category === 'shoes' && fam(mainColor(i)) === 'black' && !SNEAKERS.test(textOf(i))), `Black ${blackTrousers.name} look best with black shoes.`);
    const shorts = pieces.find((i) => SHORTS.test(textOf(i))), dressShoe = shoes.find((i) => DRESS_SHOES.test(textOf(i)));
    if (shorts && dressShoe) fix(`${tag} pairs ${shorts.name} with ${dressShoe.name}: wear sneakers, loafers, or sandals`, spare.filter((i) => i.category === 'shoes' && !DRESS_SHOES.test(textOf(i))));

    // occasions with rules of their own
    const others = pieces.filter((i) => WORN.has(i.category));
    // heavy rain: polished leather and flats get wrecked; boots or sneakers when you own them
    if (wx && wx.rain >= 60) {
      const polished = pieces.filter((i) => i.category === 'shoes' && POLISHED_SHOES.test(textOf(i)));
      if (polished.length) fix(`${tag} has a ${wx.rain}% chance of rain: ${polished[0].name} will be ruined. Wear boots or sneakers`,
        spare.filter((i) => i.category === 'shoes' && !POLISHED_SHOES.test(textOf(i)) && !SUEDE.test(textOf(i)) && fitsOccasion(i)));
    }
    // a semi-formal wedding or dressier wants a collar (or a dress), not knits alone
    // any semi-formal occasion, tagged a wedding or not (the eval's stylist left the tag off and sent a knit polo)
    if (Number.isFinite(formality) && formality >= 4 && !pieces.some((i) => i.category === 'dress') && !tops.some((i) => COLLARED(textOf(i))))
      fix(`${tag} is semi-formal with no collared shirt: add one under the knit or jacket`, spare.filter((i) => i.category === 'top' && COLLARED(textOf(i))),
        'Semi-formal usually wants a collared shirt; your closet has none that fits.');
    if (kind === 'wedding') {
      const outermost = tops.find((i) => L(i).layer === 'outer') || tops.find((i) => L(i).layer === 'mid') || tops[0];
      const white = others.filter((i) => WHITES.has(mainColor(i)) && (i.category === 'dress' || i.category === 'bottom' || i === outermost) && i.category !== 'shoes');
      if (white.length) fix(`${tag} is for a wedding: ${white[0].name} reads as white, which belongs to the couple. Swap it`, spare.filter((i) => white.some((w) => w.category === i.category) && !WHITES.has(mainColor(i))));
    }
    if (kind === 'funeral') {
      const loudOnes = others.filter((i) => ['floral', 'graphic'].includes(patternOf(i)) || (mainColor(i) && !NEUTRAL.has(mainColor(i))) || (i.category === 'shoes' && (SNEAKERS.test(textOf(i)) || OPEN_SHOES.test(textOf(i)))));
      if (loudOnes.length) fix(`${tag} is for a funeral: ${loudOnes.map((i) => i.name).join(', ')} draw attention. Wear dark, plain pieces`, spare.filter((i) => loudOnes.some((l) => l.category === i.category) && NEUTRAL.has(mainColor(i)) && patternOf(i) === 'solid'));
    }
    if (active) {
      const what = kind === 'gym' ? 'the gym' : 'a workout';
      const athletic = (i) => ATHLETIC.test(textOf(i)) || lanesOf(i).includes('sport');
      // stiff or hot: denim and tailoring below, collared shirts and sweaters on top, leather and dress shoes
      const stiff = others.filter((i) => (i.category === 'bottom' && (isDenim(i) || /\b(jeans|chinos|trousers|slacks|cords?|corduroy)\b/.test(textOf(i))))
        || (i.category === 'shoes' && !SNEAKERS.test(textOf(i))) || (TOPWEAR.has(i.category) && L(i).layer !== 'outer' && !athletic(i) && (isKnit(i) || COLLARED(textOf(i)) || isDenim(i) || L(i).kind === 'tailored')));
      if (stiff.length) fix(`${tag} is for ${what}: ${stiff.map((i) => i.name).join(', ')} won't move or breathe. Wear athletic pieces`, spare.filter((i) => stiff.some((x) => x.category === i.category && (!TOPWEAR.has(i.category) || L(x).layer === L(i).layer || L(i).layer === 'base')) && (athletic(i) || SNEAKERS.test(textOf(i)) || SHORTS.test(textOf(i)) || (TOPWEAR.has(i.category) && L(i).layer === 'base' && !COLLARED(textOf(i)) && !isKnit(i)))));
      // shoes made for it: running or training shoes when you own them (a retro court sneaker isn't one)
      const RUNNERS = /\b(running|training|trainers?|runners?)\b/;
      const shoe = pieces.find((i) => i.category === 'shoes');
      if (shoe && SNEAKERS.test(textOf(shoe)) && !RUNNERS.test(textOf(shoe))) fix(`${tag} is for ${what}: ${shoe.name} aren't made for it. Wear running or training shoes`, spare.filter((i) => i.category === 'shoes' && RUNNERS.test(textOf(i))));
      // no heavy coat: a puffer, down, or wool coat is for standing still
      const heavy = outers.filter((i) => warmthOf(i) >= 4 || /\b(puffer|down|wool|overcoat|topcoat|pea ?coat|fur|sherpa)\b/.test(textOf(i)));
      if (heavy.length && kind === 'gym') notes.push(`${heavy[0].name} is for the trip to the gym: take it off to train.`);
      else if (heavy.length) fix(`${tag} is for ${what}: ${heavy[0].name} is too heavy to move in. Wear a light shell or an athletic layer`, spare.filter((i) => L(i).layer === 'outer' && warmthOf(i) <= 2 && !/\b(puffer|down|wool|overcoat|fur|sherpa)\b/.test(textOf(i))),
        `${heavy[0].name} is heavy for ${what}: take it off once you're warm.`);
      if (wx?.moving && wx.feelsLo < 75) notes.push(`Dressed for about ${wx.feelsLo}°F: moving warms you up, so it should feel cool for the first few minutes.`);
    }
    if (kind === 'black_tie' && !pieces.some((i) => /\b(tux|tuxedo|dinner jacket|gown|evening dress)\b/.test(textOf(i)))) notes.push('Black tie calls for a tuxedo or a gown: this is the dressiest you have.');
    if (wx && wx.hi >= 85) { const heavyLegs = pieces.find((i) => i.category === 'bottom' && warmthOf(i) >= 3); if (heavyLegs && spare.some((i) => i.category === 'bottom' && warmthOf(i) < warmthOf(heavyLegs))) notes.push(`It reaches ${wx.hi}°F: ${heavyLegs.name} is heavy for that.`); }
    return { problems, notes, palette: { colors: pal.colors, label: pal.label }, warmth, need };
  }

  /** What the agents read before they style: the rules above in a few lines. Starred rules are checked in code. */
  const GUIDE = `How to style (code checks the starred rules):
- Start like a stylist, not a sorter: for each outfit, picture how people who dress well wear this occasion (fit-inspo lookbooks), pick a direction (a style and a color story of two or three colors), choose the anchor piece, then add only pieces that support it.
- *Style: each piece has a style (classic, preppy, workwear, street, sport, outdoor, soft, or minimal for plain staples that go with anything). Stay in one style or two neighbours: classic with preppy, workwear, or soft; preppy and workwear with almost anything but sport; street with prep, workwear, sport, outdoor. Never a puffer, fleece, or hoodie with tailoring (smart or pleated trousers, a blazer: that wants a wool coat or trench), joggers or sweat shorts with a collar and loafers, or running shoes with trousers.
- *Three colors at most, counting shades of one family once (beige and brown are one earth family) and denim and white sneakers as no color. Shoes count: black boots under a warm brown-and-olive look add a fourth color; brown boots echo it.
- *Cut: balance a loose half with a fitted one (a relaxed sweater with slim chinos, a fitted tee with wide trousers). Loose on loose is only a streetwear look. No long coat over shorts.
- What people wear, by occasion: a smart-casual dinner or date is a knit or collared shirt, tailored trousers, chinos or dark straight jeans, chelsea boots, loafers or clean leather sneakers, and a wool coat, trench, or clean jacket; a casual brunch or coffee is a tee, overshirt or knit with jeans or chinos and sneakers; the office is a collared shirt or fine knit with trousers or chinos and leather shoes; errands and travel are comfortable layers (sweats and a puffer belong here); a night out leans darker with one statement piece and boots.
- Palette: build on neutrals (black, white, grey, cream, navy, denim, khaki, camel, brown, olive) plus one accent color, or two that sit side by side on the color wheel (rust and mustard), or a quiet pair of opposites (burgundy and forest). Shades of one color look deliberate. Echo an accent once, in shoes or a layer. *No more than two accent colors, and no two loud ones that clash.
- Contrast: a light piece beside a dark one reads crisp; all dark suits an evening.
- *One pattern per outfit (a matched suit counts as one); the rest solid, ideally in the pattern's colors. *Two denim pieces need different washes.
- Under a sweatshirt or hoodie: nothing, a short-sleeve tee, or (dressier) a button-up shirt; never a long-sleeve tee or thermal. A hoodie or sweatshirt can go under a jacket or puffer on a cold day, not when it feels 55°F or warmer, and never under a rain jacket. A hoodie or sweatshirt is the casual top layer for school, errands, and hanging out.
- Rain gear (rain jackets, shells, rain parkas) only when rain is likely (40%+); otherwise a regular jacket, coat, or hoodie.
- Silhouette: each piece's cut is skinny, slim, regular, relaxed, or baggy. Balance one roomy half with a slim or regular one (baggy jeans with a regular tee or a fitted knit; slim trousers under an oversized sweater). Baggy on baggy is a streetwear look only; relaxed on relaxed is fine for easy days.
- Layers go thin to thick: base (tee, shirt), mid (sweater, hoodie, blazer), then outer (jacket, coat). *One outer layer, one sweater (a waffle or rib thermal under it is a base layer, not a second sweater), never two jackets (a shirt jacket or overshirt counts as a jacket, except under a long coat), *never a short jacket (bomber, trucker) over a blazer, and a top under anything marked needs_under (jackets, overshirts, heavy work shirts, blazers, vests). *No denim over denim on top, and two denim pieces at most. *Two layers on top is plenty (a blazer under a coat doesn't count); three only when it feels below about 48°F (a shirt, a sweater, and a coat), and don't pile on far more warmth than the day needs: *no puffer or heavy coat on a mild day. A sweater under a jacket is a classic cold-day pair; a shirt and a sweater and a jacket is for real cold.
- *Weather: follow "Dress for". Each piece has warmth 1-5 and the top layers add up; layer tells you base, mid, or outer. *Rain wants an outer layer made for it (a rain jacket, trench, shell, parka), not wool or fleece; *wind on a cool day wants a jacket over a knit.
- *Leather: the belt matches the shoes; black dress trousers take black shoes. *No dress shoes (oxfords, derbys) with shorts; loafers, sneakers, or sandals.
- *Formality within one step: gym 1, errands 1-2, brunch or coffee 2-3, dinner or a date 3, most offices 3-4 (business formal 5), an interview one level above the company's daily dress, a funeral 4, a wedding by its dress code (casual 3, semi-formal 4, cocktail 4-5, black tie 5). Shoes set it: sneakers casual, boots and loafers smart casual, dress shoes formal. A date night wants structure (a collar, a jacket, dark denim) and clean shoes.
- *Occasions with rules of their own (name it in occasion_kind): a wedding guest never wears white, ivory, or cream; a funeral is dark and plain; the gym or a workout (a run, a ride, yoga, sports: occasion_kind workout) is athletic pieces and running or training shoes, no heavy coat, and dressed for about 10°F warmer than the forecast since moving warms you; black tie is a tuxedo or a gown.`;

  /** The style guide (docs/style-guide.md) as { id: text }, one entry per "## id" section; the title and intro are dropped. */
  function guideSections(md) {
    const out = {};
    for (const part of String(md || '').split(/^## /m).slice(1)) {
      const nl = part.indexOf('\n'), id = part.slice(0, nl).trim();
      if (/^[a-z][a-z0-9-]*$/.test(id)) out[id] = part.slice(nl + 1).trim();
    }
    return out;
  }

  // ---------- menswear or womenswear ----------
  /** Who a piece is cut for: 'men', 'women', or null for unisex. The label or scan says it ("men's", "women's"), then
   * the photo read; with neither, only garments that are womenswear by name (a skirt, a blouse, pumps) count. */
  const WOMENSWEAR = /\b(skirt|blouse|pumps?|heels|heeled|culottes?|camisole|cami|bralette|ballet flats?|slingbacks?|mary janes?|bodysuit)\b|\bdress\b(?! (shirt|shoes?|pants|trousers|boots?|watch))/;
  function audienceOf(i) {
    const said = String(i.audience || i.read?.audience || '').toLowerCase();
    if (/^wom|^female|^ladies/.test(said)) return 'women';
    if (/^men|^male/.test(said)) return 'men';
    if (/unisex|both|any/.test(said)) return null;
    return WOMENSWEAR.test(textOf(i)) || i.category === 'dress' ? 'women' : null;
  }

  /**
   * Repairs a near-miss in code instead of spending a model try: each problem names pieces that fix it, so try each one,
   * in place of the piece of its kind the problem names, or added when it names none ("add a top"). Keeps the change
   * that leaves the fewest problems, up to two changes. Returns checkLook's result for the outfit it ends with, plus
   * swaps: [{ out, in }] (out is null for an added piece).
   */
  function repairLook(pieces, opts = {}, rounds = 2) {
    const pool = opts.pool || [];
    let cur = pieces, r = checkLook(cur, opts);
    const swaps = [];
    for (let n = 0; n < rounds && r.problems.length; n++) {
      let best = null;
      for (const p of r.problems) {
        const alts = [...p.matchAll(/\(([\w-]+)\)/g)].map((m) => pool.find((i) => i.id === m[1])).filter((a) => a && !cur.includes(a));
        // the problem's own words, without the list of fixes: which worn piece it is about
        const said = alts.reduce((t, a) => t.split(nameId(a)).join(''), p);
        for (const a of alts) {
          const same = cur.filter((i) => i.category === a.category && said.includes(i.name) && (!TOPWEAR.has(a.category) || layerOf(i).layer === layerOf(a).layer));
          const options = same.length ? same.map((i) => ({ t: cur.map((x) => (x === i ? a : x)), swap: { out: i, in: a } })) : [{ t: [...cur, a], swap: { out: null, in: a } }];
          for (const o of options) {
            const rr = checkLook(o.t, opts);
            if (!best || rr.problems.length < best.r.problems.length) best = { ...o, r: rr };
          }
          if (best && !best.r.problems.length) break;
        }
        if (best && !best.r.problems.length) break;
      }
      if (!best || best.r.problems.length >= r.problems.length) break;
      cur = best.t; r = best.r; swaps.push(best.swap);
    }
    return { ...r, pieces: cur, swaps };
  }

  const api = { CUTS, cutDetail, audienceOf, repairLook, guideSections, COLOR, NEUTRAL, colorsOf, colorWords, patternOf, layerOf, isKnit, needsUnder, isDenim, warmthOf, formalityOf, warmthNeed, dressFor, palette, checkLook, GUIDE, LANES, lanesOf, piecesFit, cutOf, colorGroups, familyOf, AESTHETIC_LANES, lengthOf };
  root.SeamStyle = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
