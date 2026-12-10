---
version: 1
slug: "src-app-app-page-tsx"
primary_target: "src/app/(app)/page.tsx"
related_targets: ["src/app/(app)/layout.tsx","src/app/(app)/budget/page.tsx","src/app/(app)/transactions/page.tsx","src/app/(app)/recurring/page.tsx","src/app/(app)/accounts/page.tsx"]
---

# Ledger app shell and Overview

Scope: the whole signed-in app (shell, Overview, Spending, Budget, Recurring, Transactions, Accounts) and the sign-in page. Mode: Operate.

Audience and job: the owner, on a laptop, doing a weekly review; secondarily a phone glance. The first question every visit answers is "am I getting ahead?". Then budget pace, where it went, and what needs attention. Explanations are cut back to short labels; how-it-works text lives behind info tooltips.

IA: Overview (direction + this period + attention), Spending (categories, day by day, large purchases, what did not count), Budget, Recurring, Transactions (incl. uncategorised review and deleted), Accounts (sources, sync, statement period, passkeys). /categories and /large redirect into Spending. A period switcher lives in each page's top bar. A command menu (Cmd/Ctrl+K) jumps to pages and searches transactions.

## Direction contract

THESIS: Getting ahead drawn as elevation. The Overview opens on a wide contour chart of the cumulative position over the last thirteen periods, layered bands carrying real data (put away beneath, left over above), with the figure laid over the terrain. It refuses the category default of a KPI-card row over a line chart.

OWN-WORLD: Near-black ground with a faint green cast (#0c0d0d), surfaces one step up (#121413) with 1px hairlines (#1f2221), ink #ecefed and muted #8a918d. Terrain greens (#132a20 to #22513f) for contour bands, mint #9be3c0 as the one signal for ahead/positive and selection, sky #6fb6ff for money in, amber #f0b45a strictly for attention and over-limit, coral for errors. Manrope throughout with tabular figures, weights 400 to 700; tight negative tracking on large figures. Hairline isolines as chart gridlines. Calm, dense, Linear/Vercel precision.

STORY: The owner sees in one glance whether they are ahead and by how much, how this period is going against usual, and what needs a look; every figure clicks through to the transactions behind it.

FIRST VIEWPORT: Slim left rail (brand, six links, reconcile/sync status at foot). Top bar: page title, period stepper. Hero card full width, ~380px: contour chart edge to edge, "Ahead over the last 12 periods" and the cumulative figure top-left, this period's left over and its comparison beneath. Below: the period as one stacked in-versus-out bar with its four figures, then Needs attention beside budget pace.

FORM: grounded candidate "Contour" (topographic survey maps), chosen by the owner from the safer register after two re-rolls; position 4 on the original grounded list. seed:c8e5a972efcadfff. Signature move: layered contour-band area charts (the hero, and every cumulative chart in the app), with hairline isolines and hover that lifts one band.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
