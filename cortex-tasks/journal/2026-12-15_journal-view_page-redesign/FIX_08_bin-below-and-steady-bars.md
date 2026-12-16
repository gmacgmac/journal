# FIX_08_bin-below-and-steady-bars: Delete Below The Block, Bars That Keep Their Size

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md) · **Plan**: [PLAN.md](./PLAN.md)
> **Card:** every decision is made here. Need one that isn't? Stop and return `BLOCKED`, naming it.
> **Rules:** PLAN.md House Rules and the project's standing rules · touch only the files below ·
> no breaking change without the user · no PII in examples · as a sub-agent, no git commands that change state.

**Objective:** Delete's bin sits at the bottom right of the block being written in, so it covers no writing and nothing
moves for it; untitled entries in a row keep their time and their plus where they belong; a press that closes a panel
does nothing else; the two bars keep one size at every pane width.

**Files**
- `src/view/bar.ts` (`placeBin`), `src/view/css/bar.css` (`.block-bin`, its `@container` rule)
- `src/view/css/writing.css`: the rules FIX_07 added so that what ends a line moves aside for the bin (its notes name them)
- `src/view/css/sheet.css` (`.entry-head:not(.has-title)` and the rules after it)
- `src/view/css/phone.css` (the `max-width: 559px` block's tap-size rules), `src/view/css/root.css` (`--journal-tap` if needed)
- `src/ui/date-pick/popover.ts` (the `pointerdown` that closes on `outside`)
- `tests/view/**`, `tests/ui/date-pick.test.ts`
- `docs/specification/plugin.md` (§ The view, § The look, § Not covered): only the claims these steps make untrue

**Steps**
1. **Delete at the bottom right** (D20). `placeBin` places the bin by the block's bottom edge, not its top. The bin
   keeps its size and its right edge 45% past the block's right edge, as today; its top sits 8px above the block's
   bottom edge, so it hangs below the ring. From 808px it stands in the side margin as today, but with its bottom level
   with the block's bottom edge. Update the comments in `bar.ts` and `bar.css` that say "top right" and "first line".
2. **Nothing moves for the bin.** Remove what FIX_07 built so that a time, `+ Time`, the open control and the chat mark
   move aside while a block is written in: they stay where they stand when nothing is written. Keep everything else
   FIX_07 built.
3. **Untitled entries in a row** (D21). The gap between two untitled entries is counted once, as it is after a titled
   entry: today the second heading clears the first one's bottom margin and then adds its own top margin. Each untitled
   entry's time is centred on its own first line, and the plus between them sits midway in the gap, for two and for
   three untitled entries in a row, timed and untimed, in each face.
4. **A press that closes a panel does nothing else** (D22). In `popover.ts`, the press outside that closes a popover
   is not also delivered as a click to what lies under it (swallow that one click, in the capture phase). This covers
   every panel built on the popover (the day panel, Page's calendar, PDF, the options).
5. **Bars keep one size** (D23). At every pane width, the writing bar's buttons and the toolbar's controls keep the
   size they have on a wide pane. Where the pointer is coarse (`@media (pointer: coarse)`), each gets an unseen touch
   area of `--journal-tap` around it (as `.block-bin::before` does), never a taller box. The narrow-pane rules that set
   `min-height` or `min-width` to `--journal-tap` go; rules that drop words to icons stay.

**Proof**
- Write first, each failing before its step: the bin's box lies below the block's bottom edge minus 8px and overlaps no
  text of the block, at 848, 560 and 400px; with a block written in, no time, `+ Time`, open control or chat mark has
  moved; two and three untitled entries in a row: each time's centre within 1px of its first line's centre, each plus
  midway in its gap within 2px; a press outside an open popover closes it and the element under it hears no click; the
  writing bar's height and the toolbar's are the same at 848, 560, 460 and 360px.
- Run: `npm test`, `npm run check`, `npm run build:plugin`
- Passing looks like: all green, with more tests than the 420 before.
- On the page: the owner's dev server is running on 127.0.0.1:5193 in their terminal. Never stop it and never start
  another on that port. You may open it in a browser to measure and look: open a block and press Esc, never type, tick or
  save. Copy `dev/data/` before you look and compare after (`diff -r` clean). No browser tool: say so, and say what was
  not seen.

**Stop if**
- The bin at the bottom right covers the end of the next block's first line in a case you measure: do not move it
  elsewhere; report the widths and texts that trigger it.
- A step needs a file not listed.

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
