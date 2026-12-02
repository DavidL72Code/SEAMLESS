---
name: Seamless
description: Your closet, sized. A Depop photo grid driven by Apple controls, with Stripe precision wherever the agent shows its work.
colors:
  stripe-indigo: "#635bff"
  indigo-hover: "#544dee"
  indigo-press: "#4840d6"
  indigo-ink: "#5248e8"
  indigo-wash: "#f0efff"
  on-indigo: "#ffffff"
  paper: "#ffffff"
  photo-bed: "#f5f5f7"
  pressed-bed: "#e8e8ed"
  ink: "#1d1d1f"
  ink-muted: "#6e6e73"
  hairline: "rgba(0, 0, 0, 0.1)"
  frosted-bar: "rgba(255, 255, 255, 0.8)"
  scrim: "rgba(18, 18, 22, 0.42)"
  tape-yellow: "#f6c814"
  tape-ink: "#2a2000"
  fit-green: "#0a7a4b"
  fit-green-wash: "#e3f6ec"
  caution-amber: "#935400"
  caution-wash: "#fff2db"
  damage-red: "#d01c3f"
  damage-wash: "#ffebee"
  night: "#0b0b0d"
  night-bed: "#1c1c1f"
  night-pressed: "#2c2c30"
  night-ink: "#f5f5f7"
  night-ink-muted: "#a1a1a8"
  night-hairline: "rgba(255, 255, 255, 0.12)"
  night-indigo-ink: "#a7a2ff"
  night-indigo-wash: "rgba(99, 91, 255, 0.2)"
  night-bar: "rgba(16, 16, 19, 0.78)"
  night-scrim: "rgba(0, 0, 0, 0.6)"
  night-fit-green: "#5fd39b"
  night-fit-green-wash: "rgba(95, 211, 155, 0.14)"
  night-caution: "#f3b44f"
  night-caution-wash: "rgba(243, 180, 79, 0.14)"
  night-damage-red: "#ff7189"
  night-damage-wash: "rgba(255, 113, 137, 0.15)"
  thread-top: "#352eb3"
  thread-highlight: "#9993ff"
  thread-mid: "#6058f5"
  thread-shade: "#261f8f"
  night-thread-top: "#4a42d8"
  night-thread-highlight: "#c2beff"
  night-thread-mid: "#8a83ff"
  night-thread-shade: "#3a32b4"
typography:
  display:
    fontFamily: &sf '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI Variable Text", "Segoe UI", system-ui, Roboto, "Helvetica Neue", Arial, sans-serif'
    fontSize: "6rem"
    fontWeight: 700
    lineHeight: 0.88
    letterSpacing: "-0.04em"
    fontFeature: '"tnum"'
  wordmark:
    fontFamily: *sf
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.04em"
  headline:
    fontFamily: *sf
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title-lg:
    fontFamily: *sf
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: *sf
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.012em"
  title-md:
    fontFamily: *sf
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  lede:
    fontFamily: *sf
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.45
  body:
    fontFamily: *sf
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.006em"
    fontFeature: '"tnum"'
  button:
    fontFamily: *sf
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.01em"
  control:
    fontFamily: *sf
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.01em"
  label:
    fontFamily: *sf
    fontSize: "0.875rem"
    fontWeight: 600
  caption:
    fontFamily: *sf
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
  tag:
    fontFamily: *sf
    fontSize: "0.75rem"
    fontWeight: 600
    letterSpacing: "-0.005em"
  size-tag:
    fontFamily: *sf
    fontSize: "0.8125rem"
    fontWeight: 700
    letterSpacing: "-0.01em"
  code:
    fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace'
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1
  tab-label:
    fontFamily: *sf
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0"
rounded:
  tag: "6px"
  thumb: "10px"
  md: "12px"
  lg: "20px"
  xl: "28px"
  pill: "999px"
spacing:
  chip-gap: "8px"
  command-options: "14px"
  field-gap: "18px"
  block: "28px"
  gutter: "32px"
  gutter-phone: "16px"
  page-top: "48px"
  shelf-gap: "52px"
  column: "56px"
  run-gap: "64px"
  shelf-top: "72px"
components:
  button-primary:
    backgroundColor: "{colors.stripe-indigo}"
    textColor: "{colors.on-indigo}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.indigo-hover}"
  button-primary-active:
    backgroundColor: "{colors.indigo-press}"
  button-primary-lg:
    padding: "0 24px"
    height: "50px"
  button-secondary:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.pressed-bed}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    padding: "0 12px"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "40px"
  chip:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "36px"
  chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  segmented-track:
    backgroundColor: "{colors.photo-bed}"
    rounded: "{rounded.pill}"
    padding: "3px"
  segmented-thumb:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "36px"
  switch:
    backgroundColor: "{colors.pressed-bed}"
    rounded: "{rounded.pill}"
    width: "46px"
    height: "28px"
  switch-on:
    backgroundColor: "{colors.stripe-indigo}"
  title-tab:
    textColor: "{colors.ink}"
    typography: "{typography.headline}"
  title-tab-inactive:
    textColor: "{colors.ink-muted}"
    typography: "{typography.headline}"
  title-tab-inactive-hover:
    textColor: "{colors.ink}"
  command-bar:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    typography: "{typography.lede}"
    rounded: "{rounded.pill}"
    padding: "0 8px 0 22px"
    height: "64px"
  command-bar-focus:
    backgroundColor: "{colors.paper}"
  command-button:
    backgroundColor: "{colors.stripe-indigo}"
    textColor: "{colors.on-indigo}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "48px"
  command-option:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
    height: "40px"
  chip-file:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "40px"
  chip-file-filled:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  input:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "12px 14px"
    height: "48px"
  input-focus:
    backgroundColor: "{colors.paper}"
  photo-bed-tile:
    backgroundColor: "{colors.photo-bed}"
    rounded: "{rounded.md}"
  mini-card:
    backgroundColor: "{colors.photo-bed}"
    rounded: "{rounded.md}"
  size-tag:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.size-tag}"
    rounded: "{rounded.tag}"
    padding: "0 9px"
    height: "24px"
  mark:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.tag}"
    rounded: "{rounded.tag}"
    padding: "0 8px"
    height: "22px"
  mark-damaged:
    backgroundColor: "{colors.damage-red}"
    textColor: "#ffffff"
  mark-tailor:
    backgroundColor: "{colors.caution-wash}"
    textColor: "{colors.caution-amber}"
  avatar:
    backgroundColor: "{colors.stripe-indigo}"
    textColor: "{colors.on-indigo}"
    rounded: "{rounded.pill}"
    size: "32px"
  avatar-lg:
    size: "64px"
  profile-card:
    backgroundColor: "{colors.photo-bed}"
    rounded: "{rounded.lg}"
    padding: "18px 20px"
  settings-list:
    backgroundColor: "{colors.photo-bed}"
    rounded: "{rounded.md}"
  settings-row:
    textColor: "{colors.ink}"
    padding: "4px 8px 4px 16px"
    height: "52px"
  settings-field:
    backgroundColor: "transparent"
    padding: "10px 12px"
    height: "44px"
  settings-field-focus:
    backgroundColor: "{colors.paper}"
  plan-goal:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "14px 18px"
  example-chip:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "40px"
  day-flag:
    backgroundColor: "{colors.caution-wash}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  person-card:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "16px"
  person-card-hover:
    backgroundColor: "{colors.pressed-bed}"
  badge-sample:
    backgroundColor: "{colors.caution-wash}"
    textColor: "{colors.caution-amber}"
    typography: "{typography.tag}"
    rounded: "{rounded.tag}"
    padding: "0 8px"
    height: "22px"
  badge-you:
    backgroundColor: "{colors.indigo-wash}"
    textColor: "{colors.indigo-ink}"
  fact-cell:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    padding: "10px 14px"
  ask-panel:
    backgroundColor: "{colors.indigo-wash}"
    rounded: "{rounded.lg}"
    padding: "18px"
  finder-card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "16px"
  style-chip:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.tag}"
    padding: "0 8px"
    height: "24px"
  listing-row:
    backgroundColor: "{colors.photo-bed}"
    textColor: "{colors.ink}"
    padding: "8px 12px 8px 8px"
    height: "64px"
  listing-row-hover:
    backgroundColor: "{colors.pressed-bed}"
  listing-thumb:
    backgroundColor: "{colors.paper}"
    rounded: "8px"
    size: "48px"
  badge-ok:
    backgroundColor: "{colors.fit-green-wash}"
    textColor: "{colors.fit-green}"
    typography: "{typography.tag}"
    rounded: "{rounded.tag}"
    padding: "0 8px"
    height: "22px"
  badge-accent:
    backgroundColor: "{colors.indigo-wash}"
    textColor: "{colors.indigo-ink}"
  badge-muted:
    backgroundColor: "{colors.pressed-bed}"
    textColor: "{colors.ink-muted}"
  sheet:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.xl}"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "13px 20px"
  stitched-ring-logo:
    textColor: "{colors.ink}"
    typography: "{typography.wordmark}"
  wordmark-less:
    textColor: "{colors.indigo-ink}"
  tab-bar:
    backgroundColor: "{colors.frosted-bar}"
    typography: "{typography.tab-label}"
    height: "58px"
  tab-active:
    textColor: "{colors.indigo-ink}"
  size-verdict:
    textColor: "{colors.stripe-indigo}"
    typography: "{typography.display}"
