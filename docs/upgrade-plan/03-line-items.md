# Item 3: Line items redesign

**Branch:** `feature/line-items` · **Area:** frontend · **Depends on:** item 2 (merged)

## Problem

The fields panel shows each line item as one table row per field (nine rows per line), in a table forced to at least 640px wide inside a horizontal scroller. Labels drop the line number ("Amount" instead of "Line 2 · Amount"), so screen-reader labels repeat and CSV export rows are ambiguous. There is no check that quantity × rate = amount, no totals, and no empty state when `line_items` is null. Editing a number stores it as a string, so export and `/api/validate` receive `"14"` or `""`.

## Scope

1. **Line-item model:** pure functions in `src/features/fields/line-items/`:
   - group the `line_items[*]` fields and local edits into rows keyed by item index;
   - row maths: qty × rate vs. amount, with a currency minor-unit tolerance that mirrors the backend validation rule;
   - totals: sum of amounts, quantity per unit, packages.
2. **Labels:** `Line n · Field` everywhere: field labels, `aria-label`s, CSV export.
3. **Layout by panel width** (the panel is resizable, so measure it with a `ResizeObserver` instead of viewport breakpoints):
   - wide (about 560px or more): compact table with columns # · Description (HSN and marks as a muted second line) · Qty + unit · Rate · Amount · status; packages, marks, and HSN in an expandable row detail; header row sticky inside the panel scroller;
   - narrow: one card per line, with the description and then a Qty / Rate / Amount grid.
4. **Numbers:** right-aligned, `tabular-nums`, formatted with `Intl.NumberFormat` using the document currency.
5. **Row check:** a subtle status pill: `✓` when the maths matches, `Δ 12.50` when it doesn't, updating live while editing.
6. **Totals row** at the bottom: sum of line amounts (marked as computed), total quantity, number of mismatched rows, and `amount_in_words` for cross-checking.
7. **Inline editing:** ghost inputs with `inputMode="decimal"`; `Esc` reverts the cell; undo and redo keep working. Add `coerceEditValue(field, raw)` so numeric fields stay numbers (empty becomes `null`). Coalesce undo history for repeated edits to the same cell within about one second, and cap its length.
8. **Cell indicators:** low or medium confidence, no source location, edited locally, validation issue (with `aria-describedby`).
9. **Locate on the document:** clicking or focusing a cell selects it; an explicit click scrolls the viewer to the value's box and pulses it with `ring-2 ring-amber-400/70` (respect `prefers-reduced-motion`).
10. **Performance:** memoise row components; use `content-visibility: auto` for documents with 100+ lines.

### Pending decision (confirm before starting)

These two fixes live in the same panel and could ship with this item, or move to the [polish backlog](08-polish-backlog.md):

- make the "Needs review" box collapsible, and keep the Export button on the toolbar row, so more of the field list is visible at 1280×720;
- make validation issue buttons readable in dark mode.

## Tests

- Vitest: grouping (including null and empty line items), maths tolerance, totals, `coerceEditValue`, undo coalescing, labels.
- Playwright: editing a value shows the `Δ` pill and updates the totals; clicking a cell locates it on the document; update existing specs that look for the old labels (they should find `Line 2 · Amount`).

## Done when

- All the above is implemented, local checks pass, and CI is green on the PR into `dev`.
- This file is deleted and the status table in [README.md](README.md) is updated in the same PR.
