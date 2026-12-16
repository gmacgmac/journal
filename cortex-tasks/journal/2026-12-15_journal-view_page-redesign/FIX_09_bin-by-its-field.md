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

**Status**: Pending  
**Completed**: YYYY-MM-DD HH:MM

### Changes Made
- 

### Checks and Results
- 

### Caught Beyond the Brief
- None / [what you noticed that this task didn't ask about]

### Deviations from Plan
- None / [Describe if any, and why approved]
