// Fixed-window rate limits for the hosted server. Keys are things a caller can't forge: an account id, an email
// address being signed in to, or one shared bucket. Client IPs are not used: behind Vercel and Render the
// X-Forwarded-For header starts with whatever the caller sent, so an IP key is free to rotate.
export function createLimiter({ now = () => Date.now(), maxKeys = 20000 } = {}) {
  const slots = new Map(); // key -> { n, until }
  /** Counts one use of `key`. Returns { ok, retryAfter } (seconds) for a limit of `max` uses per `windowMs`. */
  function hit(key, max, windowMs) {
    const t = now();
    let s = slots.get(key);
    if (!s || s.until <= t) {
      s = { n: 0, until: t + windowMs };
      slots.delete(key); // re-insert so the oldest keys are dropped first
      slots.set(key, s);
      while (slots.size > maxKeys) slots.delete(slots.keys().next().value);
    }
    if (s.n >= max) return { ok: false, retryAfter: Math.ceil((s.until - t) / 1000) };
    s.n++;
    return { ok: true, retryAfter: 0 };
  }
  return { hit, size: () => slots.size };
}

/** Sends a 429 with Retry-After. */
export function tooMany(res, retryAfter, message) {
  res.writeHead(429, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Retry-After': String(Math.max(1, retryAfter)) });
  res.end(JSON.stringify({ error: { message }, message }));
}