---

# Design System: Seamless

## Overview

**Creative North Star: "The Closet Storefront"**

Your own clothes are the shop window. The closet is a Depop-style grid of square photos on soft grey beds, driven by Apple's native controls (pill buttons, segmented controls, grouped switches, frosted bars, sheets) and finished with Stripe's precision wherever the agent shows its work: visible steps, linked sources, a stated confidence, and one large indigo verdict. Light first; the system follows the OS into dark mode, and Settings > Appearance (System | Light | Dark) can force either theme through `data-theme` on `:root`.

The density is calm and premium. One accent, near-black ink, two grey tone steps, short lines of copy, and photos carry everything. Tool pages open on big title tabs (the current tool underlined by a line of real thread stitches, its sibling is plain muted text) and one hero input, then show photo shelves of the clothes the tool will use. Thread is the one mark, shared by the title tab and the logo, and it is a material rather than an ornament: there are no flat underlines, indicator bars, or decorative lines. Motion grammar: one authored moment (the size verdict rises and the tape "You" bars draw in). Everything else is quick state feedback, and views have no entrance animations.

**Key Characteristics:**
- Photos first: square tiles and mini cards on photo-bed grey (`#f5f5f7`), contained not cropped, with fit, condition, or size marks sitting on the photo.
- One accent (Stripe indigo) for doing; ink for choosing.
- Large, tight, bold system titles; sentence case everywhere, with no uppercase labels.
- One short line per blurb.
- Flat at rest (tone steps and 0.5px hairlines); shadows only on things that float or move.
- Pills for everything you press or type into on a tool page, rounded rectangles for content.

## Colors

One saturated voice (Stripe indigo) on Apple's white-and-grey ground, plus status colors that only ever label a piece's fit, condition, or confidence.

### Primary
- **Stripe Indigo** (`stripe-indigo`): primary buttons ("Add clothes", every submit, the button inside the command bar), switch-on and checkbox-checked fills, avatars, the command bar's focus border and halo, drop-zone and add-card hover borders, focus rings, numbered detection boxes, agent-step connectors (at 35%), and the verdict numerals (the size label in Find my size, the outfit count in Before you buy, the owned count in Match a look). White on indigo is 4.70:1.
- **Indigo Hover / Press** (`indigo-hover`, `indigo-press`): primary button hover and active. These are the only darker steps.
- **Indigo Ink** (`indigo-ink`; dark `night-indigo-ink`): indigo when it is text, as in the "less" in the wordmark, the "Likely ID" chip, the "You", "Other colorway", and "Look-alike" badges, finder links, links, the active phone tab, the locate button, add-card hover, and medium-confidence chips. 5.36:1 on Indigo Wash; 8.67:1 for the dark value on Night.
- **Indigo Wash** (`indigo-wash`; dark `night-indigo-wash`): the tinted ground for the "ask one measurement" box, Match a look's "Nothing like it in your closet." notes, and drop-zone hover.
- **Thread** (`thread-top`, `thread-highlight`, `thread-mid`, `thread-shade`, plus night values; `--lg-t0` to `--lg-t3` on `:root`): the four stops of the logo's thread gradient, top to bottom (the highlight sits at 34%, the mid tone at 56%). Hole and shadow opacity are `--lg-hole` / `--lg-sh` (0.35 / 0.28 light, 0.55 / 0.5 dark). The title tab's stitch tile (`--thread`, a data-URI SVG on `:root`) has its own light and dark versions with the same indigo values baked in. Hardcoded indigo appears only inside these SVGs: the stitch tile, the logo's ply and end shading, and the favicon and app icon.

### Tertiary
- **Tape Yellow / Tape Ink** (`tape-yellow`, `tape-ink`): the tape-measure body and its ticks and numbers, plus the "waiting on you" trace dot that asks for that measurement. 10.1:1. It depicts a real object, so it never becomes a UI accent.

### Status
- **Fit Green** on **Fit Green Wash**: the high-confidence chip ("Confident ID" in the finder), and the "Style # matches" and "Same piece" badges, and the check on the planner's "Checked against the forecast" line.
- **Caution Amber** on **Caution Wash**: low-confidence chips ("Best guess" and "Not confirmed" in the finder), the "Sample" badge, size warnings, a watched plan's day flag and the 2px outline around that day's photos, the dot on a plan step the checker sent back, and the "Tailor" mark (dark mode uses a fixed `#3a2a10` ground for that mark).
- **Damage Red** (`damage-red`): the solid "Damaged" mark, the failed-step trace dot, danger text ("Remove"), and inline field errors, whose invalid ring is a Damage Red border with a 4px **Damage Wash** (`damage-wash` / `night-damage-wash`) halo. In dark mode the danger text lifts to `night-damage-red`, but the solid fill stays `damage-red`.

