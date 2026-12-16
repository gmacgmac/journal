# FIX_07_bin-compact-month-and-toolbar: Nothing Covered, Nothing Lost From Sight, One Toolbar Height

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md)  
> **Plan**: [PLAN.md](./PLAN.md)

---

## Objective

Close the four things the page still gets wrong for a person: Delete's bin covering a time, compact days that cannot be
closed, a month that scrolls out of sight, and a toolbar that grows taller in Day.

---

## Context

Each is a finding of FE_01, FE_02 or VERIFY_01 (their notes say where and how it was seen). What to build is decided
below (PLAN.md § Decisions, D17 and P5 to P8); how is yours. The mock-up's header row
(`docs/design/mockup/journal-layout.html`, its Pane width slider) shows the toolbar's target at every width.

**Read FIX_06's notes in TASK-STATUS.md before starting.**

---

## Inputs

- **Files to modify**: `src/view/bar.ts`, `src/view/toolbar.ts`, `src/view/day-picker.ts`, `src/view/days.ts`,
  `src/view/feed.ts`, `src/view/journal.ts`, `src/view/views.ts`, `src/view/icons.ts`; `src/view/css/bar.css`,
  `sheet.css`, `writing.css`, `phone.css`, `root.css`; `words/words.json`; `tests/view/**`;
  `docs/specification/plugin.md` (§ The view, § The look)
- **Files to reference**: the mock-up; `src/view/options.ts`; `src/ui/date-pick/`
- **Skills**: `cortex-architecture`, `cortex-docs`

---

## Steps

1. [ ] **Delete's bin covers nothing** (P5). The bin stays on the corner of the block being written in (GM,
   2026-11-09; `src/view/bar.ts`). While a block is written in, whatever sits at the end of its first line (a time,
   `+ Time`, the chat mark) moves left by the bin's width, so the bin never lies over it, at any pane width. Nothing
   else on the page moves, and it goes back when writing ends. Prove it by measure at 848, 560 and 400px: the bin's box
   and the time's box do not overlap, for a timed title, an untitled timed entry, and a new timed entry.
2. [ ] **Compact days open and close** (P6). Under compact days every entry has one small control at the end of its
   line that opens and closes it, a button with `aria-expanded` and a spoken name from `words/words.json`. A closed
   entry that hides anything shows it (the control itself is the sign); an entry with nothing more to show has none.
   Esc, with focus in an open entry and nothing being written, closes it. A press on a closed entry's words still opens
   it, as FE_01 built.
3. [ ] **The month stays in sight** (P7). The month line stays at the top of the page while its month's days scroll
   under it, on the page's own ground so no writing shows through, and the date in the margin sits below it. Opening
   the pane on any day shows that day's month line. In Day it shows as FE_01 left it.
4. [ ] **One toolbar, one height** (D13, D17). The Journal's own toolbar is one row of one height in Journal and in
   Day at every width down to 340px, as the mock-up's header is:
   - the view toggle (one control, filled; a press swaps Journal and Day);
   - in Day, the day beside it, which opens a panel holding the day picker, the days either side and Today; short of
     room it stacks the weekday over the day and month, one size and style, centred, inside the control's own height;
   - Page, PDF and the cog keep their icons and drop their words when room is short;
   - no control changes height or pushes a neighbour taller when another comes or goes.
   Prove it by measure: the toolbar's height and the toggle's are equal in Journal and Day at 848, 560, 460 and 360px.
   Keep the controls as one list built from the place (`Place`, `src/view/place.ts`), so FE_05 can hand the same list to
   the app's header.
5. [ ] **Keyboard and phone.** Everything above is a named button in Tab order with the page's ring, and reachable
   where nothing hovers.
6. [ ] **The spec.** § The view and § The look say what is built, each claim held to a symbol and a named test.

---

## Validation

- [ ] `npm test`, `npm run check`, `npm run build:plugin` clean
- [ ] On the dev page, light and dark, each face: steps 1, 3 and 4 measured as they say; step 2 worked by keyboard alone
- [ ] Nothing FE_01, FE_02 or FIX_06 built changes behaviour: their tests pass unedited, or each edit is explained

---

## Implementation Notes

_To be completed by agent after task completion._
_Re-run? Add a `### Run N` block below the last one; never overwrite an earlier run._

**Status**: Pending  
**Completed**: YYYY-MM-DD HH:MM  

### Changes Made
- 

### Issues & Resolutions
- 

### Caught Beyond the Brief
- None / [what you noticed that this task did not ask about]

### Deviations from Plan
- None / [Describe if any, and why approved]
