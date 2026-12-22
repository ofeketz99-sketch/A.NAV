# A.NAV — UI / Visual QA Audit Report

Scope: visual, colour, contrast, layout, overflow and scroll review. No application source was edited. Business logic and calculations were not audited.

## 0. How this audit was run

- Tooling: Playwright 1.66.0 (already in `node_modules`) driving the installed Chromium 1259, headless, against a local static server of the project root. The site's `index.html` is the entry point.
- Scripts (kept outside the repo, in the session scratchpad): `explore.cjs`, `capture.cjs`, `menus.cjs`, `recap.cjs`, `pill.cjs`.
- Screenshots: 39 files in `audit_screenshots/`, all opened and inspected visually. Two were re-captured after a capture error (see §4).
- Viewports exercised: 1440×900 (desktop), 1280×720 (laptop), 768×1024 (tablet), 390×844 (mobile).
- Programmatic checks: horizontal page overflow (`scrollWidth > clientWidth`) on the three areas at each viewport — **none found** at 1440, 1280, 768 or 390. WCAG contrast of the stat-card text pairs (see §2.3).
- Environment limit: `/api/market` returns 404 under a static server, so live tickers (S&P 500, BTC, USD/ILS, Fear & Greed) fall back to placeholders or "—". Ticker-tile findings reflect that state too.

## 1. Global root causes (fix these first)

### R1 — Card colour is chosen by DOM position, not by the value's sign (Critical)
Stat-card tone is assigned by `:nth-child` rules, not by meaning. A positive gain can land in the red "alert" slot.
- `styles/src/98-notebook-and-accents.css:85-91` — `.stat:nth-child(1)` and `.stat:nth-child(4)` set background tints by slot.
- `styles/src/99-brutal.css:95-97` — `html.ui-young … .stat-grid>.stat:nth-child(4n+2|3|4)` assign `--b-t2/t3/t4` tile colours by slot. `--b-t4:#e9b8a6` (red-tinted) and the kraft accent `--b-accent:#c2261e` are the reds seen in the screens.
- Values are passed in fixed slots with no sign-based tone: `scripts/src/65-calculator-results.js:18, 27, 32, 63`.

### R2 — "warn" tone is overridden by the palette's green (High)
- `scripts/src/65-calculator-results.js:10` correctly passes `'warn'` when `shortage>0` (the "חסר הון עצמי" state).
- `styles/src/86-status-and-layout.css:35` defines `.hero-status[data-tone="warn"]`, but the computed background on the live page is `rgb(46,125,79)` (= `#2e7d4f`, the kraft palette `pop` green, `scripts/src/98-look.js:19`). Measured with `pill.cjs`. A later rule wins; I did not isolate which one (candidate: `styles/src/95-polished-surfaces.css:87`, plus the palette block in `99-brutal.css`). To confirm before fixing: `getComputedStyle` plus stylesheet order.

### R3 — Fixed-width header tiles without `min-width:0` / ellipsis (High)
- `styles/src/99-market-strip.css:43-44` — the Fear & Greed tile is a grid, but the rating badge and label have no overflow handling. `scripts/src/98-market-strip.js:49` builds the rating label (`EXTREME FEAR`, `EXTREME GREED`, …), which is longer than the tile at 1280 and 1440.

### R4 — Fixed floating action with no reserved scroll padding (High, mobile)
- `styles/src/99-phone-lite.css:343-350` — `#calcDock` is `position:fixed; z-index:900`, bottom-right, 48×48. Nothing reserves space at the bottom of the scroll container, so the last field row sits under it.

### R5 — Long text truncated with ellipsis and no tooltip / wrap (Medium)
- Subtitles built in `scripts/src/65-calculator-results.js:53-54` (e.g. "… מהכניסה · אחרי עמלות") and field labels on mobile are cut with no way to read the full text.

### R6 — Small grey text on pale surfaces (Medium, not fully measured)
- `styles/src/00-base.css:76-79` — `.stat-label` 11px `#877e72` and `.stat-mini` 10px `#a1968a` on `#fffdf9`. Visually faint; **the ratios were not measured in this audit.** Measure before changing.
- Chart axis labels and legend text are very small at 1280 (see M4).

## 2. Screen-by-screen findings

Severity scale: **Critical Readability / Semantic Contradiction / High Clipping or Overlap / Medium Jitter / Low Polish** (as requested). Every item lists the screenshot where it is visible.

### 2.1 Semantic colour and financial logic contradictions

