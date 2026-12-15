# FE_02_adding-and-editing-in-place: Adding And Editing In Place

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md)  
> **Plan**: [PLAN.md](./PLAN.md)

---

## Objective

Put the page's add controls on the line under each day, add the two new ways in (between entries, a time on an untimed
entry), and offer Add to chat on an entry and on a day.

---

## Context

Writing in place already works and stays as it is: a press on a title, a time or a paragraph opens it, with the keys in
`src/view/editor-keys.ts` and the drag in `src/view/drag.ts`. A draft with no words already goes away
(`src/view/drafts.ts`); D9 asks that this hold for every new way in, Esc included. The mock-up's controls are live, so
each behaviour below can be tried there.

**Read FE_01's notes in TASK-STATUS.md before starting.**

---

## Inputs

- **Files to modify**: `src/view/days.ts`, `src/view/feed.ts`, `src/view/drafts.ts`, `src/view/journal.ts`,
  `src/view/chips.ts`, `src/view/drag.ts` (the handle's place only), `src/view/css/sheet.css`, `writing.css`,
  `phone.css`, `drag.css`; `src/view/icons.ts`; `words/words.json`; `tests/view/**`; `docs/specification/plugin.md`
  (§ The view). The engine's routes or resolve only if a step below proves they must change: say so first.
- **Files to reference**: `docs/design/mockup/journal-layout.html`; `src/view/specs.ts` (`timeNow`, `timeSwitch`);
  `src/view/move.ts` (`moveEditOf`); `src/format/entries.ts` (`placesFor`); `src/engine/resolve.ts`
- **Shared artifacts to reuse**: FE_01's day markup and its options module. Import; do not re-create.
- **Skills**: `cortex-architecture`, `cortex-docs`

---

## Steps

1. [ ] **The line under a day** (D8). At rest it shows one faint plus at the writing's left edge, on the hairline, and
   takes no height. Pointing at the line, or focusing into it, shows: **Entry**; an entry timed now, labelled with the
   time itself (`+ 14:05`); and **Page** at the line's end where the next day down is not the day before (it replaces
   the gap marker of `feed.ts`). The room the old controls reserved under a day goes. Today with no page, a day with
   no page, and Day view keep a visible way to start writing.
2. [ ] **Between two entries.** A plus in the gutter, shown faintly while the day is pointed at, adds an untimed entry
   at that place. If the engine can only add at the end and then move (`moveEditOf`), save it as one undoable step; if
   a timed neighbour forbids the place (`placesFor`), do not offer it there.
3. [ ] **A time for an untimed entry.** Pointing at the entry shows `+ time` at the end of its title line; a press
   gives it the time now, editable as any time is. Its drag handle goes, as a timed entry has none.
4. [ ] **Nothing empty is left behind** (D9). A new entry or page with no words goes away on Esc, on Done, and when
   focus leaves it. Prove each way in with a test.
5. [ ] **Add to chat** (D10). A small mark at the end of an entry's line, and by a day's date, shown when pointed at
   or focused, stages that entry or that day (`host.chat.add`). Reuse `blockChip` and `daysChip`; an entry's chip must
   be one `resolve` accepts, within its limits. Hidden while `host.chat` has nowhere to stage.
6. [ ] **Without a pointer.** Where nothing hovers (`@media (hover: none)`), every control above is reachable: follow
   the rule the page already uses for Remove this day. Every control is a button with a spoken name from
   `words/words.json`, in Tab order, with the page's focus ring.
7. [ ] **The spec.** § The view says what each control does, each claim held to a symbol and a named test.

---

## Validation

- [ ] `npm test`, `npm run check`, `npm run build:plugin` clean
- [ ] On the dev page: each way in adds what it says, and leaves nothing when left empty; undo takes back one step
- [ ] The page's height does not change when the controls appear; nothing moves under the pointer
- [ ] A keyboard alone can add an entry, a timed entry, a page, an entry between two others, and stage an entry for chat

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
- None / [what you noticed that this task didn't ask about]

### Deviations from Plan
- None / [Describe if any, and why approved]
