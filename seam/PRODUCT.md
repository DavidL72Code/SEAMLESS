# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Students and young professionals, roughly 18 to 30, who buy much of their clothing online and get dressed under time pressure. Secondary: anyone between sizes or with a hard-to-fit body, for whom brand-to-brand size variation is a constant frustration. Hackathon judges evaluate it on a laptop or projector and on a phone.

## Product Purpose

Seamless digitizes a closet from flat-lay photos, records how each piece really fits and what condition it is in, tells you which size to buy from a new brand based on clothes that already fit you, and builds outfits that never include damaged or ill-fitting pieces. Success: fewer returns for fit, and no more putting on something you already knew didn't work.

## Positioning

Closet apps (Whering, Acloset, Stylebook, Cladwell) catalog pictures. Retail size tools (True Fit, Fit Analytics) guess from aggregate data on the store's side. Seamless enforces each item's real condition in code (flagged items are removed before the model sees the closet and checked again after), and sizes new purchases from the user's own well-fitting clothes, asking for one tape measurement only when the evidence is ambiguous.

## Operating Context

- Flows: add clothes in batches (one flat-lay photo, review crops, save), open an item to mark fit and flags and read its tag photo, check a size from a product link, build outfits for an occasion and the forecast, match an inspiration photo, and check a product against the closet before buying.
- Used at home: on a phone while getting dressed or photographing clothes on a bed or floor, and on a laptop while shopping online.
- The agent shows its steps as it works (reading the page, finding charts, choosing references) and stops to ask when it needs a measurement.

## Capabilities and Constraints

- Plain HTML, CSS, and JavaScript with no build step; static server. Motion (motion.dev) from a CDN, optional.
- Storage is IndexedDB in the browser; photos never leave the device except to Gemini with the user's own key.
- Gemini free tier for vision, OCR, URL reading, and grounded search; Open-Meteo weather; Nominatim geocoding.
- Every AI step needs a key; the closet and saved charts work without one.
- The profile (username, email) is stored on this device only. There are no accounts and no backend.
- The Gemini client falls back to the next model when a model is busy (500, 502, 503, or 504, after one 2s retry) or out of daily quota, and caps rate-limit waits at 15s.
- Units: inches or centimetres; audience: men's, women's, or both.
- Must keep tests/e2e-seam.mjs and the unit tests passing.

## Brand Commitments

- Name: Seamless. Tagline in the title: "your closet, sized".
- The name is a deliberate pun: "seamless" (easy) and "seam less" (clothes that already fit need less tailoring). The wordmark shows it as "seam" in ink plus "less" in indigo, always one lowercase word, never spaced or split.
- Internal identifiers keep the old name on purpose so existing closets keep working: the seam/ folder, the IndexedDB database 'seam', the seam_* localStorage keys, and the SeamCore / SeamDB globals.
- Visual direction pinned by the user (2026-10-14): a redesign taking inspiration from Depop, Apple, and Stripe. Accent: Stripe indigo. Light first, follows the system into dark mode. Phones get a bottom tab bar.
- The tape-measure visual in the size result stays tape yellow because it depicts a real object.
- Logo: a ring of real indigo thread stitches, left open at the top right where a steel needle pops up, set to the left of the lowercase wordmark "seamless". The favicon and app icon show the same mark in white thread, centered on an indigo rounded tile.

## Evidence on Hand

- Real data only at runtime: the user's own photos, tags, and charts found by search with linked sources.
- No users, reviews, ratings, prices, or brand partnerships exist; none may be shown or invented.
- Test fixtures (tests/fixture-flatlay.jpg, BrandA, BrandB) are synthetic.

## Product Principles

1. Your closet is the evidence: every size and outfit answer traces back to clothes you own.
2. Condition and fit are enforced, not suggested: flagged pieces, and pieces not known to fit, never reach an outfit. Outfits come only from what you own; nothing pushes you to buy.
3. Show the work: each agent step is visible, sources are linked, and confidence is stated plainly.
4. Ask once, precisely: request one measurement only when it changes the answer.
5. Photos first: clothes are recognized by sight before text.

## Accessibility & Inclusion

WCAG AA contrast in both themes, visible focus, keyboard-operable dialogs and controls, reduced motion respected, 44px touch targets on phones.