### Neutral
- **Paper** (`paper` / `night`): the page, sheets, the focused command bar, segmented thumbs, and marks.
- **Photo Bed** (`photo-bed` / `night-bed`): the grey under every photo, plus the command bar and its options, fields, chips, secondary buttons, segmented tracks, tape cards, the profile card, and grouped lists.
- **Pressed Bed** (`pressed-bed` / `night-pressed`): hover on bed-colored controls and listing rows, the "Not double-checked" badge, the switch-off track, and in dark mode the selected segmented thumb.
- **Ink** (`ink` / `night-ink`): text, the selected chip and option fill, the filled chart chip, size tags, and the toast ground.
- **Ink Muted** (`ink-muted` / `night-ink-muted`): secondary text, ledes, hints, shelf counts, captions, placeholders, and the attach menu's icons (5.07:1 on Paper, 4.66:1 on Photo Bed). It is also the sibling title tab, which turns Ink on hover.
- **Hairline** (`hairline` / `night-hairline`): 0.5px edges, 1px table rules, the command bar's hover edge, and agent-step connectors after a failed or waiting step.
- **Frosted Bar** and **Scrim**: the translucent top bar, tab bar, and sheet footer, and the dialog backdrop.

### Named Rules
**The Indigo Acts, Ink Chooses Rule.** Indigo marks actions, "on" states (switches, checkboxes), the active phone tab, and the verdict. Ink marks the chosen filter or option, as in the filter chips, the "How does it fit?" picker, and the chart chip once it holds a file (Depop). Apple segmented controls use neither: the choice is a raised paper thumb. The test: if it commits, turns something on, or reports the answer, it is indigo. If it narrows or picks among peers, it is ink.

**The Indigo Ink for Text Rule.** Raw `#635BFF` appears as text only at numeral display sizes (4rem and up; 4.19:1 on Night, which is large-text only). Smaller indigo text uses Indigo Ink. Icons may use raw indigo.

**The Tape Only Yellow Rule.** Yellow lives on the tape measure and its "your turn" dot. It is never used for buttons, highlights, or badges.

## Typography

**Display, Body, and Label Font:** the system SF stack (`-apple-system`, `SF Pro Text`), with **Inter** as the fallback where SF is missing, then Segoe UI Variable and system-ui. **Code Font:** the system monospace (`ui-monospace`, SF Mono, Menlo), for style numbers only. Inter loads non-blocking from Google Fonts (`media="print"` swap), so Apple devices never download it. Whether to self-host Inter is an open decision.

**Character:** one family doing everything, Apple-style, except style numbers, which are set in monospace so they read as codes. Weight and tight tracking create the hierarchy, not a second face. Numerals are tabular everywhere (`font-variant-numeric: tabular-nums` on body), so sizes, measurements, and counts line up.

### Hierarchy
- **Display** (700, 6rem, 0.88, -0.04em): verdict numerals only. Phones: 5rem verdict, 4.5rem outfit count; ≤380px: 4.5rem verdict. Match a look's owned count ("1 of 2") is the 4rem step (0.9 line height) over a muted "pieces in your closet".
- **Wordmark** (800, 1.75rem / 1.5rem on phones, -0.04em): "seamless" as one lowercase word, never spaced or split: "seam" in ink and "less" in Indigo Ink, for the pun (seamless, and seam less, because clothes that already fit need less tailoring). It sits 7px to the right of the stitched-ring mark (see The Stitched Ring Logo).
- **Headline** (700, 2.5rem, 1.05, -0.03em): the large view title (Closet, Add clothes) and the title tabs on tool pages (the current one underlined in thread). Phones: 2rem for view titles, 1.625rem for title tabs.
- **Title Large** (700, 1.5rem, 1.15, -0.02em): sheet titles.
- **Title Medium** (700, 1.25rem, -0.02em): shelf heads (with a muted 500-weight count) and drop-zone titles.
- **Title** (600, 1.0625rem, 1.3, -0.012em): group heads in sheets, outfit names (1.125rem), and the collapsed bar title.
- **Lede** (400, 1.0625rem / 1rem on phones, 1.45, Ink Muted): one short sentence under a view title. The command bar's input uses the same size.
- **Body** (400, 1rem, 1.5, -0.006em): running text and input values.
- **Button** (600, 0.9375rem / 1rem large, -0.01em) and **Control** (500, 0.875rem): buttons, then chips, segments, and option pills. The selected segment goes to 600. Command options and the chart chip use 0.9375rem.
- **Label** (600, 0.875rem): field labels and legends.
- **Caption** (400, 0.8125rem, 1.45): hints, tile sublines, mini-card captions (brand in 600 ink), and trace details.
- **Code** (600, 0.8125rem, monospace): the "Style ####" chip in the finder.
- **Size Tag** (700, 0.8125rem, -0.01em): the ink size tag on mini cards. **Tag** (600, 0.75rem): marks, numbered boxes, and photo captions. **Tab Label** (500, 0.6875rem, tracking 0): the phone tab bar.

### Named Rules
**The Tight Titles Rule.** Tracking tightens as size grows: -0.006em body, -0.01em controls, -0.02em to -0.03em titles, -0.04em at display and wordmark. Nothing goes tighter than -0.04em, and nothing displays larger than 6rem.

**The Sentence Case Rule.** No uppercase labels, eyebrows, or tracked-out kickers. A view opens on its large title or its title tabs.

**The Short Lines Rule.** Every blurb is one short line. Ledes are one sentence of eight words or fewer ("Sized from clothes that already fit you."). Hints and agent steps are a few words ("Finding Uniqlo's size chart", "Asking for a fix", "Checked: only pieces that fit you"). Toasts are one short sentence.

## Layout

