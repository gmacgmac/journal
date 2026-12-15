# FMT_03_stored-entry-ids: Stored Entry Ids

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md)  
> **Plan**: [PLAN.md](./PLAN.md)

---

## Objective

Give every entry an id that is kept in its day file and never changes while the entry exists, without making a file
written by hand or by another tool invalid.

---

## Context

Today an entry's id is its heading's key: the hash of the heading's text and a count (`keyedBlocks`,
`src/format/blocks.ts`; `EntrySpan.id`, `src/format/entries.ts`). Retiming or retitling an entry gives it a new id,
and a bot's next call fails on the old one. `src/format/day.ts` says a day file has "No front matter, no IDs, no HTML";
D15 reverses that for one marker, and nothing else. Block keys stay as they are: they are the page's screen keys, and
the page reads again after every change.

---

## Inputs

- **Files to modify**: `src/format/day.ts`, `entries.ts`, `blocks.ts`, `index.ts`; `src/store/` (where a day is
  written: `planEdit`, `applyEdit`, `writeDay`, `src/store/edits.ts`); `src/view/specs.ts` (`headingMarkdown`),
  `src/view/days.ts`, `src/view/dom-tree.ts`, `src/view/move.ts` where a heading's text is read or written;
  `src/view/pdf.ts` and `print.css` only if a marker could reach paper; `tests/format.test.ts`, `tests/store.test.ts`,
  `tests/fixtures/`, `tests/view/**`; `docs/specification/plugin.md` (§ The data)
- **Files to reference**: `src/engine/tools/write.ts` and `read.ts` (they read ids; API_04 changes them, not this
  task, beyond keeping them working); `src/format/chips.ts`, `src/engine/resolve.ts` (what a stored reference holds);
  `src/seam.ts`
- **Skills**: `cortex-architecture`, `cortex-docs`

---

## Steps

1. [ ] **The marker** (P1). An entry's heading line may end with one hidden comment that holds its id:
   `## 09:30 · Title <!-- … -->`. Fix the id's shape (short; lowercase letters, digits and a hyphen) and the comment's
   exact form in one place in `src/format/`, with a function to read it and one to write it. Nothing else of the day
   file changes: a comment anywhere else is treated exactly as it is today.
2. [ ] **Reading.** `entryOf` and `entriesOf` give an entry's time and title without the marker, and its id: the
   stored one, or, with none, a derived one (today's rule, worked out from the heading without a marker). An id is
   unique in its day: a second entry carrying an id already seen in the file is read as having none, and a derived id
   never equals a stored one.
3. [ ] **Writing** (P2). Whenever a day is saved for any reason, every entry in it with no stored id is given its
   derived id as its marker, the same value a reader would have been told before the save. A day is never written
   because it was read. A file with no markers stays valid (D16), and so does one whose markers were deleted by hand:
   those entries simply get ids again.
4. [ ] **The id stays.** Retiming, retitling, moving (`moveEditOf`) and editing an entry in the page all keep its
   marker. The page never shows the marker, never lets it be typed over, and never loses it on a round trip through
   the editor (`dom-tree.ts`, `headingMarkdown`). It never reaches a PDF or a chip's text.
5. [ ] **What already holds a reference.** Find everything stored or sent that names an entry or a block (chips,
   refs in events, `reveal`): say in your notes what each holds, and make sure a reference made before this change
   still resolves or is refused in the plain words it is today.
6. [ ] **The seam.** Decide whether this changes what `plugin.d.ts` or the spec promises a host. If `SEAM`
   (`src/seam.ts`) must move, STOP and tell GM: nclite pins that number.
7. [ ] **Proof and spec.** Tests that run it: an id survives a retime, a retitle, a move and a body edit; an entry
   written by hand gets an id on the next save and keeps the id a reader saw; a copied marker is not trusted twice; a
   file with markers and one without both read with no problems; the marker is counted by `MAX_DAY_BYTES`. Bring
   § The data in line, each claim held to a symbol and a named test.

---

## Validation

- [ ] `npm test`, `npm run check`, `npm run build:plugin` clean; every existing fixture day still reads as it did
- [ ] On the dev page: retime and retitle an entry, then read the day file: one marker, unchanged
- [ ] Open a day file with markers in a plain Markdown preview: no id shows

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
