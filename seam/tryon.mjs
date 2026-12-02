// Seamless try-on engine: puts one closet piece at a time on the user's avatar with free virtual try-on models hosted on
// Hugging Face Spaces (no key, no billing). The same module runs in the browser (a deployed site calls the Spaces
// straight from each visitor's browser, on that visitor's own free GPU quota) and in Node (scripts/tryon.mjs). The
// caller hands in the Gradio client's connect and handle_file, so nothing here imports a platform.
// A stand-in avatar comes from Pollinations (free text-to-image) for people who'd rather not use a photo.

// each kind, its Spaces in order: IDM-VTON is the best at tops; OOTDiffusion does bottoms and dresses (and tops, as the
// fallback). Both want a 3:4 picture of a full body with the head and feet in view, and a 3:4 product shot of the piece.
export const SPACES = {
  upper: [
    { space: 'yisol/IDM-VTON', run: (app, person, garm, desc) => app.predict('/tryon', [{ background: person, layers: [], composite: null }, garm, desc || 'garment', true, true, 30, 42]) },
    { space: 'levihsu/OOTDiffusion', run: (app, person, garm) => app.predict('/process_dc', [person, garm, 'Upper-body', 1, 20, 2, 42]) },
  ],
  lower: [{ space: 'levihsu/OOTDiffusion', run: (app, person, garm) => app.predict('/process_dc', [person, garm, 'Lower-body', 1, 20, 2, 42]) }],
  dress: [{ space: 'levihsu/OOTDiffusion', run: (app, person, garm) => app.predict('/process_dc', [person, garm, 'Dress', 1, 20, 2, 42]) }],
};
const STEP_MS = 150000;
// The whole outfit in one edit, the way Muse composes several references: FLUX.1 Kontext takes one picture, so the page
// stitches the person and the pieces into one canvas (person left, pieces right) and asks for the person dressed in them.
// Free on its Hugging Face Space (Qwen-Image-Edit-2509 takes several images, but its Space asks for more free GPU time
// than an anonymous visitor gets).
export const OUTFIT_SPACE = 'black-forest-labs/FLUX.1-Kontext-Dev';
const OUTFIT_MS = 180000;

/** The first image URL in a Gradio result, wherever the Space put it (an image, or a gallery of them). */
export function imageUrlOf(data) {
  const walk = (v) => {
    if (!v) return null;
    if (typeof v === 'string') return /^https?:\/\//.test(v) ? v : null;
    if (Array.isArray(v)) { for (const x of v) { const u = walk(x); if (u) return u; } return null; }
    if (typeof v === 'object') return walk(v.url) || walk(v.image) || walk(v.value) || null;
    return null;
  };
  return walk(data);
}

const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
function bytesToB64(buf) {
  const u = new Uint8Array(buf); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}
const toDataUrl = async (r) => `data:${r.headers.get('content-type') || 'image/png'};base64,${bytesToB64(await r.arrayBuffer())}`;
// the timer is cleared either way, so a finished try-on leaves nothing running
const withTimeout = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`${what} took too long.`)), ms); })]).finally(() => clearTimeout(t)); };

/** Why a try-on failed, in words for the user. quota: true when the free GPU time ran out (a token gets more). */
export function plainError(e) {
  const t = String(e?.message || e || '');
  if (/quota|GPU|exceeded|ZeroGPU/i.test(t)) return { text: 'the free try-on service is out of GPU time for now', quota: true };
  if (/IndexError|pose|keypoint/i.test(t)) return { text: "it couldn't find a full body in the photo (the head and feet need to be in view)" };
  return { text: t.slice(0, 160) || 'it failed' };
}

