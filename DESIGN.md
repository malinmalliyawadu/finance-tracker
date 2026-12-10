---
name: Ledger
description: What I actually spend, after the money that only looks like spending.
colors:
  ground: "#0c0d0d"
  surface: "#121413"
  surface-2: "#171a19"
  surface-3: "#1e2220"
  hairline: "#1f2221"
  hairline-strong: "#2b302d"
  hairline-hover: "#3a403c"
  ink: "#ecefed"
  ink-2: "#bcc3bf"
  muted: "#8f9692"
  faint: "#7b827e"
  mint: "#9be3c0"
  mint-hover: "#b6edd2"
  on-mint: "#06140e"
  sky: "#6fb6ff"
  amber: "#f0b45a"
  coral: "#ff8f80"
  spent: "#6f7d76"
  put: "#3f8f6e"
  terrain-1: "#132a20"
  terrain-2: "#173528"
  terrain-3: "#1b4031"
  terrain-4: "#1f4a39"
  terrain-5: "#22513f"
typography:
  display:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "clamp(44px, 4.6vw, 64px)"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "40px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.035em"
    fontFeature: "tnum"
  headline-sm:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
  figure:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-0.015em"
  title-sm:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 500
    lineHeight: 1.5
    fontFeature: "tnum"
  caption:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: "tnum"
rounded:
  hair: "2px"
  xs: "4px"
  tag: "5px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  dialog: "14px"
  sheet: "16px"
  pill: "999px"
spacing:
  xxs: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  card: "18px 20px"
  card-phone: "16px"
  page: "18px 32px 72px"
components:
  button-primary:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.on-mint}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "32px"
  button-primary-hover:
    backgroundColor: "{colors.mint-hover}"
    textColor: "{colors.on-mint}"
  button-secondary:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "32px"
  button-secondary-hover:
    backgroundColor: "{colors.surface-3}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "32px"
  button-ghost-hover:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
  input:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "32px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "{spacing.card}"
  rail-link:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "32px"
  rail-link-active:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
  segmented-item-active:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "28px"
  tag:
    rounded: "{rounded.tag}"
    padding: "0 7px"
    height: "20px"
  chip-filter:
    textColor: "{colors.mint}"
    rounded: "{rounded.pill}"
    padding: "0 8px 0 10px"
    height: "28px"
  tooltip:
    backgroundColor: "#1a1d1c"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 11px 9px"
  command-menu:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.dialog}"
    width: "min(560px, calc(100vw - 24px))"
---

# Design System: Ledger

## Overview

**Creative North Star: "The Survey Sheet at Night"**

