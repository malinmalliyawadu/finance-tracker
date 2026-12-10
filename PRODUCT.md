# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: a Wellington-based contractor tracking a single household's money. Opens Ledger mostly on a laptop for a weekly sit-down review; it is also installed to a phone home screen, so every screen must still work under a thumb.

## Product Purpose

Ledger pulls every transaction from the household's bank accounts (Akahu daily, plus one card imported by CSV), classifies each one from an editable rule set, and reports what was actually spent as distinct from money that merely moved: passthrough pay, card and mortgage settlements, transfers between own accounts, investing.

The question it must answer best is **"Am I getting ahead?"**: what came in against what went out, what was put away, and how that is trending period over period. Budget pace ("can I keep spending like this?"), where the money went, and what needs attention follow from it.

Success: the weekly review takes a few minutes, ends with a clear sense of direction, and leaves no number unexplained.

## Positioning

A personal ledger built on honest arithmetic, not a budgeting app. It refuses to count movement as spending, it reconciles to the cent and says loudly when it does not, and its commentary only speaks when something clears a threshold worth acting on.

## Operating Context

- Statement periods run the 16th to the 15th (configurable start day), not calendar months. Every figure groups by period.
- Bank data runs a few days behind; the current period is often thin in its first days.
- The weekly review: open on a laptop, read the period, scan categories and budgets, fix any miscategorised rows, check nothing is stale.
- Around period close: see how the period ended, adjust the budget.
- Currency is NZD, locale en-NZ, time zone Pacific/Auckland.

## Capabilities and Constraints

- Periods with headline figures: earned, living costs (spent), put away, left over; comparisons against the same day of prior closed periods.
- Budgets per category, versioned by period, with pace measured against each category's historical day-shaping rather than a straight line. Suggested amounts from six-period averages.
- Day-by-day spend for the period, no-spend days, forecast once 15% of a normal period has passed.
- Commentary ("insights"): ranked rules with thresholds, capped at four.
- Categories (living costs vs not living costs), drill into transactions.
- Transactions: search, filter by period/category/uncategorised, recategorise (writes an override), delete and restore.
- Recurring charges inferred from intervals, with overdue/possibly-cancelled detection.
- Large purchases over a configurable threshold.
- Accounts: sync health, staleness, CSV statement upload, statement start day, passkeys, recent sync runs.
- The sieve: everything that left the accounts, peeled into passthrough, settlements, transfers, investing, and living costs; reconciliation drift must always be visible when non-zero.
- Sign-in: one password (`APP_PASSWORD`) plus passkeys; the login page must reveal nothing about the ledger.
- Stack: Next.js App Router, React Server Components, Postgres, no UI library; six runtime dependencies is a point of pride. Fonts are self-hosted from `src/fonts`.
- Installable PWA: manifest, icons, standalone display, safe-area handling.

## Brand Commitments

- Name: Ledger.
- Voice: plain, exact, first-person where it is the owner's money ("what I actually spent"). No hype, no gamification, no exclamation marks.
- Standing visual preference (stated by the owner, 2026-12-10): dark UI; premium and calm rather than themed; the charts themselves are the wow. Craft bar: Linear and Vercel's dashboard (developer-tool precision, dense and quiet).
- Explanatory prose is cut back hard: short labels on screen; how-it-works explanations live behind tooltips or info affordances. Interpreting sentences that read the numbers ("on this pace the period ends $X inside the budget") are kept but kept short.

## Evidence on Hand

- Real data in the owner's database; development uses twelve months of synthetic demo data from `npm run seed:demo` (prefixed `demo_`).
- Merchant names, categories and rules: `data/categorisation-rules.json`.
- No testimonials, users, or marketing claims exist or are needed.

## Product Principles

1. Lead with direction: getting ahead or falling behind is the first thing every visit answers.
2. Movement is not spending; never blur the two.
3. Silence is a feature: only say what clears a threshold.
4. Every figure can be traced to the transactions behind it in one click.
5. Trust is earned by reconciling; a broken reconciliation outranks everything else on screen.

## Accessibility & Inclusion

No product-specific requirement established beyond WCAG AA contrast, keyboard operability, and reduced-motion respect.