| ID | Sev | Viewport | Screenshot(s) | What is visibly wrong | Source | Fix |
|---|---|---|---|---|---|---|
| S1 | Critical Semantic | 1440, 1280 | `03_calc_savings_desktop.png`, `03_calc_savings_scrolled.png` | "רווחים מריבית" (interest earned, ₪123,986) is a **positive** outcome shown in the **red** alert card. | R1; `scripts/src/65-calculator-results.js:18` | Tone by sign: gain = green, loss = red. Don't use slot position. |
| S2 | Critical Semantic | 1440, 1280 | `03_calc_index_desktop.png`, `03_calc_index_scrolled.png` | "רווח / הפסד נומינלי" shows **+₪464,593** in red. A positive P/L is styled as a loss. | R1; `…65-calculator-results.js:27` | Same as S1. Use the sign of `gain`. |
| S3 | Critical Semantic | 1440 | `03_calc_budget_desktop.png` | "חיסכון שנתי" ₪24,000 (savings, a good outcome) is in the red card. | R1; `…65-calculator-results.js:63` | Savings positive = green or neutral. |
| S4 | High Semantic | 1440, 1280, 390 | `01_home_desktop.png`, `05_mortgage_laptop.png`, `05_mortgage_mobile.png` | Warning pill "חסר הון עצמי" (equity shortfall) renders **green**. | R2; `…65-calculator-results.js:10`; `styles/src/86-status-and-layout.css:35` | Make `warn` win over the palette. Keep warn amber/red. |
| S5 | High Semantic | 1440 | `03_calc_mortgage_desktop.png`, `03_calc_loan_desktop.png` | Interest cost ("סך הריבית" ₪1,866,470; "סה"כ החזרים" ₪101,589) styled as an **alert** (red). A cost is neutral or amber, not an error. | R1; `…65-calculator-results.js:10, 32` | Costs = neutral/amber. Reserve red for losses. |
| S6 | Medium Semantic | 1440 | `03_calc_position_desktop.png` | Profit target "רווח ביעד" ₪1,818 is tan (neutral) while "נקודת איזון" is green. Gain-type metrics are inconsistent. | `…65-calculator-results.js:53-54` | One rule for all gain metrics. |
| S7 | Medium Semantic | 1440 | `03_calc_loan_desktop.png` | "זמן לסיום 60 חודשים" (a duration, neutral) is green, the "good" colour. | R1 | Neutral metrics stay neutral. |

### 2.2 Clipping, overlap and truncation

| ID | Sev | Viewport | Screenshot(s) | What is visibly wrong | Source | Fix |
|---|---|---|---|---|---|---|
| C1 | High Clipping | 1440 | `02_calc_desktop.png`, `03_calc_mortgage_desktop.png` | Fear & Greed tile: label "FEAR & GR…" is cut, and the "EX…" badge is cut at the tile's right edge. | R3; `styles/src/99-market-strip.css:43-44`; `scripts/src/98-market-strip.js:49` | Shrink/ellipsize label, wrap badge, `min-width:0`. |
| C2 | High Clipping | 1280 | `05_mortgage_laptop.png`, `05_invest_laptop.png` | Fear & Greed tile: "FEAR & GREED · CRYP…" and "EXTREME FEAR" both cut. | R3 | Same as C1. |
| C3 | High Overlap | 1440, 1280 | `01_home_desktop.png`, `05_mortgage_laptop.png` | Ticker tiles: the "USD/ILS" and "BITCOIN" captions touch / run into the value row ("$45,572"). | Ticker tile CSS, `styles/src/99-market-strip.css` | Give the caption its own row with fixed height. |
| C4 | High Obstruction | 390 | `05_mortgage_mobile.png`, `05_mortgage_mobile_scrolled.png` | The floating calculator button covers the last field row ("החזר נוסף" / "₪0") at bottom-right. | R4; `styles/src/99-phone-lite.css:343-350` | Add bottom padding to the scroll area = FAB height + safe-area. |
| C5 | High Clipping | 390 | `05_mortgage_mobile.png` | Top tab strip: the right-hand tab label is cut ("מנ…") and the strip has no visible scroll affordance. | `styles/src/20-workspace-responsive.css`, tab strip rules | Make the strip scrollable with a fade edge, or wrap. |
| C6 | Medium Truncation | 390 | `05_mortgage_mobile.png` | Field and card labels truncated: "החזר ח…" (monthly repayment), "ריבית שנת…" (annual rate). | R5 | Allow 2-line labels or shorten copy on mobile. |
| C7 | Medium Truncation | 1440 | `03_calc_position_desktop.png`, `03_calc_position_scrolled.png` | "נקודת איזון" subtitle "… אחרי עמל…" ellipsized; the full phrase is lost. | R5; `scripts/src/65-calculator-results.js:53` | Wrap instead of ellipsis, or add a `title`. |
| C8 | Medium Clipping | 1440 | `03_calc_position_desktop.png` | Tile "נקודת איזון" row: the sub-line is cramped against the tile's bottom edge. | Stat card padding | Increase bottom padding on `.stat`. |
| C9 | Low Obstruction | 1440 | `04_field_help_open.png` | The "?" help bubble ("מחיר הדירה, לפני עלויות העסקה") covers the property-type select above it. | Tooltip placement | Flip the bubble when near a control above it. |

### 2.3 Contrast and readability

Measured with `recap.cjs` (WCAG relative luminance, 1440 layout):

| Pair | Ratio | WCAG AA (≥4.5 normal text) |
|---|---|---|
| White on red stat card (`#c2261e`, "סך הריבית") | 5.85 | Pass |
| White on green stat card (`#2e7d4f`, "שיעור מימון") | 5.05 | Pass |
| Dark on tan card (`#c9a46b`, "משך החזר") | 8.10 | Pass |
| Dark on cream card (`#fffdf9`, "סכום המשכנתא") | 17.56 | Pass |

So the **failures are semantic, not WCAG**. The grey sub-labels (`#877e72`, `#a1968a`) were not measured (see R6).

| ID | Sev | Viewport | Screenshot(s) | What is visibly wrong | Fix |
|---|---|---|---|---|---|
| K1 | Medium Readability | 1280 | `05_mortgage_laptop.png` | Chart axis labels ("6, 12, 18…", "1.9M", "688K") are ~8px and hard to read; the legend "סימולציית יתרת קרן" is pale. | Raise chart text to ≥11px; darken legend. |
| K2 | Medium Readability | all | `04_menu_palette_open.png` | Palette options "עגבר", "שזיף", "סורקיו", "ירוק עלה" are pale grey on cream. May be an intentional "not available" state, but the text is faint and not labelled as disabled. | Add a clear disabled style and keep label contrast ≥4.5. |
| K3 | Low Readability | all | `04_menu_notes_open.png` | Notes placeholder "הערות לכל הלשוניות…" is very pale. | Darken placeholder. |
| K4 | Low Readability | 1440 | `04_menu_content_open.png` | Dashed "בקרוב" cards: grey descriptions ("ריבית דריבית, דמי ניהול…") are faint. | Darken body text. |
| K5 | Low Polish | 1440 | `03_calc_mortgage_desktop.png`, `03_calc_savings_scrolled.png` | Green stat cards: the second-line label ("מסך מחיר הדירה", "בהנחת אינפלציה של 2.5%") sits at the bottom edge with almost no padding. | Add bottom padding; check on all green cards. |

### 2.4 Layout, alignment and micro-polish

| ID | Sev | Viewport | Screenshot(s) | What is visibly wrong | Fix |
|---|---|---|---|---|---|
| P1 | Medium Jitter (to confirm) | 1440 | `02_budget_desktop.png` | Captured mid-transition: content area blank and the area tab "ניהול תקציב" in a pale-green active state. `02_budget_scrolled.png` is the settled view. | Re-test with a longer settle. If the blank frame persists, it is a real fade issue. **Not re-captured.** |
| P2 | Low Layout | 1280 | `05_mortgage_laptop.png` | "סוג הנכס" label sits level with the dropdown while other field labels sit above their inputs; the two-column grid looks uneven. | Use one label pattern per grid. |
| P3 | Low Layout | 768 | `05_budget_tablet.png` | Sub-tabs wrap to two rows with an uneven last row. | Balanced wrap, or a scroller. |
| P4 | Low Layout | 768 | `05_mortgage_tablet.png`, `05_mortgage_tablet_scrolled.png` | "צמיחת תיק" tab sits alone on the second row, left of centre. | Center the wrapped row or use an auto-fit grid. |
| P5 | Low Loading | 1440 | `01_home_desktop.png` | Ticker values shown blurred on first paint (USD/ILS, BITCOIN), sharp after load. | Acceptable loading state; check it does not stick if the API is down. |
| P6 | Low Environment | all | `01_home_desktop.png` etc. | S&P 500 tile shows "—" because `/api/market` 404s under a static server. | Not a UI bug. Verify with the real deploy. |
| P7 | Low Scroll | 390, 768 | `05_mortgage_mobile_scrolled.png` | Scroll attempt did not visibly change the view (identical to the unscrolled shot). The scroll target may be an inner container. | Re-test scrolling the correct container. |

### 2.5 Scroll, overflow and layout shift

- **Horizontal overflow:** none measured at 1440, 1280, 768 or 390 for the three areas.
- **Layout shift (CLS):** not measured with a performance trace in this pass. Visually, no shifts were seen on tab switches in the captured sequence.
- **Nested scroll:** the mobile mortgage view scrolls the page; inner-container scroll was not confirmed (P7).

## 3. Coverage matrix

Legend: ✅ captured and visually inspected · ⚠️ partial · ❌ not reached.

| Route / control | Viewport(s) | Screenshot(s) | Status |
|---|---|---|---|
| Home, default (Mortgage calc) | 1440 | `01_home_desktop.png` | ✅ |
| Area: מחשבונים (Calculators) | 1440 | `02_calc_desktop.png`, `02_calc_scrolled.png` | ✅ |
| Area: השקעות (Investments) | 1440 | `02_invest_desktop.png`, `02_invest_scrolled.png` | ✅ (default sub-tab only) |
| Area: ניהול תקציב (Budget) | 1440 | `02_budget_desktop.png` (mid-transition), `02_budget_scrolled.png` | ⚠️ desktop frame not settled |
| Tab: משכנתא (Mortgage) | 1440 | `03_calc_mortgage_desktop.png`, `03_calc_mortgage_scrolled.png` | ✅ |
| Tab: חיסכון (Savings) | 1440 | `03_calc_savings_desktop.png`, `03_calc_savings_scrolled.png` | ✅ |
| Tab: S&P 500 (Index) | 1440 | `03_calc_index_desktop.png`, `03_calc_index_scrolled.png` | ✅ |
| Tab: הלוואה (Loan) | 1440 | `03_calc_loan_desktop.png`, `03_calc_loan_scrolled.png` | ✅ |
| Tab: תקציב (Budget calc) | 1440 | `03_calc_budget_desktop.png`, `03_calc_budget_scrolled.png` | ✅ |
| Tab: פוזיציה (Position) | 1440 | `03_calc_position_desktop.png`, `03_calc_position_scrolled.png` | ✅ |
| Tab: צמיחת תיק (Growth) | — | — | ❌ not clicked |
| Settings modal (default "מראה") | 1440 | `04_menu_settings_open.png` | ✅ (other sections צבעים, גופנים, צורה, תצוגה not opened) |
| Content page (תוכן) | 1440 | `04_menu_content_open.png` | ✅ |
| Data menu (נתונים) dropdown | 1440 | `04_menu_datamenu_open.png` | ✅ (no item clicked; no import/export dialogs) |
| Palette modal (צבע) | 1440 | `04_menu_palette_open.png` | ✅ (only the active palette selected; no palette switched) |
| Scenarios (תרחישים) modal | 1440 | `04_menu_scenario_open.png` | ✅ (save not clicked) |
| Advanced (מתקדם) modal | 1440 | `04_menu_advanced_open.png` | ✅ |
| Notes panel (פתח) | 1440 | `04_menu_notes_open.png` | ✅ |
| Field help "?" tooltip | 1440 | `04_field_help_open.png` | ✅ (one field only) |
| Mortgage | 1280 | `05_mortgage_laptop.png`, `05_mortgage_laptop_scrolled.png` | ✅ (re-captured) |
| Mortgage | 768 | `05_mortgage_tablet.png`, `05_mortgage_tablet_scrolled.png` | ✅ |
| Mortgage | 390 | `05_mortgage_mobile.png`, `05_mortgage_mobile_scrolled.png` | ✅ |
| Investments | 1280 / 768 / 390 | `05_invest_laptop.png`, `05_invest_tablet.png`, `05_invest_mobile.png` | ✅ |
| Budget | 1280 / 768 / 390 | `05_budget_laptop.png`, `05_budget_tablet.png`, `05_budget_mobile.png` | ✅ |
| Investments sub-tabs (פילוח תיק, ביצועים, תנועות כספיות, ניתוח עסקאות, לוחות וגרפים) | — | — | ❌ not clicked |
| Budget sub-tabs (כל החיובים, קבועים ותשלומים, לפי כרטיס, חודשים, מסקנות, סיווגים) | — | — | ❌ not clicked |
| ₪ / $ currency toggle | — | — | ❌ not clicked |
| נתונים menu items (export, import, Excel) | — | — | ❌ not clicked |
| Dark mode / other palettes | — | — | ❌ not tested |
| Tooltips on every "?" | — | — | ⚠️ one only |
| Hover / focus states on every control | — | — | ❌ not tested |
| Full top-to-bottom scroll of every page | — | — | ⚠️ one wheel step per page |

**Not reached:** the sub-tabs of Investments and Budget, Growth, the currency toggle, export/import dialogs, the settings sections other than "מראה", palette switching, and hover/focus states. These need a second pass.

## 4. Capture notes and corrections

- The first pass captured `05_mortgage_laptop.png` while the Content page was still open (Escape did not close it), so it showed the wrong screen. It was re-captured with a fresh page in `recap.cjs` and the new image was inspected.
- `02_budget_desktop.png` is a mid-transition frame and is not reliable (P1).
- No application source was edited. `audit_screenshots/` and this report are the only outputs in the repo.

## 5. Prioritized fix roadmap

Order requested: (1) semantic colour and contrast tokens, (2) global layout / sticky bars / scroll containers, (3) clipped boxes and z-index, (4) micro-polish.

**1. Semantic colour and contrast tokens**
1. Replace positional tone (`98-notebook-and-accents.css:85-91`, `99-brutal.css:95-97`) with sign-based tone: gains green, losses red, costs and neutral metrics amber or neutral. Fixes S1, S2, S3, S5, S6, S7.
2. Make `.hero-status[data-tone=warn]` win over the palette green, so "חסר הון עצמי" is amber. Fixes S4. Confirm the overriding rule first (R2).
3. Raise the grey label and sub-label tokens (`00-base.css:76-79`) to ≥4.5:1 on their surfaces. Measure first (R6).
4. Give palette-disabled options a clear disabled style. Fixes K2.

**2. Global layout, sticky bars and scroll containers**
5. Reserve bottom padding for the mobile floating calculator (`99-phone-lite.css:343-350`). Fixes C4.
6. Make the mobile tab strip scrollable with a visible edge. Fixes C5.
7. Give long labels and subtitles a 2-line or wrap rule, and a `title` tooltip. Fixes C6, C7.

**3. Clipped boxes and z-index**
8. Header tiles (`99-market-strip.css:43-44`): `min-width:0`, ellipsize or wrap the rating label, separate caption rows. Fixes C1, C2, C3.
9. Flip the help bubble when it would cover the control above it. Fixes C9.
10. Add bottom padding to green stat cards (K5, C8).

**4. Micro-polish**
11. Chart text to ≥11px and darker legend (K1).
12. Balanced wrap of sub-tabs and tab rows on tablet (P3, P4).
13. Unify field-label pattern in the two-column grid (P2).
14. Re-test P1 (budget fade), P7 (inner scroll) and the untested items in §3.

**Before any code change:** back up the files to be edited under `backups/<UTC date-time>/` (per the project's AGENTS.md), and get approval.

## 6. Summary of worst findings

1. **Positive results in red** (S1, S2, S3): interest earned, gain/loss and annual savings are shown in the alert colour. This is the most serious semantic problem.
2. **Warning pill in green** (S4): the equity-shortfall warning reads as success.
3. **Header tiles clipped** at 1440 and 1280 (C1, C2, C3).
4. **Floating button hides the last field on mobile** (C4).

## 7. Fix status (v173)

Fixed and checked in the browser (before/after shots in audit_screenshots/after/):
- S1, S2, S3, S5, S7: tiles follow the meaning of the figure (gain green, loss red, cost amber, neutral cream). Source: scripts/src/60-results-shell.js, scripts/src/65-calculator-results.js, styles/src/99-stat-semantics.css.
- S4: the warning pill ("חסר הון עצמי") is amber. Computed: rgb(232,163,61).
- C1, C2: the header Fear & Greed tile no longer clips; at 1051–1479px the rating word is hidden (tooltip keeps it).
- C4: the floating calculator button no longer covers the last field on phones (styles/src/99-phone-lite.css).
- Caption ink on re-coloured tiles follows the tile (styles/src/99-stat-semantics.css, scripts/src/98-tile-ink.js on resize).

Not done (still open): S6 (the profit-target tile is now green when positive; the breakeven tile stays neutral), C3 (ticker caption spacing), C5 (mobile tab strip), C6–C9, K1–K5, P1–P7, and the tab-grip that intercepts clicks on a neighbouring tab (found while testing; not in the original report).

## 8. Fix status (v174)

- C5 mobile tab strip: fixed. The tab row takes a full line and scrolls with its fade.
- Tab grip overlap (found in testing): a press on the grip without a drag now selects its tab; drag still reorders.
- C6 (hero label on phones) and C7/C8/K5 (subtitles and tile padding): fixed.
- K3 notes placeholder: darker, about 4.9:1.
- Not done: K1 chart axis text, K2 palette disabled options, C9 help bubble, P3/P4 wrapping, C3 ticker spacing (not verifiable offline).
