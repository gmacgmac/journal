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

1. [x] **Delete's bin covers nothing** (P5). The bin stays on the corner of the block being written in (GM,
   2026-11-09; `src/view/bar.ts`). While a block is written in, whatever sits at the end of its first line (a time,
   `+ Time`, the chat mark) moves left by the bin's width, so the bin never lies over it, at any pane width. Nothing
   else on the page moves, and it goes back when writing ends. Prove it by measure at 848, 560 and 400px: the bin's box
   and the time's box do not overlap, for a timed title, an untitled timed entry, and a new timed entry.
2. [x] **Compact days open and close** (P6). Under compact days every entry has one small control at the end of its
   line that opens and closes it, a button with `aria-expanded` and a spoken name from `words/words.json`. A closed
   entry that hides anything shows it (the control itself is the sign); an entry with nothing more to show has none.
   Esc, with focus in an open entry and nothing being written, closes it. A press on a closed entry's words still opens
   it, as FE_01 built.
3. [x] **The month stays in sight** (P7). The month line stays at the top of the page while its month's days scroll
   under it, on the page's own ground so no writing shows through, and the date in the margin sits below it. Opening
   the pane on any day shows that day's month line. In Day it shows as FE_01 left it.
4. [x] **One toolbar, one height** (D13, D17). The Journal's own toolbar is one row of one height in Journal and in
   Day at every width down to 340px, as the mock-up's header is:
   - the view toggle (one control, filled; a press swaps Journal and Day);
   - in Day, the day beside it, which opens a panel holding the day picker, the days either side and Today; short of
     room it stacks the weekday over the day and month, one size and style, centred, inside the control's own height;
   - Page, PDF and the cog keep their icons and drop their words when room is short;
   - no control changes height or pushes a neighbour taller when another comes or goes.
   Prove it by measure: the toolbar's height and the toggle's are equal in Journal and Day at 848, 560, 460 and 360px.
   Keep the controls as one list built from the place (`Place`, `src/view/place.ts`), so FE_05 can hand the same list to
   the app's header.
5. [x] **Keyboard and phone.** Everything above is a named button in Tab order with the page's ring, and reachable
   where nothing hovers.
6. [x] **The spec.** § The view and § The look say what is built, each claim held to a symbol and a named test.

---

## Validation

- [x] `npm test`, `npm run check`, `npm run build:plugin` clean
- [x] On the dev page, light and dark, each face: steps 1, 3 and 4 measured as they say; step 2 worked by keyboard alone
- [x] Nothing FE_01, FE_02 or FIX_06 built changes behaviour: their tests pass unedited, or each edit is explained

---

## Implementation Notes

_To be completed by agent after task completion._
_Re-run? Add a `### Run N` block below the last one; never overwrite an earlier run._

**Status**: Completed  
**Completed**: 2026-12-16 15:40  

### Changes Made
- **Bin (P5)**: `src/view/css/writing.css` (container `max-width: 807px`): while an entry's heading or its first block is
  written in, Add to chat (hidden then) moves to the line's end under the bin (`order: 9`), so the time, + time and the
  open control move left into its room; the title keeps its width. A draft's time keeps `--journal-bin` of room
  (`--journal-bin`, `root.css`; `.block-bin` sized by it, `bar.css`). `sheet.css`: an entry's Add to chat keeps its room
  (`visibility: hidden`) where the host has no chat.
- **Compact days (P6)**: `.entry-open` on every entry heading (`blockElement`, `src/view/days.ts`), last on its line, a
  button with `aria-expanded` and `journal.view.entry.whole`; `closeEntry`, `markOpen` sets `has-more` (`hidesMore`:
  structure, or a first part past two lines, measured) and `aria-expanded`; `markEntries` re-measures from a
  `ResizeObserver` on the sheet (`journal.ts`). Press toggles; Esc (focus in an open entry, no session) closes and focuses
  the control. CSS in `sheet.css` (chevron down closed, up open; seen only with `has-more`; room always kept).
