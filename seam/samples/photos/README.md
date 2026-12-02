# Sample photos (local testing only)

Store product photos used for the People sample profiles and the demo closet: Uniqlo, Everlane, Nike, G.H. Bass,
Thursday Boots, Taylor Stitch, Politix, Drake's, Sarah Flint, Timex, Craftd, Cuyana, and D.S. & Durga. They belong to those stores. They're here so the test closet shows real clothes
instead of drawings. Each is cut out of its studio background (WebP with transparency), the way the app's own photo
flow cuts out pieces. Don't publish them or ship them in a public build; swap in your own or openly licensed photos first.

- `maya-*`, `jordan-*`, `alex-*`: the sample profiles (scripts/make-samples.mjs).
- `demo-*` and `closet-*`: the demo closet's 96 pieces (39 added Nov 22 by scripts/closet-expand.mjs from scripts/closet-expand.json: suits, ties, dress shoes, coats, puffers, watches, jewelry, fragrance), loaded into the browser's closet for testing. `closet.json` lists the `closet-*` pieces with their names, colors, formality, warmth, and fit.