Ledger is a topographic survey read under a desk lamp: a near-black ground with a faint green cast, panels one step up from it, and hairlines rather than shadows to separate them. The one place the page is beautiful on purpose is the terrain on the Overview, where getting ahead is drawn as elevation in hypsometric greens. Everything around it is quiet, dense and exact, at the precision of a developer tool (Linear, Vercel's dashboard).

Colour is reserved for meaning, and each hue means one thing everywhere. Money that is gone is a sage grey, money kept is green, money in is sky, attention is amber, and only a broken thing is coral. Explanation is cut back to labels: how a chart works lives behind an info mark, and each section is allowed at most one short sentence that reads its numbers.

The system is dark only, one typeface, tabular figures everywhere, and no decoration that does not carry data.

**Key Characteristics:**
- Dark only: near-black ground (#0c0d0d), surfaces in three small steps, 1px hairlines.
- One hue, one meaning: mint ahead, sky in, amber attention, coral broken.
- Hatching is a meaning, not a texture: money that does not count, or money drawn from cash.
- Manrope throughout, 400 to 700, tabular figures globally, negative tracking that tightens with size.
- Flat panels; shadows only on things that float.
- Rows align across a section through shared columns (subgrid).
- Prose behind info marks; one interpreting line per section.

## Colors

A green-cast charcoal ground with a sage-to-mint money scale and three signal hues, each held to a single job.

### Primary
- **Survey Mint** (`mint`): the one accent. Ahead, kept, left over, positive deltas, the selected thing (active nav icon, active chart tick, the terrain's crest line, current-period pill), the primary button fill, focus rings and text selection at reduced strength. Hover lifts it to **Pale Mint** (`mint-hover`). Text on a mint fill is **Forest Ink** (`on-mint`).

### Secondary
- **Inflow Sky** (`sky`): money coming in, and nothing else. Income amounts in tables, and the hairline frame drawn around the part of the period bar that income covers.

### Tertiary
- **Lamp Amber** (`amber`): attention. Solid when over a limit; half strength (mixed 55% into `surface-3`), hollow, or outlined when ahead of pace; amber text when behind or short; amber hatch for money drawn from cash or spent past income. Rail and tab counts are amber because every count is something waiting on the owner.
- **Fault Coral** (`coral`): errors only. A reconciliation that does not balance, a failed sync, a form error, the delete affordance on hover. Never a spending state.

### Money scale
- **Spent Sage** (`spent`): living costs, money that is gone. The ordinary fill of every bar that measures spending, including within-limit budget bars.
- **Put-Away Green** (`put`): money moved into savings or investing. Capital categories, the put-away segment of the period bar.
- **Terrain Greens** (`terrain-1` to `terrain-5`): the deep greens of the contour chart's key swatch, the brand mark tile and the sign-in page's ground glow. The chart itself steps through a finer ten-tint hypsometric ramp from #0f1f19 to #387c60, one tint per contour interval, with a dark rust (#2a1714) for ground below zero.

### Neutral
- **Night Ground** (`ground`): the page, inputs, the phone top bar and tab bar.
- **Panel** (`surface`): cards, the rail search, the period switch.
- **Raised Panel** (`surface-2`): hover rows, the active nav item, secondary buttons, menus, the command menu.
- **Well** (`surface-3`): empty bar tracks, active segmented items, menu-item hover.
- **Hairline** (`hairline`) and **Strong Hairline** (`hairline-strong`): card borders and row dividers; control borders, axis baselines and total rows. **Hover Hairline** (`hairline-hover`) is the control border on hover.
- **Ink** (`ink`), **Soft Ink** (`ink-2`), **Muted** (`muted`), **Faint** (`faint`): primary text and figures; secondary values; labels and meta; table headers, axis ticks, placeholders and the quietest notes.

### Named Rules
**The One Meaning Rule.** Each hue means one thing on every screen. If a new state needs colour, it borrows the hue whose meaning it shares or it stays grey.

**The Amber Ladder Rule.** Attention escalates within one hue, never across hues: solid amber is over a limit; half-strength, hollow or outlined amber is ahead of pace; amber hatching is money drawn from cash. Coral is not the next step up.

**The Coral Is Broken Rule.** Coral appears only when something is wrong with the books or the machinery: reconciliation failure, sync failure, form errors. Overspending is amber.

**The Quiet Within Rule.** A bar inside its limit stays Spent Sage. Only the two states worth acting on (ahead of pace, over) take a colour of their own.

**The Hatch Rule.** Diagonal hatching (135 degrees) means money that does not count or money drawn from cash: grey hatch for movement excluded from spending in the sieve, amber hatch for put-away above the terrain's crest and for spending past income on the period bar. Never use hatching as texture.

## Typography

**Display Font:** Manrope (variable 200 to 800, self-hosted, with system-ui fallback)
**Body Font:** Manrope
**Label/Mono Font:** Manrope; its tabular figures carry every column, so there is no separate monospace face. `ui-monospace` appears only for inline code.

**Character:** One geometric-humanist family doing everything, in a 400 to 700 range. Large figures tighten hard (down to -0.04em) and read as instruments; small text stays at default tracking.

### Hierarchy
- **Display** (600, clamp(44px, 4.6vw, 64px), line-height 1, -0.04em): the Overview's cumulative "ahead" figure. One per app.
- **Headline** (600, 40px, 1.1, -0.035em): the Budget page's summary figure. Siblings at 28px (-0.025em) and 26px (-0.025em) carry the budget glance and the recurring summary strip.
- **Figure** (600, 22px, 1.2, -0.02em): section-level figures: the period bar's four values, the sieve total, the sign-in heading.
- **Title** (600, 17px, -0.015em): page titles in the top bar. **Section title** (600, 14px, -0.01em) heads each card.
- **Body** (400, 13.5px, 1.5): table rows, category rows, lists, stat rows. The document base is 14px.
- **Label** (500, 12.5px to 12px): meta lines, legends, table headers (12px, faint), field labels, sub-lines in rows.
- **Caption** (500, 11px): chart axis ticks and labels, mean labels, tape annotations. Tab bar labels drop to 10.5px.

### Named Rules
**The Tabular Everywhere Rule.** `font-variant-numeric: tabular-nums` is set on the body. Every figure lines up with the one above it; never switch to proportional figures for a number.

**The Tightening Rule.** Letter-spacing tightens as size grows (-0.01em at 14px, -0.02em at 22px, -0.035em at 40px, -0.04em at display). Nothing is tracked open and nothing is uppercase.

## Layout

A fixed left rail (224px) beside a centred page column (max 1200px, padding 18px 32px 72px) that stacks cards with a 16px gap. Inside cards, two-column grids share a 16px gap; the Budget page pairs a 280 to 340px summary column with a fluid list.

Density is high and even: rows are 32px controls, 8px row padding, 9px by 12px table cells, 7 to 10px list rows divided by hairlines. Spacing steps are 2, 4, 6, 8, 10, 12, 16 and 24px, with 18px by 20px card padding (16px on a phone).

**The Shared Column Rule.** Category rows, budget rows and budget-pressure rows are subgrid children of one parent grid, so every track starts and ends at the same x whatever the figures beside it say. Name columns are `fit-content`, tracks are fluid, figures are `auto` and right-aligned. A row that measures something against a limit belongs in this grid.

**The One Line Rule.** A section shows short labels, its figures, and at most one interpreting sentence that reads the numbers (for example the hero's comparison line, the sieve's comparison). How-it-works prose lives behind the info mark beside the heading, focusable and shown on hover or tap.

Responsive behaviour:
- **1080px:** the period bar's four-figure legend goes to two columns.
- **1040px:** the hero stacks: figure, then chart, then key (left-aligned).
- **960px:** two-column grids and the budget layout collapse to one column.
- **820px container width:** the sieve moves its working beside the bands (container query on the card).
- **760px:** the rail becomes a sticky top bar (brand plus quick icon actions: search, Accounts, sign out) and the sections move to a fixed bottom tab bar, both respecting safe-area insets. Page padding drops to 14px with room for the tab bar; subgrid rows fall back to two-line name/value over track; form fields go to 16px to stop iOS zoom.
- **600px:** tables marked as stacking become two-line rows (see Components).

## Elevation & Depth

Flat by default. Depth comes from tonal steps (ground, surface, surface-2, surface-3) and 1px hairlines, never from shadows on resting panels. Shadows exist only on layers that float above the page, and as 2px knockout rings that cut a reference mark out of the bar behind it.

### Shadow Vocabulary
- **Popover** (`0 2px 6px rgb(0 0 0 / 0.35), 0 16px 40px rgb(0 0 0 / 0.45)`): the period menu. The tooltip uses the same pair with a 12px 28px outer layer.
- **Dialog** (`0 4px 12px rgb(0 0 0 / 0.4), 0 28px 70px rgb(0 0 0 / 0.55)`): the command menu panel, over a `rgb(4 5 5 / 0.62)` backdrop.
- **Sheet** (`0 24px 60px rgb(0 0 0 / 0.45)`): the sign-in card, the one resting panel that floats.
- **Knockout** (`0 0 0 2px var(--surface)`): limit and pace marks on bars, so they read against any fill.
- **Focus** (`0 0 0 3px` mint at 14%): focused inputs, with the border shifting to mint at 60%.

### Named Rules
**The Hairline Not Shadow Rule.** Cards, rows and the rail are separated by 1px hairlines. If something casts a shadow, it is floating and will go away.

## Shapes

Gently rounded, consistent corners: 8px on controls and rows, 12px on cards, callouts and menus, 14px on the command menu, 16px on the sign-in card. Tags use 5px, small inner controls 6px. Every bar, meter and track is a full pill (999px); legend swatches are 2px squares; status dots and the no-spend mark are circles. Bars measured against a limit carry a 2px ink mark for the limit and a shorter muted mark for the average.

Dashed strokes mean a reference or something not final: the put-away line, the typical-day line, the boundary of days still ahead, the still-running edge of the terrain, the sheet's contour grid. Days over the scale are drawn torn off with a zigzag top rather than clipped flat.

## Components

### Buttons
Quiet, compact, and tactile only on press.
- **Shape:** 8px corners, 32px tall (28px small, 38px on sign-in), 12px side padding, 13px 500.
- **Primary:** mint fill and border with Forest Ink text at 600; hover lifts to Pale Mint. Disabled primary drops to a well-grey surface with faint text rather than a faded mint.
- **Secondary:** raised panel with a strong hairline border; hover moves to the well and the hover hairline.
- **Ghost:** transparent, muted text; hover fills with the raised panel.
- **Press:** `scale(0.98)` on active. All state changes run 120ms ease-out.

### Tags and counts
- **Tag:** 20px tall, 5px corners, 11.5px 600. Tinted fills at 11 to 22% of their hue: alert (coral), warn (amber), living (mint), capital (put with #9ed4bb text). Ahead-of-pace is an amber outline at 35% with 500 weight; ghost is a strong hairline outline in muted.
- **Count pill:** 18px pill, amber at 14% with amber text, in the rail, the tab bar and segmented controls.

### Chips
- **Filter chip:** 28px pill, mint at 9% fill with a 25% mint border and mint text; hover deepens to 15%. Shows an active filter and clears it.

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** Panel (`surface`) on the Night Ground.
- **Shadow Strategy:** none (see Elevation).
- **Border:** 1px hairline.
- **Internal Padding:** 18px by 20px; 16px at 760px and below. Table cards drop padding and run rows edge to edge with the first and last cells inset 20px (16px on a phone).
- **Callouts:** 12px corners, a 1px border at about 30% of the hue and a 6 to 7% fill: coral for alert, amber for warn, mint for ok, with the icon in the hue and body text in Soft Ink.

### Inputs / Fields
- **Style:** 32px tall, 8px corners, Night Ground fill (a step below the card), strong hairline border, 13.5px. Selects carry a drawn chevron. Base styles sit at zero specificity so component padding always wins.
- **Hover:** border to the hover hairline.
- **Focus:** border to mint at 60% plus a 3px mint ring at 14%.
- **Error:** coral hint text under the field.
- **Inline recategorise select:** borderless until hover, Soft Ink text, 28px.

### Navigation
- **Rail:** 224px, sticky full height, hairline right edge. Brand (15px, 650) with the terrain mark tile, a search button styled as a field with a `⌘K` key hint, six 32px links in two groups, five sections then Accounts (13.5px 500, muted), and a status block at the foot (reconcile and sync state with a 6px mint or coral dot).
- **States:** hover fills with Panel and turns ink; current page fills with Raised Panel, ink text and a mint icon.
- **Phone (760px):** sticky top bar with brand and 34px quick icon buttons (search, Accounts, sign out); fixed bottom tab bar of icon-over-label tabs (10.5px), current tab in ink with a mint icon.
- **Top bar:** page title (17px) with an optional info mark, a muted meta line for facts that change what the figures mean, and the period switch on the right.
- **Period switch:** a 32px segmented control (previous, current, next) with a hairline frame; the current label opens a menu of periods, and the current period carries a mint "now" pill.
- **Segmented control:** 2px-padded track in Panel; active item fills with the well.
- **Icons:** one stroked drawing per idea on a 20px grid at 1.5px stroke, inline SVG.

### Command menu
A native dialog at 14vh from the top, 560px wide, 14px corners, Raised Panel with the dialog shadow. A 52px input row (15px), then 38px items that turn ink with a mint icon when selected. Opens on `⌘K` or `Ctrl+K`, or when anything dispatches the `ledger:command` window event (the rail search button and the phone search icon do). Enters with a 180ms rise and scale from 0.985.

### Info mark and tooltip
- **Info mark:** a 20px circular hit area holding a 15px stroked info icon in faint, ink on hover or focus, with a visually hidden label. Its tooltip holds the section's explanation in Soft Ink at 12.5px, capped at 36ch.
- **Tooltip:** fixed-position bubble (#1a1d1c) with a strong hairline border, 8px corners, the popover shadow pair, and a drawn arrow. Date line in muted 11.5px 600, value at 15px 600, optional rows under a hairline. Enters with a 140ms 4px rise.

### Contour terrain (signature)
The Overview hero: the cumulative total ahead over thirteen periods, drawn as terrain at the container's real pixel width.
- **Bands:** fine contour intervals (about twelve) filled with the ten-step hypsometric ramp, one tint lighter per interval, with mint hairline isolines at 20% inside the terrain and a dashed hairline grid outside it.
- **Crest:** a 2px mint edge, dashed at 70% for the still-running period.
- **Put away:** a light ink wash at 7% from the ground up to a dashed ink line at 55%.
- **Drawn from cash:** where put-away rises above the crest, the gap is hatched in amber at 42%.
- **Gain and loss bars:** one column per period beneath the terrain, mint at 38% for a gain and amber at 45% for a loss, solid on the active period.
- **Marker and ticks:** a ground-filled circle with a mint ring on the selected period, a dashed ink drop line, faint 11px ticks with the active tick in ink at 700. Labels are knocked out of the gridline with a surface-coloured stroke.
- **Key:** small swatches beside the figure: terrain, put away, drawn from cash, gain.

### Period bar
Income laid out as one 14px pill: living (sage), put away (green), left over (mint), separated by 2px gaps, with a sky hairline frame around the part income covers. Spending past income is hatched in amber beyond the frame. A four-column legend beneath carries the figures at 22px with a muted delta line.

### Bars against a limit
Category, budget and pressure tracks share one look: a well-grey pill track (5 to 8px), a fill in Spent Sage (Put-Away Green for capital), half-strength amber when ahead of pace, solid amber when over, a 2px ink limit mark with a knockout ring, and a muted average mark. The hit areas for the marks are 11px wide so they can be pointed at.

### Day tape
The period as daily columns topped at a typical high day rather than the tallest. Columns are a darker sage (#56625c), today in Spent Sage with an ink baseline, the active day in Soft Ink. Weekends are a 3px band on the ground, not a tinted column. A day that spent nothing hangs a 6px mint dot below the baseline with a faint mint glow above it. Days over the scale are torn off with a zigzag and labelled. Days still ahead are one shaded region behind a dashed edge, and a dashed line marks the typical day.

### Sieve
Everything that left the accounts peeled into bands on one pill bar: living costs (sage), put away (green), and excluded movement (grey hatch). Rows beneath carry a swatch, label and amount, with the result row at 600. At 820px container width the working moves beside the bands.

### Ledger tables
- **Desktop:** 13.5px rows, 9px by 12px cells, hairline dividers, faint 12px headers, right-aligned amounts with income in sky. Row hover is a barely-there ink wash at 1.8%. The delete control is hidden until the row is hovered or focused, and always visible on touch.
- **Phone stacking (600px and below):** tables that opt in become two-line rows. Each cell declares a role: `cell-main` (what it is, takes the remaining width), `cell-amount` and `cell-action` (right of the first line), `cell-sub` (details on the second line, muted 12.5px, separated by strong hairlines), `cell-fill` (the last detail, which wraps or truncates in what is left of the line), `cell-phone-hide` and `cell-hide` (dropped). A `cell-sub` may carry a `data-label` that is appended in faint as a suffix. Headers stay in the accessibility tree but leave the screen.

## Do's and Don'ts

### Do:
- **Do** give every hue exactly one job: mint ahead or selected, sky in, amber attention, coral broken.
- **Do** escalate attention within amber: half strength, hollow or outlined for ahead of pace; solid for over; hatch for drawn from cash.
- **Do** leave within-limit bars in Spent Sage (#6f7d76).
- **Do** hatch at 135 degrees only for money that does not count or money drawn from cash.
- **Do** separate panels with 1px hairlines and tonal steps, and keep shadows for floating layers.
- **Do** set every figure in Manrope with tabular figures, tightening letter-spacing as the size grows.
- **Do** put row-based comparisons (categories, budgets, pressure) in one subgrid so tracks align.
- **Do** move how-it-works prose behind an info mark and keep one interpreting line per section.
- **Do** opt new tables into the phone stacking pattern and give each cell a role.
- **Do** draw references and unfinished values dashed.

### Don't:
- **Don't** use coral for overspending or pace; coral is for errors only.
- **Don't** colour a within-limit or ordinary state; only states worth acting on take colour.
- **Don't** add drop shadows to cards, rows or the rail.
- **Don't** introduce a second typeface or proportional figures for numbers.
- **Don't** add uppercase labels, eyebrows or kickers above headings.
- **Don't** put explanatory paragraphs under section headings.
- **Don't** add a light theme; the system is dark only.
- **Don't** use hatching, dashes or gradients as decoration.