- **Month line (P7)**: `sheet.css`: sticky in the running journal on `--journal-page` (ground 48px either side),
  `--journal-month-h` (`root.css`), `scroll-padding-top` on the paper, margin date 14px under it, `.paper` isolated;
  `scrolled` (`views.ts`) takes the place under the line.
- **Toolbar (D13, D17)**: `src/view/toolbar.ts` rewritten round `controlsOf(place, today, { pdf })` (`ToolbarControl`):
  one filled toggle (`swap` icon, `icons.ts`; word = view shown), the day (weekday or Today + day month, `.day-pick`),
  Page, PDF, cog; each drawn once, `show` applies the list. Day's panel: `DayPicker.day` (`day-picker.ts`): day before /
  Today / day after over the calendar; a step keeps it open on the new day. One height: `--journal-tool-h` (`root.css`,
  `phone.css`); narrow stacks the day; no second row. The cog's two rules moved from `sheet.css` to `root.css` (FE_02-R1).
- **FIX_06-N1**: `tick` (`journal.ts`) finds the block again by its place among its day's blocks (`writtenIn`), not by
  offset.
- Words: `journal.view.entry.whole`. Spec: `docs/specification/plugin.md` § The view (Journal and Day bullets, Compact
  days, Asking for a day, The toolbar, Delete's bin, Keys), § The look (compact, month line, toolbar), § Words, § Not
  covered (measures; the compact bullet removed, now untrue).
- Tests: `tests/view/toolbar.test.ts` (new); `compact.test.ts` (+2), `focus.test.ts` (+1, written failing first),
  `adding.test.ts` (+2 stylesheet checks).

### Issues & Resolutions
- `idShift` is private to `editor.ts` (not exported, and the file was not mine to change): followed its reasoning, not
  its code. A tick adds no block, so the block is found by its index among the day's saved blocks.
- Tests edited (explained): `mount.test.ts` (the toggle test rewritten: there are no per-view names to press; the Day
  test opens the panel before stepping, and Today is now disabled rather than hidden; the place test opens the panel),
  `page-changed.test.ts` (opens the panel before a step and before Today; the second pick press removed, since the panel
  is already open), `adding.test.ts` (`.views` in place of `.view-opt`; `entry-open` in the list of controls). The toggle
  keeps `data-view`, now naming the view a press shows, so every `[data-view="day"]` press in the tests stands.
- The fake DOM has no `:disabled` or `lastElementChild`; worked round in code and test.

### Caught Beyond the Brief
- The bin also covered the heading's time while the entry's **first paragraph** was written in (it reaches 13.5px over the
  block's top): handled by the same rule (`:has(+ .block.editing)`).
- Writing in a second or later paragraph, the bin's top can still lie over the last line of the paragraph above where
  that line runs to the right edge. Not asked; not changed.
- The toolbar's day once read "MON": the page's `.day-wd` rule reached it; its spans are `pick-wd`, `pick-dm`.

### Deviations from Plan
- Step 1 says the end of the line moves left "by the bin's width": it moves by Add to chat's room (25px at text scale 1;
  enough to clear the bin, which reaches 16.5px in), because moving it a full 30px would overlap the title's field. The
  brief's measure (no overlap at 848, 560, 400) holds.
- Step 2's measure of "more than two lines" runs only in a browser; in the fake DOM it is structure only.

### Verification (dev page, own server on 5193, stopped after; `dev/data/` compared equal)
- Bin: no overlap of bin and time at 848, 560, 400px for a timed title (heading and first paragraph), an untitled timed
  entry (heading and paragraph) and a new timed entry; light and dark, all four faces, and nclite colours.
- Month: stuck at the top, page ground, in each face and mode; reopened on 28 Oct, the line read October 2026 with the day
  under it.
- Toolbar: `.journal-tools` 49px and toggle 32px at 848 and 560; 61px and 44px at 460, 400, 360 and 340; equal in Journal
  and Day, one row, no overflow; all faces, both modes, nclite colours.
- Compact by keyboard alone: Tab to the control, Enter opens (`aria-expanded` true), Esc closes, focus on the control
  with the ring.