- **Container:** `main` is max 1240px, centered, with a 32px gutter (16px on phones). The page starts 48px below the bar (20px on phones) and leaves 96px plus the tab-bar height at the bottom.
- **Navigation IA:** Ask · Closet · Saved, a people search in the bar, and Profile, with **Add clothes** as the one action. The search is a 40px Photo Bed pill with a magnifier (38px on phones, where it fills the bar beside the logo); focusing it opens People, the results page, and leaving People clears it. Profile shows you as people see you (shared pieces and outfits, Public or Private) with Settings in its head. Ask is the only place to ask for anything: there are no per-agent pages, and the agent decides what a request needs. Its answers (outfits, plans, links, a size, a look matched, a product checked, a plain reply) render under the box. Saved holds watched plans, saved outfits, and your taste. Ask is the home view once the closet has clothes, and an empty closet opens on Closet. Old links (#plan, #outfits, #inspo, #fit, #shop) open Ask. Settings is its own page (`#settings`), reached from the header gear (on phones it sits at the right of the frosted bar). Once a username is set, the gear shows a 30px indigo avatar with the user's initial.
- **View head:** the large title or title tabs, then a one-line lede (30px below title tabs, 26px on phones, clearing the thread), then 32px (24px on phones) to the content. The Closet title is followed directly by the filter chips, with no count or stats line.
- **Closet grid:** auto-fill columns of at least 196px with a 32px row gap and 16px column gap. Phones use exactly 2 columns (24px / 10px gaps).
- **Ask pattern:** the large title, then one hero command (max 780px). It opens with a 44px round + on Paper (Photo Bed once the bar takes focus) that opens a floating menu: Voice, Photo, Video, Document, Location, 44px rows on Paper (Night Bed in dark) with the float shadow. The + turns 45° to an × while it's open. An attachment sits 10px under the bar as one Photo Bed pill: a 42px thumbnail (or a document glyph), the file name in 600, its kind in Ink Muted ("Video, 4 frames"), and a remove ×. While voice listens, the bar takes a Bad edge and halo, the + becomes a pulsing stop square, and the placeholder counts ("Listening 0:04"); while Gemini writes it down, the + spins. Location, chosen from +, shows a 240px City pill with the locate button 10px under the bar. Three short example goals sit 12px beneath as 36px chips ("Dinner tonight", "Montreal weekend", "My week"; each fills in the full goal) that scroll sideways and fade at the right edge; they show only while the box is empty and before the first run. There is no lede: the title and the box say it. Once asked, the box clears and your words show as one 1.0625rem/600 line above the answer; the forecast is one muted 0.9375rem line ("Boston · Fri, Oct 16 · 45°F to 68°F · 80% rain"); the steps fold into a 36px Photo Bed pill under the answer ("5 steps · 7 s"). A run has one spinner, the ring by the status line; the Ask button only waits. A size renders on its own under the agent's answer (`#fitRun`), since it can stop to ask for a measurement. Photo shelves start 72px below the command and sit 52px apart. Once a tool runs, the shelves hide. The run area starts 64px below the command: a sticky agent trace in a 300px left column (sticky at 96px), 64px from the output. Below 1040px the run stacks, with the trace above the output (48px top, 36px below the trace).
- **Settings page:** max 680px: a profile card, then the grouped lists, 36px apart.
- **People and profiles:** People is a view head, a search command bar, then a grid of person cards 40px below (28px on phones). A profile page (`#u/name`) is a profile head, then Closet and Outfits shelves 52px apart.
- **Item editor:** a 980px sheet split photo | fields (0.9fr / 1.1fr). Below 860px it becomes one column with the photo capped at 240px. The piece sheet for someone else's shared piece uses the same split.
- **Phones (≤760px):**
  - A frosted bottom tab bar (58px plus the safe area) replaces the top nav and actions. It has four even columns: Ask, Closet, Saved, Profile. The phone bar no longer collapses the page title into itself; the search holds that space.
  - Every pressable target is at least 44px (chips, segments, option pills, command options, the chart chip, the command button, sheet close, small icon buttons).
  - The large title collapses into the 52px frosted bar on scroll: a centered 1.0625rem/600 bar title fades and rises in while the wordmark fades out.
  - Title tabs drop to 1.625rem with an 18px gap, with 20×10 stitches 14px below the text box. The logo mark shrinks to 23×28.
  - The command bar is 56px. City and the example goals still share one row.
  - Shelves use exactly 3 columns (16px / 8px gaps), start 44px below the command, and sit 36px apart.
  - The item editor becomes a bottom sheet (full width, max 94dvh, 20px top corners).
  - Filter chips become one edge-to-edge horizontal scroll row.
- **Rhythm:** 8px between chips and pills, 14px from the command bar to its options, 18px between fields in sheets, 28px between control rows and content, 52px between shelves, 64px between trace and output, 72px from the command to the shelves.

## Elevation & Depth

This is a hybrid system that stays flat at rest. Depth comes from tone steps (Paper → Photo Bed → Pressed Bed; Night → Night Bed → Night Pressed) and 0.5px hairlines. A field always sits one tone off its container: bed-grey on the page (the command bar, its options, sheet fields), paper inside the ask box. The command bar steps up to Paper when it takes focus. Real shadows appear only on layers that float above the page, on Apple's moving parts, and as the soft contact shadow under thread and the needle. The bars, sheet footer, and scrim are frosted material: `backdrop-filter: saturate(180%) blur(20px)` on the bars, 16px on the sheet footer, and 2px on the scrim.

### Shadow Vocabulary
- **Float** (`0 1px 2px rgba(0,0,0,0.05), 0 18px 48px rgba(16,16,40,0.16)`; dark: `0 0 0 0.5px rgba(255,255,255,0.1), 0 24px 60px rgba(0,0,0,0.6)`): sheets and the toast.
- **Thumb** (`0 1px 2px rgba(0,0,0,0.1), 0 0 0 0.5px rgba(0,0,0,0.04)`; dark: `0 1px 2px rgba(0,0,0,0.5), 0 0 0 0.5px rgba(255,255,255,0.08)`): the selected segmented thumb (Today | Tomorrow).
- **Knob** (`0 2px 6px rgba(0,0,0,0.18), 0 0 0 0.5px rgba(0,0,0,0.06)`): the white switch knob.
- **Hairline** (`0 0 0 0.5px` Hairline; bar edges `0 ±0.5px 0`): marks, the favorite button, outfit photo captions, the top and tab bar edges, the sheet footer, and grouped-list row separators. A hairline is a line, not elevation.
- **Thread** (a soft 0.7px shadow baked into the stitch tile; in the logo, `feDropShadow` with dy 0.45 and stdDeviation 0.4 at `--lg-sh` opacity): stitches and the needle only. It shows the thread sitting on cloth.
- **Focus halo** (`0 0 0 4px rgba(99,91,255,0.16)` on the command bar, 0.18 on sheet fields): a ring paired with an indigo border, not elevation.

### Named Rules
**The Resting Flat Rule.** Tiles, mini cards, chips, buttons, and the command bar never take a drop shadow. If an element doesn't float or slide, separate it with a tone step or a hairline.

## Shapes

Pills for everything you press or type into on a tool page, circles for single icons, and soft rectangles for content.

- **Pill** (999px): buttons, chips, the command bar and its options, the chart chip, segmented tracks and thumbs, nav links, option pills, switches, the toast, and the skip link.
- **Circle** (50%): icon buttons, the favorite button, drop-zone icon wells, and trace dots.
- **Tag** (6px): marks, size tags, confidence chips, numbered boxes, captions, and checkboxes.
- **Thumb** (10px): compact crop fields and phone tile photos.
- **Medium** (12px): photo beds (tiles and mini cards), sheet fields, warning rows, and grouped lists.
- **Large** (20px): tape cards, the ask box, outfit photo grids, the batch source photo, the Match a look and product photos, phone sheet top corners, and phone drop zones.
- **XL** (28px): desktop sheets and drop zones.
- **Dashed edges** mark places that take a file or a new piece: 2px dashed drop zones at 18% ink and 1.5px dashed add cards at 20% ink. Both turn indigo on hover. They mean "drop a file here"; they are not ornament.

**The Thread Rule.** Real thread is the only mark: shaded, with a twisted ply, tapered ends, and needle holes, drawn in SVG. The title tab and the logo share it. It underlines the tool you're on (the page's h1, plain ink text) and forms the logo's stitched ring, and nothing else uses it. The logo's needle never crosses through the ring, because that would read as a "no" sign. Sibling tools are plain Ink Muted text at the same Headline size. Don't add other decorative lines, dividers, or patterns.

## Components

### Buttons
- **Shape:** pill, 40px tall with 18px side padding. Large is 50px with 24px padding. Inside the command bar it is 48px with 22px padding (44px / 16px on phones). The icon (18px) sits 8px before the label.
- **Primary:** indigo with white text, for the one committing action per surface (Add clothes, Find my size, Build outfits, Check, Save).
- **Secondary:** a Photo Bed pill with ink text, Pressed Bed on hover. **Quiet:** transparent with 12px padding, Photo Bed on hover. **Danger:** quiet with Damage Red text.
- **States:** press scales to 0.97. Disabled is 50% opacity. Busy hides the label and spins a white ring.
- **Icon button:** a 40px circle (36px small, 44px on phones), transparent, Photo Bed on hover.