/** The stand-in avatar's picture address: a plain, full-length studio photo in a white tee and grey trousers. */
export function standInUrl({ look = 'person', seed = Math.floor(Math.random() * 1e6) } = {}) {
  const who = { man: 'young man with short hair', woman: 'young woman with hair tied back', person: 'young person with short hair' }[look] || 'young person with short hair';
  const prompt = `wide shot full length studio photo, entire person visible from head to feet with space above the head, ${who} standing straight and still, facing the camera squarely, symmetrical pose, weight on both feet, arms hanging straight down a little away from the body, plain fitted white t-shirt, slim grey trousers, white sneakers, plain light grey background, soft even light`;
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=1024&model=flux&nologo=true&seed=${seed}`;
}

/**
 * connect(space) -> a Gradio client app; handleFile(blob) -> what predict takes for a file. fetchImpl for pictures.
 * Returns { step, standIn }. step({ person, garment, kind, desc }) takes data URLs, http(s) image URLs, or Blobs.
 */
export function createTryOn({ connect, handleFile, fetchImpl = (...a) => fetch(...a) }) {
  const apps = new Map(); // one connection per Space, reused
  const app = (space) => { if (!apps.has(space)) apps.set(space, Promise.resolve(connect(space)).catch((e) => { apps.delete(space); throw e; })); return apps.get(space); };
  async function toBlob(src) {
    if (typeof Blob !== 'undefined' && src instanceof Blob) return src;
    const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(String(src || ''));
    if (m) return new Blob([b64ToBytes(m[2])], { type: m[1] });
    if (/^https?:\/\//i.test(src || '')) {
      const r = await fetchImpl(src);
      const type = r.headers.get('content-type') || '';
      if (!r.ok || !/^image\//.test(type)) throw new Error('That picture could not be loaded.');
      return new Blob([await r.arrayBuffer()], { type });
    }
    throw new Error('A picture is missing.');
  }

  /** One garment onto the person. kind: upper | lower | dress. Returns { image (data URL), space, ms }. */
  async function step({ person, garment, kind = 'upper', desc = '' }) {
    const spaces = SPACES[kind] || SPACES.upper, why = [];
    const [p, g] = await Promise.all([toBlob(person), toBlob(garment)]);
    for (const s of spaces) {
      const t0 = Date.now();
      try {
        const r = await withTimeout(s.run(await app(s.space), handleFile(p), handleFile(g), desc), STEP_MS, 'The try-on');
        const url = imageUrlOf(r?.data);
        if (!url) throw new Error('no picture came back');
        const got = await fetchImpl(url);
        if (!got.ok) throw new Error(`the picture could not be fetched (${got.status})`);
        return { image: await toDataUrl(got), space: s.space, ms: Date.now() - t0 };
      } catch (e) { why.push(plainError(e)); }
    }
    const err = new Error(`Couldn't put it on: ${[...new Set(why.map((w) => w.text))].join('; ')}.`);
    err.quota = why.some((w) => w.quota); throw err;
  }

  /** The whole outfit in one pass: canvas is the stitched picture (data URL, http(s) URL, or Blob), prompt says what to
   * put on whom. Returns { image (data URL of the whole canvas, edited), space, ms }. */
  async function outfit({ canvas, prompt, seed = 42 }) {
    const t0 = Date.now(), c = await toBlob(canvas);
    try {
      const r = await withTimeout((await app(OUTFIT_SPACE)).predict('/infer', { input_image: handleFile(c), prompt, seed, randomize_seed: false, guidance_scale: 2.5, steps: 28 }), OUTFIT_MS, 'The try-on');
      const url = imageUrlOf(r?.data);
      if (!url) throw new Error('no picture came back');
      const got = await fetchImpl(url);
      if (!got.ok) throw new Error(`the picture could not be fetched (${got.status})`);
      return { image: await toDataUrl(got), space: OUTFIT_SPACE, ms: Date.now() - t0 };
    } catch (e) { const w = plainError(e), err = new Error(`Couldn't dress the look: ${w.text}.`); err.quota = !!w.quota; throw err; }
  }

  /** A stand-in avatar as a data URL. */
  async function standIn(opts = {}) {
    const r = await fetchImpl(standInUrl(opts));
    if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error('The stand-in could not be made right now. Try again in a minute.');
    return { image: await toDataUrl(r) };
  }
  return { step, outfit, standIn };
}
