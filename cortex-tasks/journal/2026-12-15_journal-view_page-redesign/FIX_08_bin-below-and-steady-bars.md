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

**Status**: Completed  
**Completed**: 2026-12-16

### Changes Made
- **Step 1 (D20)**: `placeBin` (`bar.ts`) sets the bin's top to the block's bottom edge; `.block-bin` (`bar.css`) is
  `translate(45%, -8px)`, and from 808px `translate(calc(100% + 13px), -100%)` (bottom level with the edge). Comments updated.
- **Step 2**: removed FIX_07's aside rules: the `@container (max-width: 807px)` block in `writing.css` (Add to chat
  `order: 9`, `.entry-draft .time` margin) and `&:not([data-chat]) .entry-head > .to-chat` in `sheet.css`. Kept the rest
  (`--journal-bin`, compact days, month line, toolbar).
- **Step 3 (D21)**: `sheet.css`: an untitled head's float had a bottom margin of the gap and the next head's own top
  margin of the gap: the next float cleared the first (its margin box) and then its own margin. The float's bottom margin
  is now kept only where a heading or a draft follows (a time alone); where writing follows, the writing's top margin is
  the gap.
- **Step 4 (D22)**: `popover.ts` `swallowClick`: after a press outside closes the panel, one capture-phase click is
  stopped and prevented; it is dropped at the next press, so a press that never becomes a click traps nothing.
- **Step 5 (D23)**: `phone.css`: removed `min-height`/`min-width: var(--journal-tap)` on the bars' controls, the toolbar's
  `--journal-tool-h: var(--journal-tap)`; the icon-only controls are `width: var(--journal-tool-h)`; the stacked day is
  12px / 1.1 to fit 32px. `bar.css` and `root.css`: `@media (pointer: coarse)`, each button `position: relative` with a
  `::before` of `inset: min(0px, calc((100% - var(--journal-tap)) / 2))` (grows only a control smaller than the tap size);
  the tools strip has `padding-block: 5px; margin-block: -5px` so the touch area is not clipped and the bar's height is
  unchanged.
- Spec: `plugin.md` § The view (toolbar height, Delete's bin, popover, narrow layout), § Not covered (the bin bullet).
- Tests (420 to 427): `tests/view/steady.test.ts` (new, 7 rules), `mount.test.ts` (+1, `placeBin`), `date-pick.test.ts`
  (+2, the swallowed click). Replaced: `adding.test.ts` (the old bin-aside test removed), `touch.test.ts` (the narrow
  tap-size test now covers Add an entry, Add a page, Earlier pages only), `toolbar.test.ts` (no narrow tool height).

### Checks and Results
- `npm test` 427 pass, `npm run check` clean, `npm run build:plugin` ok. Each new test seen failing before its step.
- On the owner's dev server (never stopped or started; `dev/data/` copied before, `diff -r` clean after; nothing typed,
  ticked or saved; a block opened and closed with Esc):
  - Untitled in a row (11-07, two; a third added to the DOM only, then removed): time centre 0.2px from its line's
    centre in each; the plus 0px from midway in each gap; head and block start on the same line (was 16.9px apart).
  - Bin at 990px wide: bottom level with the block's bottom edge, 5px right of its right edge, no overlap of any text.
  - Bars: writing bar 52px, toolbar 49px, bar buttons 34px, toolbar buttons 32px at 848, 560, 460 and 360px.
- Not seen: a coarse pointer (the browser pane has a fine one, so the touch area was not hit-tested); Day's stacked day at
  360px after the font change; the popover click swallow in a real browser (the fake DOM has no capture phase, so the
  test proves the swallow and its end, not the phase).

### Caught Beyond the Brief
- **Stop-if met (not moved, as the card says).** Under 808px the bin (30px tall, 22px below the block's edge) lies over
  writing of the block under it: measured geometrically for every block of the dev page. (a) When an entry's heading is
  written in, the next block's first line, where it runs to the right edge: at 714px wide 4 cases ("The last chapter...",
  "Found the expl...", "The build brok...", "Remembered to ..."), 8 to 11px across and the whole line high; the gap
  there is 0.2em. At 560, 460 and 360px 3 to 7 cases each. (b) The next untitled entry's time, 8.5px across and 0.6 to
  3.2px into its line box (not the digits). At 848px and wider: none (the bin is in the side margin).
- The phone rule's `.add-entry, .gap-add, .feed-more` keep their 44px: the card names the two bars.

### Deviations from Plan
- None.