### Chips and option pills
- **Filter chips:** 36px Photo Bed pills in Control type, with optional muted counts. **Selected is an ink fill with paper text** (the count goes 65% paper). Press scales to 0.96.
- **Option pills** (the fit picker in the item editor): 38px Photo Bed pills, ink fill when chosen, Pressed Bed on hover.
- **File chips** ("Size chart photo" in Find my size, "Add a look photo" in Plan): a 40px Photo Bed pill with a muted 17px image icon and a hidden file input. It goes ink-filled with paper text once it holds a file, and the label truncates at 220px.

### Segmented controls
- **Style:** a Photo Bed pill track with 3px padding. The selected segment is a raised paper thumb (Thumb shadow, Night Pressed in dark) in ink, weight 600. It is a form input only (Today | Tomorrow in the Outfits options row), never navigation.

### Switches and checkboxes
- **Switch:** a 46×28 pill, Pressed Bed when off and **indigo when on**, with a white 24px knob (Knob shadow) that slides 18px in 0.25s. Switches live in grouped lists: Photo Bed, 12px corners, 52px rows separated by hairlines, each with an 18px muted leading icon.
- **Checkbox:** a 20px square with 6px corners and a 1.5px border at 30% ink. When checked it fills indigo and a white check scales in.

### Inputs / Fields
- **Command bar (the hero input):** a 64px Photo Bed pill (56px on phones) holding a muted leading icon, a borderless 1.0625rem input, and the indigo primary button on the right. Hover adds a hairline edge. Focus-within turns it Paper with an indigo border and a 4px halo at 16%. One per tool page.
- **Command options:** a row beneath the bar, indented 22px to line up with the input. Each option is a 40px pill field (44px on phones, 8px × 16px padding, 0.9375rem). Find my size has "or" + Brand (170px) + Category + the chart chip. Outfits has City (230px, leading pin, locate button in Indigo Ink) + Today | Tomorrow. Plan has City + the look photo chip + two example goals as 40px Photo Bed chips that fill the bar when tapped.
- **Sheet fields:** a 48px Photo Bed field with 12px corners, 12px × 14px padding, no visible border, and a hairline on hover. Labels sit above in Label type, 8px gap. Focus turns the border indigo with a 4px halo at 18%, and the field brightens to Paper.
- **Select:** any field with a custom chevron. **Global focus** for everything else is a 2px indigo outline offset 2px.

### Photo tiles
- **Style:** a square Photo Bed photo with 12px corners and `object-fit: contain` (clothes are never cropped), with the name (600, 0.9375rem) and a muted subline below (brand · size · fits well).
- **Marks** sit bottom-left on the photo: paper with a hairline for fit ("Too tight"), solid red for "Damaged", caution wash for "Tailor". Unwearable pieces dim to 65% with a slight grayscale.
- **Fit marks:** a piece whose fit isn't settled carries a paper mark: "Fit?" (fit not known), "Likely tight", "Likely loose", "Likely long", or "Likely short" (the fit check's verdict), or "Held back" (the fit agent held it for its notes). These pieces stay full strength in the closet grid, but they sit out of outfits and plans.
- **Favorite:** a 34px frosted circle top-right that appears on hover (always visible on touch). Favorited, it shows a filled indigo heart that pops to 1.28× once. Hovering the tile zooms the photo to 1.035.

### Photo shelves (signature)
- **Shelf:** a Title Medium head with a muted count, then an auto-fill grid of mini cards (at least 136px; 20px / 12px gaps; up to 15 cards). Each tool shows the clothes it will work from: Find my size has "Tops that fit" and "Pants that fit" (plus "Dresses that fit" when the closet has dresses), Plan has "Ready to plan with" and "Do these fit?", Outfits has "Ready to wear" and "Sitting out", Match a look has "Matching from", and Before you buy has "Pairs with".
- **Mini card:** a square Photo Bed photo with 12px corners and `object-fit: contain`, then a Caption line (bold ink brand + muted type, or the name). Hover zooms the photo to 1.04. A click opens the item editor.
- **Size tag:** on Find my size cards, an ink tag bottom-left (24px tall, 6px corners, 0.8125rem/700, paper text), the Depop price-tag analogue. Other pool shelves show the size the same way when a piece has one.
- **Sitting out / Do these fit?:** dimmed cards (55%, slight grayscale) with their condition or fit mark in place of the tag.
- **Add card:** a transparent dashed square with a muted plus that links to the closet (or to Add clothes when the closet is empty). Its border and plus turn indigo on hover.

### Containers
- **Ask box:** Indigo Wash, 20px corners, 22px padding, with paper fields. **Tape cards:** Photo Bed, 20px corners. **Chart details:** a stacked Photo Bed accordion with 12px outer corners and 2px gaps. No border, no shadow on any of them.

