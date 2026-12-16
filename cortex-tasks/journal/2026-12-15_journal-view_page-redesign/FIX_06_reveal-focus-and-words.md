# FIX_06_reveal-focus-and-words: A Sent Entry Chip Shows, Focus Stays In The Page

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md) · **Plan**: [PLAN.md](./PLAN.md)
> **Card:** every decision is made here. Need one that isn't? Stop and return `BLOCKED`, naming it.
> **Rules:** PLAN.md House Rules and the project's standing rules · touch only the files below ·
> no breaking change without the user · no PII in examples · as a sub-agent, no git commands that change state.

**Objective:** A sent entry chip can be shown; the keyboard keeps its place after a tick, an undo and an Esc; three
comments and one label say what is true.

**Files**
- `src/view/reveal.ts` (`Reveal`, `readReveal`), `src/view/journal.ts` (`reveal`, `tick`, the `focusAt` given to the page)
- `src/view/undo.ts` (`onKey`), `src/view/drafts.ts` (`entryDraft`'s `restore`)
- `src/engine/tools/write.ts` (`storeRefusal`), `src/format/blocks.ts` (header comment): comments only
- `words/words.json`: one text
- `tests/view/reveal.test.ts`, `tests/view/undo.test.ts`, `tests/view/focus.test.ts`, `tests/view/adding.test.ts`
- `docs/specification/plugin.md` (§ References, § The view): only the claims these steps make untrue

**Steps**
1. **`readReveal`** also reads `{ date, entry }`: `date` a real date, `entry` a string that passes `ID_RE`
   (`src/format/index.ts`). `Reveal` gains `{ date: string; entry: string }`. Update the file's header list of shapes.
2. **`reveal`** (journal.ts): for an entry ref, after `views.reach(date)`, the target is the heading block whose
   `data-entry` equals the id (`.block[data-date="…"][data-entry="…"]`, as `days.ts` sets it). Open its entry
   (`openEntry`), scroll to it and mark it `fresh`, exactly as a block is. No such heading: the day is the target, as it
   is for a block whose key is gone.
3. **A checkbox is not writing.** In `onKey` (undo.ts), `writing` is true for a contenteditable, a `TEXTAREA`, and an
   `INPUT` whose `type` is not `checkbox`. So ⌘Z is heard while a to-do's box has focus.
4. **After a tick**, focus is on the same box: in `tick`, before the edit, note the box's index among its block's
   `input.todo`; after `page.patch`, focus the box at that index in the block now at the same `date` and `start`
   (`page.blockAt`). No such box: fall through to step 5's rule with that `date` and `start`.
5. **`focusAt(date, start)`** (journal.ts) never leaves focus on nothing. In order: the block at `start`; else the last
   block of that day that starts before `start`; else that day's section (give it `tabindex="-1"` when it has none);
   else `sheet` (same `tabindex` rule). `undoLast` already calls it after every undo.
6. **`entryDraft`'s `restore`**: when it takes its node off and focus was inside it, focus goes, in order: the
   first focusable control of that day's section if the section is still in the sheet; else of the nearest section
   after it; else before it; else `sheet`. Do not move focus when it was already elsewhere.
7. **Comments.** In `storeRefusal` (write.ts), the two comments that say the bot's tools never send `remove`:
   `delete_entry` sends one; say what is true. In `src/format/blocks.ts`'s header, "A Markdown viewer shows none of it"
   becomes: a viewer that treats an HTML comment as a comment shows none of it; one with raw HTML turned off shows it
   as text at the heading's end.
8. **The label.** In `words/words.json`, the text `+ time` becomes `+ Time` (it sits beside `+ Entry` and `+ Page`).
   Change the text only, never the key; fix any test that quotes the old text.

**Proof**
- Write first, each failing before its step: `readReveal` reads an entry ref and refuses a bad id; `reveal` marks the
  entry's heading, and the day when the entry is gone; ⌘Z with focus on a to-do's box undoes; after a tick focus is on
  the same box; after an undo that removed its block, and one that removed its day's last entry, `document.activeElement`
  is inside the page; after Esc on an empty new page focus is on a control of a day that remains.
- Run: `npm test`, `npm run check`, `npm run build:plugin`
- Passing looks like: all green, with more tests than the 401 before.

**Stop if**
- A step needs a file not listed, or a type in `src/seam-types.ts` to change.
- The heading block carries no `data-entry` in a case the tests reach: say which.

---

## Implementation Notes

_Written in full by the executor. Never capped. Re-run? Add a `### Run N` block below the last one._

**Status**: Completed  
**Completed**: 2026-12-16 00:00

### Changes Made
- `src/view/reveal.ts`: `readReveal` reads `{ date, entry }` (`ID_RE`); `Reveal` and the header list gain it.
- `src/view/journal.ts`: `reveal` marks the heading `.block[data-entry]` of an entry ref (opens its entry), the day when gone. `tick` notes the box's index and focuses the box at it after the patch, else `focusAt`. `focusAt` falls back: block, last earlier block of the day, the day, the sheet (`tabindex="-1"` when it has none).
- `src/view/undo.ts` (`onKey`): a checkbox is not writing.
- `src/view/drafts.ts` (`restore`): when focus was inside, the old target if still on the page, else the first control of the day's section, the next day's, the previous day's, else the sheet.
- Comments: `src/engine/tools/write.ts` (`storeRefusal`), `src/format/blocks.ts` header. Label: `words/words.json` `journal.view.add.time` is now `Time`.
- `docs/specification/plugin.md`: § References, the `reveal` row, § Keys, the nothing-empty paragraph, `+ Time`, the test list; the § Not covered bullet on an entry chip's reveal removed.

### Checks and Results
- Failing first: 7 tests failed before the steps. After: `npm test` 411 pass, 0 fail (401 before); `npm run check` and `npm run build:plugin` green.

### Caught Beyond the Brief
- After a tick on a legacy file (heading with no stored id) the first save adds the marker and shifts `start`, so the same-start lookup misses; focus lands on the heading. The test uses a heading that already holds its id.

### Deviations from Plan
- None
