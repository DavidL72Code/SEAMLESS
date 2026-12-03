/* Seam core: pure sizing and validation logic (no DOM, no network), unit-tested in Node. All lengths in inches. */
(function (root) {
  const S = root.SeamStyle || require('./style.js'); // the stylist's rules: load style.js first in the page
  const CM_PER_IN = 2.54;
  const GROUP = { top: 'top', outerwear: 'top', dress: 'dress', bottom: 'bottom', skirt: 'bottom' };
  const DIMS = { top: ['chest', 'waist', 'sleeve'], bottom: ['waist', 'hip', 'inseam'], dress: ['chest', 'waist', 'hip'] };
  const WEIGHT = { chest: 1, waist: 1.2, hip: 0.8, sleeve: 0.4, inseam: 0.6 };
  // Typical wearing ease (garment minus body), inches, by fit. Used only to turn a tape-measured garment into a body estimate.
  const EASE = {
    chest: { slim: 2, regular: 4, relaxed: 6 },
    waist: { slim: 0.5, regular: 1, relaxed: 2 },
    hip: { slim: 1, regular: 2, relaxed: 4 },
    sleeve: { slim: 0, regular: 0, relaxed: 0 },
  };
  const SYN = { bust: 'chest', chest_bust: 'chest', 'chest/bust': 'chest', hips: 'hip', seat: 'hip', inside_leg: 'inseam', leg: 'inseam', sleeve_length: 'sleeve', arm: 'sleeve' };

  const groupOf = (category) => GROUP[(category || '').toLowerCase()] || null;
  const normLabel = (s) => String(s ?? '').toUpperCase().replace(/\s+/g, '').replace(/^X{2,}L$/, (m) => `${m.length - 1}XL`).replace(/^X{2,}S$/, (m) => `${m.length - 1}XS`);

  function toRange(v, factor) {
    if (v == null || v === '') return null;
    if (Array.isArray(v)) {
      const n = v.map(Number).filter(Number.isFinite);
      if (!n.length) return null;
      return [Math.min(...n) * factor, Math.max(...n) * factor];
    }
    if (typeof v === 'string') {
      const n = (v.match(/\d+(?:\.\d+)?/g) || []).map(Number);
      return n.length ? toRange(n, factor) : null;
    }
    return Number.isFinite(+v) ? [+v * factor, +v * factor] : null;
  }

  /** Normalize a size chart (from the model or the user) to inches with [min,max] ranges and canonical dimension names. */
  function normalizeChart(raw) {
    if (!raw || !Array.isArray(raw.sizes) || !raw.sizes.length) throw new Error('Size chart has no sizes');
    const factor = /cm/i.test(raw.unit || '') ? 1 / CM_PER_IN : 1;
    const sizes = raw.sizes.map((s) => {
      const dims = {};
      const src = s.dims || s.measurements || s;
      for (const [k0, v] of Object.entries(src)) {
        const k = SYN[k0.toLowerCase()] || k0.toLowerCase();
        if (!['chest', 'waist', 'hip', 'inseam', 'sleeve', 'length'].includes(k)) continue;
        const r = toRange(v, factor);
        if (r) dims[k] = r.map((x) => Math.round(x * 10) / 10);
      }
      return { label: String(s.label ?? s.size ?? '').trim(), dims };
    }).filter((s) => s.label && Object.keys(s.dims).length);
    if (!sizes.length) throw new Error('Size chart has no usable measurements');
    // a garment is one measurement per size; a body chart gives ranges (chest 38-40). A "garment" chart of ranges is a
    // body chart mislabeled (models mix them up when a page has both), and reading it as garment shifts the size by one
    const spans = sizes.flatMap((z) => ['chest', 'waist', 'hip'].map((d) => z.dims[d]).filter(Boolean).map(([a, b]) => b - a));
    const ranged = spans.length > 0 && spans.filter((w) => w >= 1.5).length / spans.length >= 0.6;
    const kind = raw.kind === 'garment' && !ranged ? 'garment' : 'body';
    // garment charts often give flat widths (laid flat, armpit to armpit): half the way around. No adult garment is
    // under these around, so a chart whose widths are means flat, and they're doubled (Uniqlo's M chest 22.8 is 45.6)
    if (kind === 'garment') for (const [d, under] of [['chest', 30], ['waist', 22], ['hip', 28]]) {
      const vals = sizes.flatMap((z) => z.dims[d] || []);
      if (vals.length && Math.max(...vals) < under) sizes.forEach((z) => { if (z.dims[d]) z.dims[d] = z.dims[d].map((x) => Math.round(x * 20) / 10); });
    }
    // a short sleeve's length (a tee's 6 in) isn't an arm length (about 33 in), which is what sleeve is matched against
    if (sizes.every((z) => !z.dims.sleeve || Math.max(...z.dims.sleeve) < 15)) sizes.forEach((z) => { delete z.dims.sleeve; });
    return { kind, unit: 'in', sizes: sizes.filter((z) => Object.keys(z.dims).length) };
  }

  /** Find the chart row for a labeled size. Handles "32x30", "32/30", "W32 L30", "Medium". */
  function findSize(chart, label) {
    const words = { SMALL: 'S', MEDIUM: 'M', LARGE: 'L', XLARGE: 'XL', 'X-LARGE': 'XL', 'EXTRALARGE': 'XL', XSMALL: 'XS', 'X-SMALL': 'XS' };
    let l = normLabel(label).replace(/-/g, '');
    l = words[l] || l;
    const direct = chart.sizes.find((s) => normLabel(s.label).replace(/-/g, '') === l);
    if (direct) return { row: direct, inseam: null };
    const m = /^W?(\d{2})(?:[X/]|L)+(\d{2})$/.exec(l);
    if (m) {
      const row = chart.sizes.find((s) => normLabel(s.label) === m[1]);
      if (row) return { row, inseam: +m[2] };
    }
    return null;
  }

  /** A fit name ("Slim", "Baggy", "Relaxed Straight") as slim, relaxed, or regular: one reading for every sizing step. */
  const fitStyle = (s) => (/slim|skinny|fitted/i.test(s || '') ? 'slim' : /relax|loose|oversize|wide|baggy/i.test(s || '') ? 'relaxed' : 'regular');
  const mid = (r) => (r[0] + r[1]) / 2;

  /**
   * Estimate the wearer's body measurements from closet items that fit well.
   * refs: [{ item, chart }] — item has { name, brand, sizeLabel, fitName, garment: {waist, chest, ...}, fit }
   */
  function estimateBody(refs, group) {
    const dims = DIMS[group];
    const per = Object.fromEntries(dims.map((d) => [d, []]));
    const used = [];
    for (const { item, chart } of refs) {
      let contributed = false;
      const fitName = fitStyle(item.fitName);
      const hit = chart ? findSize(chart, item.sizeLabel) : null;
      for (const d of dims) {
        if (d === 'inseam') continue;
        const g = item.garment?.[d];
        if (Number.isFinite(g) && g > 0) {
          // Tape measurement is the strongest evidence: garment minus typical ease, ±0.75 in
          const b = g - (EASE[d]?.[fitName] ?? 0);
          per[d].push({ r: [b - 0.75, b + 0.75], src: `${item.name} (measured)`, w: 2 });
          contributed = true;
        } else if (hit?.row.dims[d]) {
          let r = hit.row.dims[d];
          if (chart.kind === 'garment') r = r.map((x) => x - (EASE[d]?.[fitName] ?? 0));
          if (r[1] - r[0] < 0.5) r = [r[0] - 0.5, r[1] + 0.5];
          per[d].push({ r, src: `${item.brand} ${item.sizeLabel}`, w: 1 });
          contributed = true;
        }
      }
      // Inseam is matched garment-to-garment: what length of pant fits you.
      if (dims.includes('inseam')) {
        const g = item.garment?.inseam ?? hit?.inseam ?? hit?.row.dims.inseam?.[0];
        if (Number.isFinite(g) && g > 0) { per.inseam.push({ r: [g - 0.5, g + 0.5], src: item.name, w: item.garment?.inseam ? 2 : 1 }); contributed = true; }
      }
      if (contributed) used.push(item);
    }
    const out = {};
    for (const d of dims) {
      const ev = per[d];
      if (!ev.length) continue;
      let lo = Math.max(...ev.map((e) => e.r[0])), hi = Math.min(...ev.map((e) => e.r[1]));
      let conflict = false;
      if (lo > hi) {
        // Evidence disagrees: weighted mean of midpoints, widened by the disagreement
        conflict = true;
        const W = ev.reduce((a, e) => a + e.w, 0);
        const m = ev.reduce((a, e) => a + mid(e.r) * e.w, 0) / W;
        const spread = Math.max(...ev.map((e) => mid(e.r))) - Math.min(...ev.map((e) => mid(e.r)));
        lo = m - Math.max(0.5, spread / 2); hi = m + Math.max(0.5, spread / 2);
      }
      out[d] = { lo: round1(lo), hi: round1(hi), n: ev.length, conflict, measured: ev.some((e) => e.w === 2), sources: ev.map((e) => e.src) };
    }
    return { dims: out, used };
  }
  const round1 = (x) => Math.round(x * 10) / 10;

  /** Length preference from fit notes: items marked "long" cap the inseam, "short" set a floor. */
  function lengthLimits(items) {
    const longs = items.filter((i) => i.fit === 'long' && i.garment?.inseam).map((i) => i.garment.inseam);
    const shorts = items.filter((i) => i.fit === 'short' && i.garment?.inseam).map((i) => i.garment.inseam);
    return { maxInseam: longs.length ? Math.min(...longs) : null, minInseam: shorts.length ? Math.max(...shorts) : null };
  }

  /**
   * Rank sizes in a target chart against the body estimate.
   * Returns { best, ranked, confidence, between, ask, perDim }
   */
  function recommend(target, body, group, { limits = {}, targetFit = 'regular' } = {}) {
    const dims = Object.keys(body.dims).filter((d) => target.sizes.some((s) => s.dims[d]));
    if (!dims.length) return { best: null, ranked: [], confidence: 'none', reason: 'The chart and your closet share no measurements to compare.' };
    const ranked = target.sizes.map((s) => {
      let penalty = 0, overlap = 0, compared = 0;
      const per = {};
      for (const d of dims) {
        if (!s.dims[d]) continue;
        let r = s.dims[d];
        if (target.kind === 'garment' && d !== 'inseam') r = r.map((x) => x - (EASE[d]?.[targetFit] ?? 0));
        const b = body.dims[d];
        const gap = b.hi < r[0] ? r[0] - b.hi : b.lo > r[1] ? b.lo - r[1] : 0;
        const ov = Math.max(0, Math.min(b.hi, r[1]) - Math.max(b.lo, r[0])) / Math.max(0.5, b.hi - b.lo);
        penalty += gap * WEIGHT[d];
        overlap += ov; compared++;
        per[d] = { size: r.map(round1), you: [b.lo, b.hi], gap: round1(gap), dir: b.hi < r[0] ? 'big' : b.lo > r[1] ? 'small' : b.lo >= r[0] - 0.05 && b.hi <= r[1] + 0.05 ? 'fits' : 'partial' };
      }
      return { label: s.label, penalty: round1(penalty), overlap: compared ? overlap / compared : 0, compared, per, raw: s };
    }).filter((x) => x.compared).sort((a, b) => a.penalty - b.penalty || b.overlap - a.overlap);
    const best = ranked[0], next = ranked[1];
    const totalRefs = Math.max(...dims.map((d) => body.dims[d].n));
    const anyConflict = dims.some((d) => body.dims[d].conflict);
    // "Between sizes": you overlap two neighbours similarly
    const between = !!(next && best.penalty === 0 && next.penalty === 0 && Math.abs(best.overlap - next.overlap) < 0.35);
    let confidence = 'low';
    if (best.penalty <= 0.25 && !anyConflict && !between && (best.compared >= 2 || totalRefs >= 2)) confidence = 'high';
    else if (best.penalty <= 1) confidence = 'medium';
    // What to ask the human for when we're unsure: the widest or conflicting dimension
    // Ask the human for a tape measurement only when it would actually help: conflicting evidence,
    // a wide estimate, or a low/medium result resting on charts alone. Being between sizes is a preference, not a data gap.
    let ask = null;
    if (confidence !== 'high') {
      const width = (d) => body.dims[d].hi - body.dims[d].lo;
      const needs = dims.filter((d) => body.dims[d].conflict || width(d) > 2 || !body.dims[d].measured);
      if (needs.length) {
        const d = needs.sort((a, b) => (body.dims[b].conflict - body.dims[a].conflict) || (width(b) * WEIGHT[b] - width(a) * WEIGHT[a]))[0];
        ask = { dim: d, reason: body.dims[d].conflict ? `Your clothes disagree on ${d}.` : width(d) > 2 ? `Your ${d} estimate is wide (${body.dims[d].lo}–${body.dims[d].hi} in).` : `Your ${d} estimate comes only from size charts.` };
      }
    }
    const warnings = [];
    const ins = best.raw.dims.inseam;
    if (ins && limits.maxInseam && ins[0] >= limits.maxInseam) warnings.push(`Inseam ${ins[0]} in is as long as pants you marked too long (${limits.maxInseam} in). Plan to hem, or pick a shorter length.`);
    if (ins && limits.minInseam && ins[1] <= limits.minInseam) warnings.push(`Inseam ${ins[1]} in is as short as pants you marked too short (${limits.minInseam} in).`);
    return { best, next, ranked, confidence, between, ask, warnings, dims };
  }

  /** Items with no flag: no damage, no pending tailoring, no known bad fit, not disliked, not in the laundry. */
  function wearable(item) {
    return !item.damaged && !item.needsTailoring && !item.disliked && !item.inLaundry && !['tight', 'loose', 'long', 'short'].includes(item.fit);
  }

  /** Categories whose fit can be judged from the clothes you marked Fits well. Shoes and accessories can't. */
  const SIZED = new Set(['top', 'bottom', 'dress', 'outerwear', 'skirt']);
  const BAD_FIT = { tight: 'tight', loose: 'loose', long: 'long', short: 'short' };

  /**
   * Does a piece you haven't marked fit you? Judged in code from the clothes you marked Fits well, never by the model.
   * refs: [{ item, chart }] for those clothes (same kind as the piece); chart: the piece's own brand chart, if saved.
   * Returns { verdict: 'fits'|'tight'|'loose'|'long'|'short'|'unknown'|'unsized', reason, needs?: 'refs'|'label'|'chart' }.
   */
  function gaugeFit(item, refs, chart) {
    const group = groupOf(item.category);
    if (!group || !SIZED.has(String(item.category).toLowerCase())) return { verdict: 'unsized', reason: 'Not sized from your closet.' };
    // nothing on the piece itself to compare (no brand and size, no tape measurements): no chart search can settle it
    const taped = DIMS[group].some((d) => Number.isFinite(item.garment?.[d]) && item.garment[d] > 0);
    if (!taped && (!item.brand || !item.sizeLabel)) return { verdict: 'unknown', needs: 'label', reason: 'No brand and size on it to compare.' };
    const others = (refs || []).filter((r) => r.item.id !== item.id), body = estimateBody(others, group);
    if (!Object.keys(body.dims).length) {
      // clothes that fit exist, but none has a saved chart or a tape measurement to read your size from
      const missing = [...new Set(others.filter((r) => !r.chart && r.item.brand).map((r) => r.item.brand))];
      return others.length ? { verdict: 'unknown', needs: 'chart', reason: `No size chart saved for ${missing.join(' or ') || 'the clothes that fit you'} to compare with.` }
        : { verdict: 'unknown', needs: 'refs', reason: 'Nothing of this kind is marked Fits well to compare with.' };
    }
    const fitName = fitStyle(item.fitName);
    let per = [], how;
    const measured = DIMS[group].filter((d) => Number.isFinite(item.garment?.[d]) && item.garment[d] > 0 && body.dims[d]);
    if (measured.length) {
      // the piece's own tape measurements: the body range it suits, against yours
      for (const d of measured) {
        const g = item.garment[d], b = d === 'inseam' ? g : g - (EASE[d]?.[fitName] ?? 0), r = [b - 0.75, b + 0.75], you = body.dims[d];
        per.push({ d, gap: round1(you.lo > r[1] ? you.lo - r[1] : you.hi < r[0] ? r[0] - you.hi : 0), dir: you.lo > r[1] ? 'small' : you.hi < r[0] ? 'big' : 'fits' });
      }
      how = 'Its measurements';
    } else if (item.brand && item.sizeLabel && chart) {
      const hit = findSize(chart, item.sizeLabel);
      if (!hit) return { verdict: 'unknown', needs: 'label', reason: `Size "${item.sizeLabel}" isn't in the ${item.brand} chart.` };
      const rec = recommend(chart, body, group, { targetFit: fitName });
      const row = rec.ranked.find((x) => normLabel(x.label) === normLabel(hit.row.label));
      if (!row) return { verdict: 'unknown', needs: 'chart', reason: `The ${item.brand} chart shares no measurements with your clothes.` };
      per = Object.entries(row.per).map(([d, x]) => ({ d, gap: x.gap, dir: x.dir === 'partial' ? 'fits' : x.dir }));
      how = `${item.brand} ${item.sizeLabel}`;
    } else if (!item.brand || !item.sizeLabel) return { verdict: 'unknown', needs: 'label', reason: 'No brand and size on it to compare.' };
    else return { verdict: 'unknown', needs: 'chart', reason: `No ${item.brand} size chart saved yet.` };
    const body2 = ['chest', 'waist', 'hip'];
    const tight = per.filter((x) => body2.includes(x.d) && x.dir === 'small' && x.gap >= 1).sort((a, b) => b.gap - a.gap)[0];
    const loose = per.filter((x) => body2.includes(x.d) && x.dir === 'big' && x.gap >= 1.5).sort((a, b) => b.gap - a.gap)[0];
    const length = per.find((x) => x.d === 'inseam' && x.gap >= 1);
    if (tight) return { verdict: BAD_FIT.tight, reason: `${how} runs about ${tight.gap} in small at the ${tight.d}.` };
    if (loose) return { verdict: BAD_FIT.loose, reason: `${how} runs about ${loose.gap} in big at the ${loose.d}.` };
    if (length) return { verdict: length.dir === 'big' ? BAD_FIT.long : BAD_FIT.short, reason: `${how} is about ${length.gap} in ${length.dir === 'big' ? 'longer' : 'shorter'} than pants that fit you.` };
    return { verdict: 'fits', reason: `${how} ${measured.length ? 'match' : 'matches'} clothes that fit you (${body.used.slice(0, 2).map((i) => i.name).join(', ')}).` };
  }

  /** Pieces outfits may use: no flag, and known to fit. A sized piece you haven't marked needs gaugeFit to say it fits. */
  function fitsYou(item, gauge) {
    if (!wearable(item) || item.fitHold) return false;
    if (item.fit === 'good' || !SIZED.has(String(item.category).toLowerCase())) return true;
    return gauge?.verdict === 'fits';
  }

  /**
   * Does a photo check's own wording name a design difference? The screen sometimes writes "different plaid
   * placement" and still marks the design the same; code goes by the words. Differences of view (lighting, angle,
   * close-up, fold) don't count.
   */
  const DESIGN_WORD = /\b(plaid|pattern|print|patch\w*|layout|placement|arrangement|alignment|colou?rs?|colorway|palette|snaps?|buttons?|pocket\w*|collar|sleeves?|logo|fabric|stripes?|checks?|shape|cut|graphic|motif|red|blue|green|yellow|pink|purple|orange|brown|black|white|gr[ae]y|navy|teal|beige|khaki|cream|tan)\b/i;
  const DIFF_WORD = /\b(different|differs?|lighter|darker|smaller|larger|bigger|instead|missing|lacks?|without|not|vs\.?|versus|other)\b/i;
  function saysDifferent(text) {
    const t = String(text || '').trim();
    return !!t && !/^none\b/i.test(t) && DESIGN_WORD.test(t) && DIFF_WORD.test(t);
  }

  /** Enforce hard constraints on model-proposed outfits. ok(item) says which pieces may be used (default: no flags). */
  /**
   * The pieces a request names ("my bomber", "the black puffer"), so the user's own pick is worn whatever the weather.
   * A word of a piece's type names it when at most two pieces in the pool share it (a colour word in the text narrows
   * the match); "a jacket" names no one piece. ids: pieces the model picked for the request, kept only when the text
   * names their kind ("jacket" for a denim jacket), so a model can't waive the weather on pieces nobody asked for.
   */
  function namedPieces(text, pool, ids = []) {
    const t = ` ${String(text || '').toLowerCase().replace(/[^a-z0-9' -]/g, ' ')} `;
    const said = (w) => new RegExp(`[^a-z]${w}(e?s)?[^a-z]`).test(t);
    const words = (i) => [...new Set(String(`${i.type || ''} ${i.name || ''}`).toLowerCase().split(/[^a-z-]+/).filter((w) => w.length >= 4 && !S.COLOR[w]))];
    const kind = (i) => String(i.type || '').toLowerCase().split(/[^a-z-]+/).filter((w) => w.length >= 4);
    const colors = Object.keys(S.COLOR).filter((c) => said(c));
    const out = new Set();
    for (const i of pool) {
      const hit = words(i).filter(said);
      if (!hit.length) continue;
      let same = pool.filter((j) => hit.some((w) => words(j).includes(w)));
      if (colors.length) same = same.filter((j) => colors.some((c) => S.colorsOf(j).includes(c) || String(j.name).toLowerCase().includes(c)));
      if (same.includes(i) && same.length <= 2) out.add(i.id);
    }
    for (const id of ids || []) { const i = pool.find((x) => x.id === id); if (i && kind(i).some(said)) out.add(i.id); }
    return [...out];
  }

  function validateOutfits(outfits, items, ok = wearable) {
    const byId = new Map(items.map((i) => [i.id, i]));
    const valid = [], violations = [];
    for (const o of outfits || []) {
      const ids = [...new Set((o.item_ids || o.items || []).map(String))];
      const unknown = ids.filter((id) => !byId.has(id));
      const bad = ids.filter((id) => byId.has(id) && !ok(byId.get(id)));
      const cats = ids.map((id) => groupOf(byId.get(id)?.category) || byId.get(id)?.category);
      const complete = cats.includes('dress') || (cats.includes('top') && cats.includes('bottom'));
      if (unknown.length) violations.push(`Outfit "${o.name || '?'}" used ids that do not exist: ${unknown.join(', ')}`);
      if (bad.length) violations.push(`Outfit "${o.name || '?'}" used items that are flagged or not known to fit (damaged, in the laundry, needs tailoring, bad fit, fit not checked, or disliked): ${bad.join(', ')}`);
      if (!complete) violations.push(`Outfit "${o.name || '?'}" needs a top and a bottom, or a dress.`);
      if (!unknown.length && !bad.length && complete) valid.push({ ...o, item_ids: ids });
    }
    return { valid, violations };
  }

  /**
   * A change to an outfit. The user taps pieces to change (each one leaves: dropped, or swapped for another), says why,
   * or both; the stylist can take a piece off, add one, or swap, whatever answers them. Code checks that pieces they
   * didn't tap stay (keep), tapped ones are gone (drop), and it's new: not the outfit they turned down, not one already
   * on screen (others: id lists). With a reason but no taps it's a fix, not a new outfit, so most of it stays; with
   * neither, they want a different outfit, so at least half changes. Reasons are checked against the pieces when items
   * are given: "Too warm" must come out lighter, "Too cold" warmer, "Too dressy" less dressy, "Too casual" dressier.
   * Returns problems for the agent to fix.
   */
  function checkRedraft(o, { keep = [], drop = [], before = [], others = [], reasons = [], items = null } = {}) {
    const ids = new Set((o.item_ids || []).map(String)), name = o.name || '?', v = [];
    const missing = keep.filter((id) => !ids.has(id)), back = drop.filter((id) => ids.has(id));
    if (missing.length) v.push(`Outfit "${name}" must keep the pieces the user didn't tap: ${missing.join(', ')}`);
    if (back.length) v.push(`Outfit "${name}" still has pieces the user tapped to change: ${back.join(', ')}. Take each out, or swap it.`);
    const same = (list) => list.length === ids.size && list.every((id) => ids.has(id));
    const stay = before.filter((id) => ids.has(id)).length;
    if (same(before)) v.push(`Outfit "${name}" is the outfit the user turned down: change what they asked.`);
    else if (others.some(same)) v.push(`Outfit "${name}" repeats an outfit already shown.`);
    else if (!keep.length && !drop.length && !reasons.length && stay > before.length / 2) v.push(`Outfit "${name}" keeps most of the outfit the user turned down; change at least half of it.`);
    else if (!keep.length && !drop.length && reasons.length && !reasons.includes('Not me') && stay < before.length / 2) v.push(`Outfit "${name}" changes most of the outfit: the user asked for a fix (${reasons.join(', ')}), so change only what that needs and keep the rest.`);
    if (items) {
      const byId = new Map(items.map((i) => [i.id, i])), of = (list) => list.map((id) => byId.get(id)).filter(Boolean);
      const warmth = (list) => of(list).filter((i) => ['top', 'outerwear', 'dress'].includes(i.category)).reduce((n, i) => n + S.warmthOf(i), 0);
      const dressy = (list) => { const f = of(list).filter((i) => i.category !== 'accessory').map((i) => S.formalityOf(i)).filter(Number.isFinite); return f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0; };
      const now = [...ids];
      if (reasons.includes('Too warm') && warmth(now) >= warmth(before)) v.push(`Outfit "${name}" is no lighter (top layers warmth ${warmth(now)}, was ${warmth(before)}), but the user said it's too warm: take a layer off, or swap one for something lighter.`);
      if (reasons.includes('Too cold') && warmth(now) <= warmth(before)) v.push(`Outfit "${name}" is no warmer (top layers warmth ${warmth(now)}, was ${warmth(before)}), but the user said it's too cold: add a layer, or swap one for something warmer.`);
      if (reasons.includes('Too dressy') && dressy(now) >= dressy(before)) v.push(`Outfit "${name}" is no more casual, but the user said it's too dressy: swap or drop the dressiest piece.`);
      if (reasons.includes('Too casual') && dressy(now) <= dressy(before)) v.push(`Outfit "${name}" is no dressier, but the user said it's too casual: swap the most casual piece for a dressier one.`);
      // colors clash: fewer color families than before, or a single family and neutrals (shades of one family count once)
      const fams = (list) => S.colorGroups(of(list)).size;
      if (reasons.includes('Colors clash') && fams(now) >= fams(before) && fams(now) > 1) v.push(`Outfit "${name}" shows ${fams(now)} color families, as many as before, but the user said the colors clash: swap the piece in the odd color for one in a color the outfit already has, or a neutral.`);
      // not me about the whole outfit (nothing tapped): the user's word on style; a fix in the same style misses it, so
      // at least one piece moves to another style. With pieces tapped, it's about those pieces, and the swap says enough
      const lanes = (list) => new Set(of(list).flatMap((i) => S.lanesOf(i)).filter((l) => l !== 'minimal'));
      if (reasons.includes('Not me') && !keep.length && !drop.length && [...lanes(now)].every((l) => lanes(before).has(l)) && stay >= before.length - 1) v.push(`Outfit "${name}" keeps the same style the user said isn't them: change the look, not just one piece; lean on their palette and favorites.`);
    }
    return v;
  }

  /**
   * Taste, counted in code from wear patterns; nothing here is guessed. A piece worn again and again is likely loved; one
   * owned for weeks and barely touched is likely loved less. Swaps in a redraft are not dislikes: a piece may just have
   * been wrong for that occasion, so they are kept per occasion.
   * worn: [{ ids, occasion?, at }] outfits marked worn. turnedDown: [{ drop, keep, whole?, reasons, occasion?, at }]
   * from redrafts: the pieces swapped out (or the whole outfit), and why.
   */
  const BARELY_DAYS = 21, ENOUGH_WEARS = 8;
  // saved: [{ ids, at }] outfits the user saved, a liked look even before it's worn
  function tasteProfile(items, worn = [], turnedDown = [], now = Date.now(), saved = []) {
    const byId = new Map(items.map((i) => [i.id, i])), bump = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
    const wears = new Map(), colors = new Map(), pairs = new Map(), forms = [];
    const top = (i) => i.category === 'top', bottom = (i) => i.category === 'bottom' || i.category === 'skirt';
    const pairKey = (a, b) => [a, b].sort().join('|');
    for (const w of worn) {
      const ps = [...new Set(w.ids || [])].map((id) => byId.get(id)).filter(Boolean);
      for (const i of ps) { bump(wears, i.id); const c = String(i.colors?.[0] || '').toLowerCase().trim(); if (c) bump(colors, c); }
      const f = ps.map((i) => i.formality).filter(Number.isFinite);
      if (f.length) forms.push(f.reduce((a, b) => a + b, 0) / f.length);
      for (const t of ps.filter(top)) for (const b of ps.filter(bottom)) bump(pairs, pairKey(t.id, b.id));
    }
    // pieces logged as worn before the wear log existed still count
    for (const i of items) if ((i.wearCount || 0) > (wears.get(i.id) || 0)) wears.set(i.id, i.wearCount);
    const total = [...wears.values()].reduce((a, b) => a + b, 0);
    // barely worn: owned three weeks or more, worn at most once, and only once there are enough wears to tell; pieces
    // that can't be worn (damaged, needing tailoring, a bad fit) are unworn for that reason, not taste
    const barely = total < ENOUGH_WEARS ? [] : items
      .filter((i) => wearable({ ...i, inLaundry: false }) && now - (i.createdAt || now) >= BARELY_DAYS * 864e5 && (wears.get(i.id) || 0) <= 1)
      .sort((a, b) => (wears.get(a.id) || 0) - (wears.get(b.id) || 0) || (a.createdAt || 0) - (b.createdAt || 0))
      .slice(0, 6).map((i) => ({ id: i.id, n: wears.get(i.id) || 0, days: Math.floor((now - i.createdAt) / 864e5) }));
    // swaps, per occasion
    const swapped = new Map(), outfits = [];
    for (const d of turnedDown) {
      const occasion = String(d.occasion || '').trim().toLowerCase(), rs = (d.reasons || []).map((r) => String(r).toLowerCase());
      for (const id of (d.drop || []).filter((x) => byId.has(x))) {
        const k = `${id}|${occasion}`, e = swapped.get(k) || { id, occasion, n: 0, reasons: [] };
        e.n++; rs.forEach((r) => { if (!e.reasons.includes(r)) e.reasons.push(r); }); swapped.set(k, e);
      }
      const whole = (d.whole || []).filter((x) => byId.has(x));
      if (whole.length) outfits.push({ ids: whole, occasion, reasons: rs });
    }
    const ranked = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
    // the palette they reach for, by color family (beige and brown are one): what they wear and save; before there is
    // any, what they own, since a closet is bought to taste. Favorites count double.
    const fam = new Map(), owned = new Map(), famName = new Map();
    const addFams = (m, i, n) => S.colorsOf(i).forEach((c) => { const f = S.familyOf(c); if (!f) return; bump(m, f.key, n); if (!famName.has(f.key)) famName.set(f.key, f.name); });
    for (const w of worn) [...new Set(w.ids || [])].map((id) => byId.get(id)).filter(Boolean).forEach((i) => addFams(fam, i, 1));
    for (const o of saved) [...new Set(o.ids || [])].map((id) => byId.get(id)).filter(Boolean).forEach((i) => addFams(fam, i, 1));
    for (const i of items) { if (['top', 'outerwear', 'bottom', 'skirt', 'dress'].includes(i.category)) addFams(owned, i, i.favorite ? 2 : 1); }
    const palFrom = fam.size >= 2 ? fam : owned;
    const palette = { from: palFrom === fam ? 'worn' : 'owned', families: ranked(palFrom, 4).map(([k]) => famName.get(k)) };
    const favorites = items.filter((i) => i.favorite && !i.disliked).map((i) => i.id);
    const savedLooks = saved.map((o) => ({ ids: (o.ids || []).filter((id) => byId.has(id)) })).filter((o) => o.ids.length >= 2).slice(0, 3);
    const sortedF = forms.slice().sort((a, b) => a - b), q = (p) => sortedF[Math.min(sortedF.length - 1, Math.floor(p * sortedF.length))];
    return {
      worn: worn.length, wears: total,
      mostWorn: ranked(wears, 8).filter(([, n]) => n >= 2).map(([id, n]) => ({ id, n })),
      barely,
      colors: ranked(colors, 5).map(([color, n]) => ({ color, n })),
      formality: sortedF.length ? [Math.round(q(0.25)), Math.round(q(0.75))] : null,
      pairs: ranked(pairs, 4).filter(([, n]) => n >= 2).map(([k, n]) => ({ ids: k.split('|'), n })),
      swapped: [...swapped.values()].sort((a, b) => b.n - a.n).slice(0, 6),
      sentBack: outfits.slice(0, 4),
      palette, favorites, savedLooks,
    };
  }

  /** The taste profile as a few lines for an agent's brief, with ids; '' when there is nothing to learn from yet.
   *  only: the ids the agent may use; pieces it can't use (in the wash, flagged) are left out so they don't tempt it. */
  function tasteBrief(t0, items, { only = null } = {}) {
    const ok = only ? new Set(only) : null, has = (id) => !ok || ok.has(id);
    const t = t0 && { ...t0, mostWorn: t0.mostWorn.filter((x) => has(x.id)), barely: t0.barely.filter((x) => has(x.id)), pairs: t0.pairs.filter((x) => x.ids.every(has)),
      swapped: t0.swapped.filter((x) => has(x.id)), sentBack: t0.sentBack.filter((x) => x.ids.every(has)),
      favorites: (t0.favorites || []).filter(has), savedLooks: (t0.savedLooks || []).filter((x) => x.ids.every(has)) };
    const pal = t?.palette?.families?.length ? t.palette : null;
    if (!t || (!t.mostWorn.length && !t.barely.length && !t.swapped.length && !t.sentBack.length && !t.favorites.length && !t.savedLooks.length && !pal)) return '';
    const byId = new Map(items.map((i) => [i.id, i])), nm = (id) => `${byId.get(id)?.name || id} (${id})`;
    const times = (n) => (n === 0 ? 'never' : n === 1 ? 'once' : `${n} times`), occ = (o) => o || 'one occasion';
    const lines = [
      t.mostWorn.length && `- Worn most, likely loved: ${t.mostWorn.slice(0, 5).map((x) => `${nm(x.id)} ${times(x.n)}`).join(', ')}`,
      t.barely.length && `- Owned for weeks but barely worn, likely loved less: ${t.barely.map((x) => `${nm(x.id)} ${times(x.n)} in ${x.days} days`).join(', ')}`,
      pal && `- Their palette (${pal.from === 'worn' ? 'what they wear and save' : 'what they own most'}): ${pal.families.join(', ')}. Build at least one outfit from these colors.`,
      t.favorites.length && `- Favorites they marked: ${t.favorites.slice(0, 8).map(nm).join(', ')}. Use one where it suits the occasion.`,
      t.savedLooks.length && `- Outfits they saved (looks they liked): ${t.savedLooks.map((x) => x.ids.map(nm).join(' + ')).join('; ')}`,
      t.formality && `- Usually dresses at formality ${t.formality[0] === t.formality[1] ? t.formality[0] : `${t.formality[0]} to ${t.formality[1]}`} of 5`,
      t.pairs.length && `- Often worn together: ${t.pairs.map((x) => `${x.ids.map(nm).join(' + ')} (${times(x.n)})`).join('; ')}`,
      t.swapped.length && `- Swapped out for one occasion (fine for others): ${t.swapped.map((x) => `${nm(x.id)} for ${occ(x.occasion)}${x.reasons.length ? ` (${x.reasons.join(', ')})` : ''}`).join('; ')}`,
      t.sentBack.length && `- Whole outfits sent back for one occasion: ${t.sentBack.map((x) => `${x.ids.map(nm).join(' + ')} for ${occ(x.occasion)}${x.reasons.length ? ` (${x.reasons.join(', ')})` : ''}`).join('; ')}`,
    ].filter(Boolean);
    return `Taste, counted from what the user wears, saves, and marks. Lean toward their palette, favorites, and what they wear most, use barely worn pieces only when they clearly suit the occasion better, and for a similar occasion avoid what they swapped out. The rules still come first.\n${lines.join('\n')}`;
  }

  /** Simple duplicate detector for shopping: same category, type, and main color. */
  function duplicates(candidate, items) {
    const t = (candidate.type || '').toLowerCase(), c = (candidate.colors?.[0] || '').toLowerCase();
    return items.filter((i) => i.category === candidate.category && (i.type || '').toLowerCase() === t && (i.colors?.[0] || '').toLowerCase() === c);
  }

  /** Convert Gemini's normalized [ymin,xmin,ymax,xmax] (0–1000) box into pixel crop with padding. */
  function boxToCrop(box, w, h, pad = 0.03) {
    if (!Array.isArray(box) || box.length !== 4) return null;
    let [y0, x0, y1, x1] = box.map(Number);
    if (![y0, x0, y1, x1].every(Number.isFinite)) return null;
    if (y1 < y0) [y0, y1] = [y1, y0];
    if (x1 < x0) [x0, x1] = [x1, x0];
    const px = (v, dim) => Math.max(0, Math.min(dim, (v / 1000) * dim));
    const bw = x1 - x0, bh = y1 - y0;
    const sx = px(x0 - bw * pad, w), sy = px(y0 - bh * pad, h);
    const ex = px(x1 + bw * pad, w), ey = px(y1 + bh * pad, h);
    if (ex - sx < 8 || ey - sy < 8) return null;
    return { x: Math.round(sx), y: Math.round(sy), w: Math.round(ex - sx), h: Math.round(ey - sy) };
  }

  /** Turn a detection answer into croppable items. Models don't always use the key we asked for
   * (box_2d vs box/bbox), sometimes return a bare array, list the same piece twice, or list each shoe of a pair. */
  /** Today's plans from the calendar, for today's picks: events on now's local day that haven't ended, soonest first, two
   *  at most (one outfit can't cover an interview and a climbing session, so each gets its own picks). */
  function todaysPlans(events, now = new Date()) {
    const day = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, today = day(now);
    return (events || []).filter((e) => e && e.title && day(new Date(e.start)) === today && (e.allDay || new Date(e.end || e.start) > now))
      .sort((a, b) => new Date(a.start) - new Date(b.start)).slice(0, 2)
      .map((e) => ({ id: String(e.id || e.title), title: e.title, start: e.start, allDay: !!e.allDay, location: e.location || '', sample: !!e.sample,
        occasion: `${e.title}${e.location ? `, at ${e.location}` : ''}${e.notes ? ` (${e.notes})` : ''}` }));
  }
  /** The weekdays a message names ("saturday", "sat", "this weekend" isn't one), as 0 (Sunday) to 6, in order, once each. */
  function weekdaysIn(text) {
    const DAYS = [/\bsun(day)?\b/, /\bmon(day)?\b/, /\btue(s|sday)?\b/, /\bwed(nesday)?\b/, /\bthu(rs|rsday)?\b/, /\bfri(day)?\b/, /\bsat(urday)?\b/];
    const low = String(text || '').toLowerCase();
    return DAYS.map((re, d) => [low.search(re), d]).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0]).map(([, d]) => d);
  }
  // Calendar dates the user typed ("December 12 to 13", "Dec 12-14", "12/12", "the 5th of March"), as YYYY-MM-DD,
  // ranges expanded. A date more than 60 days back is read as next year's. These beat any weekday the text names.
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const localIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function explicitDates(text, now = new Date()) {
    const low = String(text || '').toLowerCase(), out = new Set();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const at = (m, d) => {
      if (!(m >= 0 && m < 12 && d >= 1 && d <= 31)) return null;
      let t = new Date(today.getFullYear(), m, d);
      if (t.getMonth() !== m) return null;
      if (t - today < -60 * 864e5) t = new Date(today.getFullYear() + 1, m, d);
      return t;
    };
    const add = (a, b) => { if (!a) return; const end = b && b >= a && b - a <= 31 * 864e5 ? b : a; for (let t = new Date(a); t <= end; t.setDate(t.getDate() + 1)) out.add(localIso(t)); };
    const mon = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
    const num = '(\\d{1,2})(?:st|nd|rd|th)?\\b';
    const to = '\\s*(?:-|–|—|to|through|thru|until|till)\\s*';
    const mi = (s) => MONTHS.indexOf(s.slice(0, 3));
    // "December 12", "Dec 12 to 13", "Dec 30 - Jan 2"
    for (const m of low.matchAll(new RegExp(`\\b${mon}\\s+${num}(?:${to}(?:${mon}\\s+)?${num})?`, 'g'))) {
      const a = at(mi(m[1]), +m[2]);
      add(a, m[4] ? at(m[3] ? mi(m[3]) : mi(m[1]), +m[4]) : null);
    }
    // "12 December", "the 5th of March", "12-13 December"
    for (const m of low.matchAll(new RegExp(`\\b${num}(?:${to}${num})?\\s+(?:of\\s+)?${mon}`, 'g'))) {
      const a = at(mi(m[3]), +m[1]);
      add(a, m[2] ? at(mi(m[3]), +m[2]) : null);
    }
    // "12/12", "12/12-12/14" (month/day; a slash with a year is fine too)
    for (const m of low.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?(?:\s*(?:-|–|to|through)\s*(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?)?\b/g)) {
      add(at(+m[1] - 1, +m[2]), m[3] ? at(+m[3] - 1, +m[4]) : null);
    }
    return [...out].sort();
  }
  // A plan's days against what the user said. Typed dates win: every day must fall on one, and a weekday the user
  // names is read inside those dates ("December 12 to 13: dinner Saturday" is the 12th, the Saturday in that range).
  // With no typed dates, an event tied to a weekday must land on that weekday's date ("gym Wednesday"), and one that
  // already passed this week is left out rather than moved (the model tends to shuffle days to spread outfits).
  const WEEKDAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const FILLER = /^(this|next|on|and|the|every|until|from|by|at|for|is|in|out|night|nights|evening|morning|afternoon|day|days|late|early|all|each|both|then|also|or|but|with|to)$/;
  function weekdayProblems(days, said, now = new Date()) {
    const text = String(said || '').toLowerCase(), problems = [];
    const typed = explicitDates(said, now), dayOf = (iso) => new Date(`${iso}T12:00`).getDay();
    if (typed.length) {
      const off = [...new Set((days || []).map((d) => d.date).filter((d) => !typed.includes(d)))];
      if (off.length) problems.push(`The user asked for ${typed.join(', ')}. ${off.join(', ')} ${off.length > 1 ? 'are' : 'is'} outside those dates: plan only those dates, with their forecast.`);
    }
    const thisWeek = /\bthis week\b/.test(text), dow = now.getDay(), monIdx = (d) => (d + 6) % 7;
    const pairs = [];
    const day = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday)s?';
    for (const m of text.matchAll(new RegExp(`([a-z]{3,})\\s+(?:on\\s+)?${day}\\b`, 'g'))) pairs.push([m[1], WEEKDAY_NAMES.indexOf(m[2])]);
    for (const m of text.matchAll(new RegExp(`\\b${day}\\s+([a-z]{3,})`, 'g'))) pairs.push([m[2], WEEKDAY_NAMES.indexOf(m[1])]);
    for (const [word, wd] of pairs) {
      if (FILLER.test(word)) continue;
      const mine = (days || []).filter((d) => String(d.occasion || '').toLowerCase().includes(word));
      if (!mine.length) continue;
      const name = WEEKDAY_NAMES[wd][0].toUpperCase() + WEEKDAY_NAMES[wd].slice(1);
      if (typed.length) {
        const hits = typed.filter((d) => dayOf(d) === wd);
        if (!hits.length) continue; // the typed dates have no such weekday: the dates win, the weekday is ignored
        for (const d of mine) if (!hits.includes(d.date)) problems.push(`The user said ${word} on ${name}: within their dates that is ${hits.join(' or ')}, not ${d.date}.`);
        continue;
      }
      const passed = thisWeek && monIdx(wd) < monIdx(dow);
      const date = localIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((wd - dow + 7) % 7)));
      for (const d of mine) {
        if (passed) problems.push(`"${word}" was ${name}, which has already passed this week: leave that day out of the plan (say so in another day's why) instead of moving it to ${d.date}.`);
        else if (d.date !== date) problems.push(`The user said ${word} on ${name}: that is ${date}, not ${d.date}. Put it on ${date}.`);
      }
    }
    return [...new Set(problems)];
  }
  function detections(answer, w, h) {
    const list = Array.isArray(answer) ? answer : answer?.items || answer?.garments || answer?.detections || [];
    const boxed = list.map((x) => {
      const raw = x?.box_2d ?? x?.box2d ?? x?.box ?? x?.bbox ?? x?.bounding_box;
      return Array.isArray(raw) && raw.length === 4 && raw.every((v) => Number.isFinite(+v)) ? { ...x, box_2d: raw.map(Number) } : null;
    }).filter(Boolean);
    const area = ([y0, x0, y1, x1]) => Math.max(0, y1 - y0) * Math.max(0, x1 - x0);
    const overlap = (a, b) => { const i = area([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]); return i / Math.min(area(a), area(b) || 1); };
    const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
    const out = [];
    for (const x of boxed) {
      const twin = out.find((o) => o.category === x.category && (overlap(o.box_2d, x.box_2d) > 0.6 || (x.category === 'shoes' && (o.name || '').toLowerCase() === (x.name || '').toLowerCase())));
      if (twin) { if (x.category === 'shoes') twin.box_2d = union(twin.box_2d, x.box_2d); continue; } // a repeat, or the other shoe of the pair
      out.push({ ...x });
    }
    return out.map((x) => ({ ...x, crop: boxToCrop(x.box_2d, w, h) })).filter((x) => x.crop);
  }

  /** Tight bounds of a traced item. mask = { w, h, data } where 0 marks the selected item (MediaPipe category mask).
   * Only pixels inside the detector's box grown by `grow` count, so a touching neighbour can't leak in.
   * Returns pixel bounds in mask space plus how much of the grown box the item fills, or null if the trace looks wrong. */
  function maskBounds(mask, box, grow = 0.12) {
    if (!mask?.data || !Array.isArray(box)) return null;
    const [y0, x0, y1, x1] = box.map((v) => v / 1000);
    const gx = (x1 - x0) * grow, gy = (y1 - y0) * grow;
    const bx0 = Math.max(0, Math.floor((x0 - gx) * mask.w)), bx1 = Math.min(mask.w - 1, Math.ceil((x1 + gx) * mask.w));
    const by0 = Math.max(0, Math.floor((y0 - gy) * mask.h)), by1 = Math.min(mask.h - 1, Math.ceil((y1 + gy) * mask.h));
    let mx0 = Infinity, my0 = Infinity, mx1 = -1, my1 = -1, on = 0;
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
      if (mask.data[y * mask.w + x] !== 0) continue;
      on++; if (x < mx0) mx0 = x; if (x > mx1) mx1 = x; if (y < my0) my0 = y; if (y > my1) my1 = y;
    }
    const share = on / ((bx1 - bx0 + 1) * (by1 - by0 + 1));
    if (mx1 < 0 || share < 0.08 || share > 0.97) return null; // traced nothing, or the whole box: fall back to the box
    return { x: mx0, y: my0, w: mx1 - mx0 + 1, h: my1 - my0 + 1, share, region: { x0: bx0, y0: by0, x1: bx1, y1: by1 } };
  }

  /** Check a multi-day outfit plan from the planner agent. Code decides; the model only proposes.
   *  plan: { days: [{ date, occasion, formality?, item_ids, why }], packing_limit? }
   *  items: the whole closet; ok(item) says which pieces may be used (default: no flags).
   *  wx: { 'YYYY-MM-DD': { lo, hi, feelsLo, rain } } in °F, from the forecast the agent asked for.
   *  Outfits come only from the closet: a rule the closet can't meet (no coat, nothing dressier, one top) becomes a
   *  note for that day, never a demand to buy something.
   *  Returns { problems, valid: [day], packing: [ids], notes: { date: [text] } }. */
  // wanted: pieces the user asked to wear (namedPieces): a day that wears one gets weather notes for it, not problems
  function checkTripPlan(plan, items, wx = {}, { ok = wearable, wanted = [] } = {}) {
    const byId = new Map(items.map((i) => [i.id, i])), problems = [], valid = [], notes = {};
    const days = plan?.days || [];
    if (!days.length) return { problems: ['Plan at least one day.'], valid, packing: [], notes };
    const pool = items.filter(ok);
    const seen = new Set();
    days.forEach((d, k) => {
      const tag = `Day ${k + 1} (${d.date}${d.occasion ? `, ${d.occasion}` : ''})`;
      const key = `${d.date}|${(d.occasion || '').toLowerCase()}`;
      if (seen.has(key)) problems.push(`${tag} repeats another day and occasion.`); seen.add(key);
      const { valid: passed, violations } = validateOutfits([{ name: tag, item_ids: d.item_ids }], items, ok);
      violations.forEach((v) => problems.push(v));
      if (!passed.length) return;
      const ps = passed[0].item_ids.map((id) => byId.get(id)), w = wx[d.date];
      // the stylist's rules (seam/style.js): layers, the weather, formality, colors, patterns
      const look = S.checkLook(ps, { wx: w || null, formality: Number.isFinite(d.formality) ? d.formality : null, pool, tag, kind: d.occasion_kind || null, wanted });
      problems.push(...look.problems);
      notes[d.date] = [...(notes[d.date] || []), ...look.notes];
      if (!w && Object.keys(wx).length) problems.push(`${tag} has no forecast. Call get_forecast for that date, or pick a date inside it.`);
      valid.push({ ...d, item_ids: passed[0].item_ids });
    });
    // the same top two days in a row reads as one outfit; bottoms, shoes, and layers can repeat
    const order = valid.slice().sort((a, b) => a.date.localeCompare(b.date));
    for (let k = 1; k < order.length; k++) {
      if (order[k].date === order[k - 1].date) continue;
      const tops = (d) => d.item_ids.filter((id) => ['top', 'dress'].includes(byId.get(id)?.category)); // the real category: sizing groups outerwear with tops, but a coat can repeat
      const again = tops(order[k]).filter((id) => tops(order[k - 1]).includes(id));
      if (!again.length) continue;
      // with only one top that fits, repeating it is the closet's limit, not the plan's mistake
      const spare = pool.some((i) => ['top', 'dress'].includes(i.category) && !again.includes(i.id));
      if (spare) problems.push(`${order[k].date} repeats ${again.map((id) => byId.get(id).name).join(', ')} from the day before.`);
      else (notes[order[k].date] = notes[order[k].date] || []).push(`${again.map((id) => byId.get(id).name).join(', ')} repeats: it's the only top that fits.`);
    }
    const packing = [...new Set(valid.flatMap((d) => d.item_ids))];
    // one person wears the whole plan: menswear on one day and womenswear on another is two people's trip
    const hard = [];
    const sides = { men: [], women: [] };
    packing.forEach((id) => { const i = byId.get(id), a = i && S.audienceOf(i); if (a === 'men' || a === 'women') sides[a].push(i.name); });
    if (sides.men.length && sides.women.length) hard.push(`The plan mixes menswear (${sides.men.slice(0, 3).join(', ')}) and womenswear (${sides.women.slice(0, 3).join(', ')}) across days. It's one person's plan: keep every day to one side.`);
    problems.push(...hard);
    if (plan.packing_limit && packing.length > plan.packing_limit) problems.push(`The plan packs ${packing.length} pieces; the limit is ${plan.packing_limit}. Reuse bottoms, shoes, and layers.`);
    const shoes = packing.filter((id) => byId.get(id)?.category === 'shoes');
    if (plan.packing_limit && shoes.length > 2) problems.push(`The plan packs ${shoes.length} pairs of shoes; carry-on fits 2.`);
    return { problems, valid, packing, notes, hard };
  }

  /**
   * A plan the agent couldn't fix in three tries, fixed in code: each day that fails the check gets the swaps its problems
   * name (S.repairLook: boots for the rain, one coat instead of two), and a day no swap can save is left out with the
   * reason. What's shown then always passes the day checks (the Dec 3 eval showed 4 of 8 plans with the problems still
   * in them). Plan-wide problems that no single day causes (the packing limit) stay in problems. Returns checkTripPlan's
   * result for the repaired plan, plus repaired (dates code changed) and dropped ([{ date, occasion, why }]).
   */
  function repairTripPlan(plan, items, wx = {}, { ok = wearable, wanted = [] } = {}) {
    const byId = new Map(items.map((i) => [i.id, i])), pool = items.filter(ok), kept = [], repaired = [], dropped = [];
    for (const d of plan?.days || []) {
      const day = (x) => checkTripPlan({ days: [x] }, items, wx, { ok, wanted }).problems;
      if (!day(d).length) { kept.push(d); continue; }
      // ids that don't exist or can't be worn come off first; the swaps fill what's missing
      const ps = (d.item_ids || []).map((id) => byId.get(id)).filter((i) => i && ok(i));
      const opts = { wx: wx[d.date] || null, formality: Number.isFinite(d.formality) ? d.formality : null, pool, tag: d.date, kind: d.occasion_kind || null, wanted };
      // the swaps the problems name; then, for a problem with nothing to swap in ("two outer layers: keep one"), the
      // same with one piece taken off, fewest problems first
      // only an extra layer or an accessory comes off: never the shoes, the bottom, a dress, or the layer next to the skin
      const spare = (i) => !wanted.includes(i.id) && (i.category === 'accessory' || (['top', 'outerwear'].includes(i.category) && S.layerOf(i).layer !== 'base'));
      const tries = [ps, ...ps.filter(spare).map((x) => ps.filter((i) => i !== x))];
      let best = null;
      for (const t of tries) {
        const fixed = { ...d, item_ids: S.repairLook(t, opts, 3).pieces.map((i) => i.id) }, left = day(fixed);
        if (!best || left.length < best.left.length) best = { fixed, left };
        if (!left.length) break;
      }
      if (!best.left.length) { kept.push(best.fixed); repaired.push(d.date); } else dropped.push({ date: d.date, occasion: d.occasion || '', why: best.left[0] });
    }
    // repairs can make two days share a top: the plan-wide check runs on what's left
    return { ...checkTripPlan({ ...plan, days: kept }, items, wx, { ok, wanted }), repaired, dropped };
  }

  /**
   * Try-on order for an outfit: what goes on the avatar, one garment per step. The free try-on models dress one piece at a
   * time and each replaces what was there, so only what shows counts: the bottom, then the outermost top under any
   * jacket (the sweater, not the tee under it), then the jacket. A dress goes first. Shoes, accessories, and scent are
   * left for the page to show beside the picture. Returns [{ id, kind: upper|lower|dress, desc }].
   */
  function tryOnSteps(pieces) {
    const ps = (pieces || []).filter(Boolean), L = (i) => S.layerOf(i).layer;
    const desc = (i) => [...(i.colors || []).slice(0, 2), i.name].join(' ').replace(/\s+/g, ' ').trim();
    const step = (i, kind) => ({ id: i.id, kind, desc: desc(i) });
    const dress = ps.find((i) => i.category === 'dress'), bottom = ps.find((i) => i.category === 'bottom' || i.category === 'skirt');
    const tops = ps.filter((i) => ['top', 'outerwear'].includes(i.category));
    const outer = tops.find((i) => L(i) === 'outer');
    const inner = tops.filter((i) => L(i) !== 'outer');
    const visible = inner.find((i) => L(i) === 'mid') || inner[0];
    const out = [];
    if (dress) out.push(step(dress, 'dress'));
    else { if (bottom) out.push(step(bottom, 'lower')); if (visible) out.push(step(visible, 'upper')); }
    if (outer) out.push(step(outer, 'upper'));
    return out;
  }

  // ---------- what the user told Seamless to remember (Ask writes it, the calendar, Ask, and Daily read it) ----------
  // facts: lasting things about the user; routines: weekly ("classes Tue, Wed, Fri"); events: dated ("wedding 2027-06-14")
  const DOW_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dateOf = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(+dateOf(s));
  const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ''));
  const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f​-‏‪-‮⁠-⁩﻿]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const dayIndex = (d) => (typeof d === 'number' ? d : DOW_NAMES.findIndex((n) => n.startsWith(String(d).toLowerCase().slice(0, 3))));

  /** Memory cleaned and capped; past events (older than yesterday) dropped. */
  function cleanMemory(m = {}, today = ymd(new Date())) {
    const yesterday = ymd(new Date(+dateOf(today) - 864e5));
    const id = (x, k) => txt(x.id, 24) || `${k}${Math.random().toString(36).slice(2, 8)}`;
    const facts = (Array.isArray(m.facts) ? m.facts : []).map((f) => ({ id: id(f, 'f'), text: txt(f.text, 160), at: +f.at || Date.now() })).filter((f) => f.text).slice(-40);
    const routines = (Array.isArray(m.routines) ? m.routines : []).map((r) => ({
      id: id(r, 'r'), what: txt(r.what, 60), days: [...new Set((Array.isArray(r.days) ? r.days : []).map(dayIndex).filter((d) => d >= 0 && d <= 6))].sort(),
      ...(isTime(r.time) ? { time: r.time } : {}), ...(isTime(r.end) ? { end: r.end } : {}), ...(txt(r.place, 80) ? { place: txt(r.place, 80) } : {}),
      ...(txt(r.dress, 80) ? { dress: txt(r.dress, 80) } : {}), ...(isDate(r.until) ? { until: r.until } : {}), at: +r.at || Date.now(),
    })).filter((r) => r.what && r.days.length && !(r.until && r.until < today)).slice(-20);
    const events = (Array.isArray(m.events) ? m.events : []).map((e) => ({
      id: id(e, 'e'), what: txt(e.what, 80), date: isDate(e.date) ? e.date : '', ...(isTime(e.time) ? { time: e.time } : {}),
      ...(txt(e.place, 80) ? { place: txt(e.place, 80) } : {}), ...(txt(e.dress, 80) ? { dress: txt(e.dress, 80) } : {}), ...(txt(e.note, 160) ? { note: txt(e.note, 160) } : {}), at: +e.at || Date.now(),
    })).filter((e) => e.what && e.date && e.date >= yesterday).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 50);
    return { facts, routines, events };
  }

  /** Calendar entries (Google Calendar's shape) for every routine day and event from `from` to `to` (YYYY-MM-DD). */
  function memoryOccurrences(memory, from, to) {
    const m = cleanMemory(memory || {}, from), out = [];
    const at = (date, time) => (time ? `${date}T${time}:00` : date);
    const endOf = (date, x) => (x.time ? at(date, x.end || `${String(Math.min(23, +x.time.slice(0, 2) + 1)).padStart(2, '0')}${x.time.slice(2)}`) : date);
    const entry = (id, date, x) => ({ id, title: x.what, start: at(date, x.time), end: endOf(date, x), allDay: !x.time, location: x.place || '', notes: [x.dress, x.note].filter(Boolean).join('; '), from: 'memory' });
    m.events.filter((e) => e.date >= from && e.date <= to).forEach((e) => out.push(entry(`mem-${e.id}`, e.date, e)));
    let d = dateOf(from); const last = dateOf(to);
    for (let k = 0; d <= last && k < 400; k++, d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const day = ymd(d);
      m.routines.forEach((r) => { if (r.days.includes(d.getDay()) && !(r.until && day > r.until)) out.push(entry(`mem-${r.id}-${day}`, day, r)); });
    }
    return out.sort((a, b) => a.start.localeCompare(b.start));
  }

  /** One paragraph for an agent's prompt: what the user told Seamless before. */
  function memoryBrief(memory, today = ymd(new Date())) {
    const m = cleanMemory(memory || {}, today), days = (r) => r.days.map((d) => DOW_NAMES[d].slice(0, 3)).join(', ');
    const told = (x) => (x.at ? `, told ${new Date(x.at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}` : '');
    const parts = [];
    if (m.routines.length) parts.push(`Weekly: ${m.routines.map((r) => `${r.what} on ${days(r)}${r.time ? ` at ${r.time}` : ''}${r.place ? ` (${r.place})` : ''}${r.dress ? `, ${r.dress}` : ''}${r.until ? `, until ${r.until}` : ''}${told(r)} [id ${r.id}]`).join('; ')}.`);
    if (m.events.length) parts.push(`Coming up: ${m.events.map((e) => `${e.what} on ${e.date}${e.time ? ` at ${e.time}` : ''}${e.place ? ` in ${e.place}` : ''}${e.dress ? `, ${e.dress}` : ''}${e.note ? ` (${e.note})` : ''}${told(e)} [id ${e.id}]`).join('; ')}.`);
    if (m.facts.length) parts.push(`About them: ${m.facts.map((f) => `${f.text}${told(f)} [id ${f.id}]`).join('; ')}.`);
    return parts.join('\n');
  }

  const api = { repairTripPlan, namedPieces, cleanMemory, memoryOccurrences, memoryBrief, todaysPlans, weekdaysIn, explicitDates, weekdayProblems, fitStyle, normalizeChart, findSize, estimateBody, recommend, lengthLimits, wearable, gaugeFit, fitsYou, SIZED, saysDifferent, validateOutfits, checkRedraft, tasteProfile, tasteBrief, checkTripPlan, tryOnSteps, duplicates, boxToCrop, detections, maskBounds, groupOf, DIMS, EASE };
  root.SeamCore = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