### Navigation
- **Desktop top bar:** sticky, 64px, frosted, with a hairline bottom edge. The stitched-ring logo and wordmark sit left, then the Plan / Closet / Shop / People links (pill links in muted ink, which take a Photo Bed ground on hover). The current section shows ink text, weight 600, on a Photo Bed pill. The indigo Add clothes pill and a settings icon button sit right.
- **Title tabs:** retired with the per-agent pages; the styles stay for any future sibling views. Sibling titles sit side by side as Headline titles on a shared baseline, 28px apart (18px on phones). The active one is the page's h1 in plain ink, underlined in thread. The others are plain links in Ink Muted that turn Ink on hover (0.15s). Focus shows the global ring offset 4px with 6px corners. The row never wraps; it scrolls sideways, with 6px 12px 24px padding and matching negative margins so the stitches and focus rings aren't clipped.
- **Thread underline** (`h1::after`): the `--thread` tile at 24×12, repeated with `round` so only whole stitches show, 1px past each side and 17px below the text box. Each stitch has a lens-shaped body with cylindrical shading, a diagonal ply twist, ends that darken where they sink into needle holes, and a soft 0.7px shadow. Phones: 20×10, 14px below.
- **Phone tab bar:** four tabs (Ask, Closet, Saved, Profile): 24px icons over 0.6875rem labels in muted ink. The active tab turns Indigo Ink with a 2.3 stroke. Tab bars are for navigation, not actions (Apple's HIG), so Add lives in the Closet header as its one primary pill, and in both empty states.
- **Search:** desktop keeps a 260px search field in the bar. On phones the bar holds the wordmark and a 44px search icon that opens People, where the field shows.

### The Stitched Ring Logo (signature)
- **Lockup:** an inline SVG mark (`viewBox="2.6 -0.6 25 30"`, 27×32 with a -3px 0 -1px margin; 23×28 on phones) sits 7px left of the two-tone wordmark "seamless" (Wordmark type; "seam" in ink, "less" in Indigo Ink), vertically centered in an `inline-flex` brand link. On phones the lockup fades out when the large title collapses into the bar.
- **Ring:** 7 straight stitch chords between needle holes around a circle (center 13.4, 18.6; radius 8.8). Each stitch spans 31°, they are spaced 43° apart, and they start at -22°, which leaves the ring open at the top right. Every stitch reuses one `<use>` symbol: a lens-shaped thread body with a vertical shading gradient, a 38° ply-twist pattern, ends that darken where they sink into the holes, and a soft shadow.
- **Needle:** it pops up from the last hole into the open top right of the ring, at -56°, 3 units above the cloth, 10.2 units long. It has real proportions: a rounded head that swells slightly around a slotted eye with a short groove, an even shaft, and a taper only near a sharp point. It is shaded with a 6-stop steel gradient across its width, a thin dark edge, and a specular line, and the steel is the same in both themes. The thread runs from the last hole up into the eye, with a tiny stub out the far side. The needle stays outside the ring.
- **Theme:** the SVG reads `--lg-t0` to `--lg-t3`, `--lg-hole`, and `--lg-sh` through `style` attributes, so the thread follows the theme.
- **SVG regions:** filters and masks use `userSpaceOnUse` regions. Straight stitch paths have zero-height bounding boxes and would not render inside a default object-bounding-box filter region.
- **App icons:** the favicon and the 180px `apple-touch-icon.png` are the same mark in white thread, centered on an indigo (`#635BFF`) rounded tile.

### Settings page
Apple-style grouped settings that save as you change them, with no Save button.
- **Profile card:** Photo Bed, 20px corners, 18px × 20px padding. It holds a 64px indigo avatar (the user's initial in white 1.625rem/700, or a shirt icon), the @username in Title Medium, and the email (or "Saved on this device only") in muted 0.875rem.
- **Groups:** a Title-type head (1.0625rem/600), 10px above its list. Lists are Photo Bed with 12px corners and 52px rows separated by hairlines. Each row has its label on the left (min 120px, free to shrink on phones) and its control right-aligned: a transparent 44px field with right-aligned text that turns Paper on focus, a right-aligned select, or a segmented control pushed to the right edge. The groups are Profile (Username, Profile: Private | Public, Email, then a one-line sharing status hint), Appearance (Theme: System | Light | Dark), Language (10 languages, with a hint), Sizing (I usually shop, Units), and AI (Gemini key, Model).
- **Errors:** a bad email shows an inline Damage Red error under its group, the field takes the invalid ring, and the value isn't saved. A missing key opens `#settings` and focuses the key field.
- **Theme:** stored as `seam_theme`. An inline head script sets `data-theme` before first paint. System follows the OS live, and the `theme-color` meta tags update (`#ffffff` / `#0b0b0d`).
- **Language:** stored as `seam_lang`. It sets `<html lang>` and date formatting, and AI-written text comes back in that language. Known limitation: the UI chrome is not translated.
- **Avatar:** an indigo circle with the user's initial in white 700 (32px; 30px in the header gear; 64px in the profile card).

### Sheets and toast
- **Sheets:** Paper, 28px corners, Float shadow, over a frosted Scrim. A sheet rises 12px and scales from 0.985 to 1 over 0.28s (`--ease-sheet`), and leaves the same way over 0.2s (`--ease-exit`): CSS transitions on `display` and `overlay`, so the top layer stays until the exit has played. On phones it slides up from the bottom over 0.34s and down over 0.22s. The header has the title plus a 34px Photo Bed close circle (44px on phones). A frosted sticky footer holds Remove (quiet danger) on the left and Cancel / Save on the right.
- **Toast:** an ink pill with paper text and the Float shadow, centered above the tab bar, as wide as its text. It rises 12px over 0.3s and dismisses itself after 4.5s. It can carry one action, a 32px pill on the right ("Undo", "Into the laundry"), and then stays 6s.

### Agent trace (signature)
A vertical step list (max 68ch) of what the agent is doing. On a tool page it is the sticky left column of the run. In the piece sheet it runs inside the ask panel, above the finder result. Each step has a 22px dot: a spinning indigo ring while active, a solid indigo dot with a white check when done, red with a white × on failure, and Tape Yellow with an ink dot when it is waiting on the user. Solid 2px rounded connectors at 35% indigo draw down between dots (0.45s) once a step completes, and turn Hairline grey after a failed or waiting step. A plan step the checker sent back gets an amber dot with a white center. Details sit beneath in muted Caption type, and sources are always linked.
- **Specialists:** a specialist agent's steps nest under the planner's call to it, as a small caption ("Fit agent", "Look agent"; 0.75rem/600, muted) over a smaller trace (16px dots, 0.875rem text, 10px between steps). The live status line names it too ("Fit agent: <step>").

### Size verdict and tape (signature)
- **Verdict:** a muted "brand + product" line, then the size label in Display indigo, with a side column holding the confidence chip (tag shape, dot + text: green high, indigo medium, amber low), the alternate size, and amber warning rows.
- **Other numerals:** Before you buy shows the 6rem indigo outfit count over a lede ("outfits with what you own"), with the verdict as a separate muted hint line. Match a look shows the 4rem owned count.
- **Match a look pieces:** each piece lists its closest owned matches (112px contained photos with captions) or one Indigo Wash note, "Nothing like it in your closet.", with no icon and no shopping hint.
- **Tape measure:** per dimension, an SVG Tape Yellow tape with Tape Ink ticks. Size bands run above it in Paper (Night Pressed in dark), with the best band in indigo with white text. An ink "You" bar and label sit below.

**The One Moment Rule.** The only authored motion in the product is this one. The verdict label rises from 10px with a fade (0.45s), and each "You" bar draws from scaleX 0 to 1 (0.5s, staggered 0.1s, starting at 0.2s). Everything else is state feedback at 0.15 to 0.25s on `cubic-bezier(0.22, 1, 0.36, 1)`: presses scale, switches slide, sheets present, steps fade in at 0.2s, and saved crops hand off to closet tiles. Under `prefers-reduced-motion` all of it collapses to an instant change, except spinners, which slow to 1.6s.

### Item editor fields
- **Where it's from:** an optional field under Notes ("Uniqlo, thrifted, a gift"), shared as a fact.
- **Label fields:** the item editor's Label section pairs Brand with Size on tag, Fit name with Fabric, and the optional Style number ("On the inner tag") with Product link (a URL field).
- **Hide from my profile:** a switch with a lock icon in the Condition grouped list. A hidden piece is never published.

### Ask (signature)
The Ask view: tell the agent what you need, and it works out how.
- **Form:** the hero command bar ("Date tonight, a weekend away, or paste a link", "Ask"), then the options row (City with locate, "Add a photo", three example goals).
- **While it works:** a Photo Bed goal card (20px corners; a muted "Goal" or "You" label over the goal in 1.0625rem/600), then one 28px spinning indigo ring beside a single status line that updates in place ("Fit agent: <step>", "and 2 more"). The line shows the step still running: of steps started together, the first, which the others wait on ("Sizing agent: Reading the product page", then "Comparing every size"). Under it, a muted 0.8125rem line counts seconds once a step passes 5 s and carries Gemini's retry notices ("Gemini is busy, trying again") in place of a toast. When a run starts below the Ask box, the page scrolls it into view. The full trace waits in a collapsed "agent log" disclosure below.
- **Result:** a muted line with a green check ("Checked against the forecast in …"), an optional question (1.0625rem/600 with an Indigo Ink chat icon) with answer chips, the day cards, then the "Pack" shelf. Under the shelf, a hint counts what sat out ("N pieces sat out until you mark their fit."). Then come a primary "Save and watch this plan", a pill reply field ("Steer the agent: dressier Friday, fewer pieces") with Send, and the footer hint "Only clothes you own that fit."
- **Day card:** the day (1.125rem) with the occasion right-aligned and muted, a weather line, the outfit's photo grid (as on outfit cards), and the why line. A day the closet can't fully meet carries a one-line note.
- **Watched plans:** "Plans the agent is watching" sits first on Saved. Each plan is a hairline-topped section with its title (1.25rem), a "checked N min ago" hint, and Remove, and each day adds "Wore it". When the forecast breaks a day, its photos get a 2px amber outline, an amber-wash flag line with an alert icon explains why, and a primary "Re-plan this day" proposes a swap ("Swap it in" or "Keep mine").
- **Idle:** "Ready to wear", then "Do these fit?". Watched plans live on Saved.
- **Reply:** a plain answer renders as 1rem paragraphs (1.55 line height, max 640px), no card chrome.

**The Own-It Rule.** Outfits come only from clothes you own that fit. Never suggest buying a piece to complete an outfit; when the closet can't meet a need, say so in one line on that day.

### Saved outfits
- **Outfit board (signature):** every outfit (cards, plan days, saved outfits, profiles) is a flat lay on one light surface (#efeee9 in both themes, like clothes laid on a floor). Cut-out photos float on it with a soft drop shadow: what's worn on top across the top row, outermost first; the bottom (wider) and the shoes (smaller, sitting low) below. No captions over the clothes; the names follow the story in 0.75rem muted text. The card's actions sit on one line at the bottom, so cards in a row line up.
- **Palette:** under an outfit card's name, the outfit's colors as overlapping 14px dots (garment tones from `style.js`, each ringed in the page color), then the palette's name in 0.8125rem/500 muted ("Neutrals", "Rust accent"). A note the closet can't fix ("nothing longer fits") sits under the why line as a hint.
- **Save:** each outfit card has a secondary "Save" button with a bookmark icon beside "Wearing this". Once tapped it reads "Saved" with a check and disables, and a one-line toast confirms.
- **Shelf:** Saved shows a "Saved outfits" shelf (Title Medium head with a count) after watched plans. It shows saved outfits whose pieces are still in the closet, in an auto-fill grid (at least 150px; 16px / 12px gaps). Each card is a 2×2 grid of contained photos on Photo Bed (4px gaps, 12px outer corners), then the name in 600 0.875rem with a small remove button. Up to 100 are kept on the device.

### Laundry basket
- **Entry:** the Closet title row carries a quiet "Select" pill and a secondary "Laundry" pill with an ink count badge. In Select mode tiles show a check circle top-left (indigo when picked, with a 2px indigo outline on the photo) and a click picks instead of opening; the heart hides. A frosted floating bar (pill, Float shadow, above the tab bar) reads "N selected" with Cancel and the primary "Into the laundry".
- **Sheet:** "Laundry" with one hint line ("Tap what came out clean."), a grid of contained photo cards that pick the same way, and a sticky footer: "Clean N" (secondary, disabled until something is picked) and "Clean all" (primary).
- **Marks:** a piece in the wash carries an "In the wash" paper mark with the washer icon and dims like any piece sitting out. After "Wearing this" or "Wore it", a quiet "Into the laundry" button appears beside "Logged".

### Change an outfit
- **Entry:** a quiet "Change" button (refresh icon) on every outfit card and plan day card.
- **What it can do:** "Tap what to change, or just say why." Tapped pieces leave (dropped or swapped); with only a reason, the stylist takes a piece off, adds one, or swaps one. The button reads "Change N", "Fix it", or "New outfit". The result line says what happened: "Took off …", "Added …", or "Swapped … for …".
- **Mode:** the card's buttons give way to a panel: "Tap what to swap." over the photos (each shows an empty circle; a tapped one fills ink with a paper ×, its photo fades and its caption strikes through), reason chips (option pills, ink when chosen: Too dressy, Too casual, Too warm, Too cold, Colors clash, Not me; they wrap on phones), an "Anything else?" pill field, then the primary button ("New outfit", or "Swap N" once pieces are tapped) and Cancel. While it works, the button spins and one status line says what's happening ("Trying each change against the rules", "Stylist agent: choosing from 6 changes that pass", "Checking the change"), with the same seconds and retry notices.
- **Result:** the card redraws in place with an Indigo Ink line and refresh icon: "Swapped X for Y".

### Your taste
- On Saved, after saved outfits, shown once there is a wear history: "Your taste", then color swatches (Photo Bed pills with a 20px garment-colored dot; garment tones, not CSS primaries), a "Worn most" shelf with ink "N×" tags, "Often together" pairs (two photos joined by a muted plus on a Photo Bed card), and a dimmed "Barely worn" shelf tagged "Never" or "Once". Sub-heads are 0.9375rem/600 muted.

### People page
- **Search:** the hero command bar with a leading search icon and no button ("Search people, brands, or pieces"). Results refresh 250ms after typing stops.
- **Person card:** a Photo Bed link with 20px corners and 16px padding, in an auto-fill grid (at least 260px, 16px gaps; one column on phones). A head row holds a 32px indigo avatar, the bold @username, and its badges. Below it sit 4 square preview photos (contained on Paper, 10px corners, 6px gaps) and a muted one-line sub: the pieces that matched the search, or the brands. Hover turns it Pressed Bed, and press scales to 0.99.
- **Badges** (22px, Tag type): "Sample" (Caution Wash with Caution Amber) marks a demo closet that ships with the app, and "You" (Indigo Wash with Indigo Ink) marks your own published profile.
- **Empty:** one muted line ("No one has shared a closet yet." or "No shared closets match …").

### Profile page
- **Head:** a 64px avatar beside the @username h1 (18px gap, 40px above the body; 28px on phones), with a muted sub row holding the badges and bio.
- **Body:** a "Closet" shelf of mini cards with ink size tags and an "Outfits" shelf of outfit cards, 52px apart, each with a Title Medium head and a count. An empty shelf is one muted line. Tapping a piece or an outfit photo opens the piece sheet.

**The Private by Default Rule.** Profiles stay private until the user picks Public in Settings, and the email is never shared. Hidden pieces, and saved outfits that use them, never leave the device.

### Piece sheet
- **Layout:** the item editor's split (photo | fields) with the title and close circle on top and no footer.
- **Facts:** Brand, Size, Where it's from, Style number, Colors, Owner, and Product link, in a grid of Photo Bed cells (at least 140px; 2px gaps; 12px outer corners). Each cell has a muted 0.75rem/600 term over a 600 value, and the product link shows its host name as a link.
- **Ask panel:** Indigo Wash, 20px corners, 18px padding, 12px gaps. A Title head ("Ask about this piece") with an 18px Indigo Ink chat icon sits over three suggestion chips on Paper ("Where can I buy this?", "What goes with it?", "Something similar for less?") and a 44px question field with an indigo Ask button. While it works, the chips dim to 50% and the button shows its busy ring. Shopping questions run the piece finder; anything else gets a free-text answer.
- **Free-text answer:** the question in 600 weight, then a plain answer of two to four short sentences (0.9375rem), then up to 4 numbered source links (0.8125rem). A muted "Thinking…" holds the space while it waits, and errors show as one inline Damage Red line.

### Piece finder (signature)
"Where can I buy this?" and "Something similar for less?" in the piece sheet's ask panel (Indigo Wash, 20px corners, 18px padding) run the trace first, then render a finder result card below it.
- **Finder result card:** Paper, 12px corners, 16px padding (14px under 560px), 14px between parts. In order: the product name (1.0625rem, brand in bold); a meta row (0.8125rem, muted) holding the "Style ####" chip, the colorway, and the confidence chip; one evidence hint (only once verified); up to 8 listing rows; a "Couldn't open to compare" line of host links; and a "Search for “…”" line linking eBay, Poshmark, Depop, Grailed, and Mercari. Both link lines are 0.8125rem muted text with Indigo Ink 600 links that underline on hover. With no listings, a single muted line takes the list's place. Without the dev server, a hint says link checks need it.
- **Style chip:** a 24px Photo Bed chip with 6px corners, a 13px tag icon, and the number in Code type.
- **Confidence chip:** the same tag-shaped chip with a dot used in the size verdict. "Confident ID" (green), "Likely ID" (indigo), and "Best guess" (amber) follow the model's confidence and show only once a listing is verified as the piece. Otherwise the chip says "Not confirmed", in amber.
- **Listing row:** a link row with a 48px thumbnail (44px under 560px), a two-line clamped title (0.875rem/600), and a muted "store · price" line, with its badge right-aligned. Under 560px the badge moves under the title. Rows are Photo Bed, 64px tall, separated by 2px Paper gaps inside one 12px-corner group. Hover turns a row Pressed Bed (0.15s), and focus draws an inset 2px indigo ring. The thumbnail is the store's photo, contained and never cropped, on a Paper tile with 8px corners, with a muted bag icon behind it that shows if the photo fails.
- **Badges** (22px, 6px corners, Tag type): green for "Style # matches" and "Same piece", indigo for "Other colorway" and "Look-alike", and muted (Pressed Bed with Ink Muted) for "Not double-checked". Rows sort Style # matches, Same piece, Not double-checked, Other colorway, Look-alike, cheapest first within each kind when looking for something similar.

**The Real Listing Rule.** Never link a homepage, category page, or search page as a place to buy a piece; search links are labeled as searches.

**The Two Looks Rule.** A listing is called the same piece only after its photo passes the comparison and a closer second look.

**The Proven Style Number Rule.** Show a style number only when it's on the owner's label or on a page whose photo matches the piece.

**The Honest Empty Rule.** When nothing passes, say so in one line and offer search links; don't fill the space with guesses.

**The Visible Steps Rule.** Steps run in the trace list above the result, one short line each.

## Do's and Don'ts

### Do:
- **Do** give each surface one indigo primary action, and make it the thing that commits.
- **Do** mark a chosen filter or option with an ink fill and paper text, never indigo.
- **Do** put every garment photo on Photo Bed at `object-fit: contain`, square, 12px corners.
- **Do** open each tool page with title tabs, one hero command bar, and photo shelves of the clothes the tool will use.
- **Do** separate resting surfaces with a tone step or a 0.5px hairline, and sit fields one tone off their container.
- **Do** keep every pressable target at 44px or more on phones, and use the bottom tab bar, the collapsing large title, and bottom sheets there.
- **Do** show agent work as a trace with linked sources and a plainly stated confidence.
- **Do** write every blurb as one short line: ledes of eight words or fewer, hints and steps of a few words, toasts of one short sentence.
- **Do** write sentence case, with tracking from -0.006em (body) to -0.04em (display).

### Don't:
- **Don't** use Tape Yellow anywhere except the tape measure and its "waiting on you" dot.
- **Don't** put drop shadows on tiles, mini cards, chips, buttons, or the command bar. Shadows belong to sheets, the toast, the segmented thumb, the switch knob, and the soft contact shadow under thread and the needle.
- **Don't** set indigo text below 4rem in raw `#635BFF`; use Indigo Ink.
- **Don't** write multi-sentence ledes, hints, agent steps, or toasts.
- **Don't** add entrance animations to views or grids, or a second authored moment alongside the verdict.
- **Don't** track tighter than -0.04em or set display type above 6rem.
- **Don't** add uppercase eyebrows, kickers, or a stats line under the Closet title.
- **Don't** mark the current tab with a flat dashed line or plain underline; thread stitches are the only mark.
- **Don't** separate the needle from its ring, or use it as a standalone decorative icon elsewhere.


### UI pass (Oct 16, 2026)
Four reviews (Impeccable; Taste Skill with UI/UX Pro Max; an Apple HIG benchmark with Depop, Pinterest, Airbnb, Linear, Stripe, and closet apps; 21st.dev templates) agreed on the changes below. The palette and the logo stayed.
- **Outfit card:** the flat lay, then the name with its color dots (no palette word), one short reason (clamped to 3 lines), and two actions: a secondary "Wear this" and a quiet "Change" (44px on phones, 40px on desktop). Save is a 36px frosted bookmark on the board's top right (44px on phones); it fills Indigo when saved, pops 1→1.2→1 over 0.3s, and a second tap takes it back out. The piece names are screen-reader captions, not a line of text. "Into the laundry" is the toast's action after "Wear this".
- **Closet header:** Select (quiet) shows only with pieces; Laundry only when something is in the wash; Add is the primary. Tiles show brand and size, and fit only as a mark when it's a problem. On touch, hearts show only on favorites; the sheet still has the switch. On phones only the selected filter shows its count.
- **Item sheet:** what changes often stays up top (name, kind, fit, condition, where it's from). Notes, Label, and Measurements sit under one "More details" disclosure: a 48px row with a chevron that turns over 0.2s. Remove is its own Damage Red row after it; the footer has Cancel and Save.
- **Saved:** an empty state with a 56px Photo Bed circle and bookmark, "Nothing saved yet", one line, and a primary "Ask for an outfit". Removing a saved outfit shows a toast with Undo.
- **Settings:** a "‹ Profile" back link above the title. On phones, Profile's Settings button is a 44px gear.
- **Segmented controls:** options share the width equally, and one raised thumb (Paper; Night Bed in dark) glides to the choice over 0.18s (`--ease`), driven by `:has(input:checked)`.
- **Motion tokens:** `--ease` (entrances and state), `--ease-sheet` (`cubic-bezier(.32,.72,0,1)`, sheets), `--ease-exit` (`cubic-bezier(.4,0,1,1)`, exits run about 30% faster). The + menu grows from the button (opacity, scale 0.96, y -4px) over 0.18s and fades out over 0.12s, with `@starting-style`. Results rise 8px and fade in once, 50ms apart. The status line rolls up 6px with a fade when it changes. Presses scale to 0.97. Hover effects apply only under `(hover: hover) and (pointer: fine)`.
- **Reduce Motion:** movement is removed, but sheets, the menu, toasts, and new results still fade (0.12s), and spinners slow to 1.6s instead of stopping.
- **Sample closet:** both empty states offer a quiet "Try a sample closet" that loads 57 sample pieces.

### Today (the daily agent's plan, Oct 17, 2026)
On Ask, under the box and above "Do these fit?", hidden during a run.
- **Off:** a Photo Bed card, 20px corners: "Plan my days", one line on what it does, and a primary "Turn on". Turning it on asks for notification permission and plans right away.
- **On:**
  - A "Today" Title with the date in Ink Muted, and a quiet "Plan again" (spins while it runs).
  - The agent's one-line brief (1.0625rem).
  - Its questions, each a Photo Bed card with answer chips and a free-text field.
  - Today's looks: a "7:00 PM · Climbing with Sam" line (600), the flat lay, the reason in Ink Muted, a note when there is one, and a Damage Red flag when a look kept a problem.
  - "Coming up": one row per later look, with a 120px flat lay and the date, event, and reason.
  - "To do": 26px open circles that mark a task done, with the reason and time beneath.
  - The steps pill, which says what woke it ("Planned this morning · 16 steps").
- **Settings → Daily plan:** a switch, the morning time, a home city, a notifications switch, and Google Calendar ("Connect", "Connected · Disconnect", or "Using a sample week").
