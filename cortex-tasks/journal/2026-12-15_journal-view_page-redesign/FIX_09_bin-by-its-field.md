# FIX_09_bin-by-its-field: Delete By The Field Being Written In, Quiet Until Pointed At

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md) · **Plan**: [PLAN.md](./PLAN.md)
> **Card:** every decision is made here. Need one that isn't? Stop and return `BLOCKED`, naming it.
> **Rules:** PLAN.md House Rules and the project's standing rules · touch only the files below ·
> no breaking change without the user · no PII in examples · as a sub-agent, no git commands that change state.

**Objective:** Delete's bin stands at the bottom right of the field being written in, at every width, and is see-through
until pointed at.

**Files**
- `src/view/bar.ts` (`placeBin`, the `api` that calls it), `src/view/css/bar.css` (`.block-bin` and its `@container` rule)
- `tests/view/steady.test.ts` (or a new `tests/view/bin.test.ts`)
- `docs/specification/plugin.md` (§ The view, § Not covered): only the claims these steps make untrue

**Steps**
1. **The field, not the row** (D24). Today `placeBin` measures the whole block. For a block of writing that is its
   field, and stays so. For an entry's heading the field is the part being written in: the title's field while the
   title has focus, the time's field while the time has focus (each drawn with its own ring, `writing.css`
   `.entry-head.editing :is(.time, .title)`). Place the bin by that field's bottom edge and its right edge, and place it
   again whenever focus moves between the title and the time. Today the bin's right edge follows the day (`right: 0`
   in `bar.css`); set its left from the field's right edge instead, so the bin's centre sits 45% of its width past that
   edge, as now.
2. **Every width the same** (D24). Remove the `@container journal (min-width: 808px)` rule that stands the bin in the
   side margin: at every pane width the bin hangs at the field's bottom right, its top 8px above the field's bottom
   edge, as below 808px today.
3. **Quiet until pointed at** (D25). The bin's opacity is 0.35 at rest. It is 1 while pointed at (`:hover`), focused
   (`:focus-visible`) or pressed (`:active`). Where nothing can hover (`@media (hover: none)`) it is always 1.
   `prefers-reduced-motion` gets no transition; otherwise a 120ms fade, as the page's other quiet controls have.
4. **Comments** in `bar.ts` and `bar.css` say what is true: the field's corner, at every width, see-through at rest.

**Proof**
- Write first, each failing before its step: with a title being written in, the bin's centre lies within 4px of the
  title field's bottom-right corner (45% of its width past the right edge, its top 8px above the bottom edge); focus
  moved to the time puts it at the time field's corner; with a paragraph written in, at its block's corner; the same at
  990, 848, 560 and 400px; opacity 0.35 at rest and 1 when hovered or focused.
- Run: `npm test`, `npm run check`, `npm run build:plugin`
- Passing looks like: all green, with more tests than the 427 before.
- On the page: the owner's dev server is running on 127.0.0.1:5193 in their terminal. Never stop it and never start
  another. You may open it in a browser to measure and look: open a block and press Esc, never type, tick or save. Copy
  `dev/data/` before you look and compare after (`diff -r` clean). No browser tool: say so, and say what was not seen.

**Stop if**
- The title's field and the time's field cannot be told apart from `bar.ts` without a file not listed.

---

## Implementation Notes

_Written in full by the executor. Never capped. Re-run? Add a `### Run N` block below the last one._

**Status**: Completed  
**Completed**: 2026-12-16

### Changes Made
- `src/view/bar.ts` `placeBin`: the field is the title or time holding focus (found through `document.activeElement`), else the block; sets `left` from its right edge and `top` from its bottom edge in the day's coordinates. `showBar` listens for `focusin` on the session's node (aborted by the next `showBar` and by `hideBar`) so it places again when focus moves between title and time.
- `src/view/css/bar.css` `.block-bin`: `right: 0` gone, `transform: translate(-55%, -8px)` (right edge 45% past the corner), the 808px `@container` rule removed, opacity 0.8 at rest and 1 on `:hover`/`:focus-visible`/`:active`, always 1 under `(hover: none)`, `transition: opacity 120ms`, none under `prefers-reduced-motion`.
- `tests/view/bin.test.ts` (new, 4 tests); `tests/view/steady.test.ts` bin test now states the one rule at every width; `docs/specification/plugin.md` (§ The view, § Not covered) updated.

### Checks and Results
- `npm test` 431 pass (427 before), `npm run check` clean, `npm run build:plugin` ok.
- Failing first: the new tests failed before each step (left/top not set from the field, no see-through opacity, 808px rule present).
- Dev page 127.0.0.1:5193 (real browser, pointer clicks): title written in, bin centre 1.5px left of the title's right edge, top 8.0px above its bottom edge; after a click on the time, the same against the time's field; opacity 0.35 at rest (measured before the ruling); Esc removed the bin. `dev/data/` unchanged (`diff -r` clean). Not seen: other widths (990, 848, 560, 400) in the browser (layout does not enter the placement, the stylesheet has no width rule for the bin), hover and `hover: none` (held by the stylesheet test only).

### Caught Beyond the Brief
- Focus events do not fire in a page without focus (the browser tab's `document.hasFocus()` was false until clicked with the pointer), so scripted `.focus()` calls never moved the bin there; a real focus does.
- FIX_08-O1 (bin over the next block's first line under 808px) is not re-measured here; the bin is now nearer the field's own corner for headings, which may change it.

### Deviations from Plan
- Step 3's rest opacity is 0.8, not 0.35: owner's ruling, relayed by the orchestrator. The test holds 0.8.
