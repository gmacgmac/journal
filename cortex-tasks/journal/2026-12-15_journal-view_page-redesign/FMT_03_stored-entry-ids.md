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

1. [x] **The marker** (P1). An entry's heading line may end with one hidden comment that holds its id:
   `## 09:30 · Title <!-- … -->`. Fix the id's shape (short; lowercase letters, digits and a hyphen) and the comment's
   exact form in one place in `src/format/`, with a function to read it and one to write it. Nothing else of the day
   file changes: a comment anywhere else is treated exactly as it is today.
2. [x] **Reading.** `entryOf` and `entriesOf` give an entry's time and title without the marker, and its id: the
   stored one, or, with none, a derived one (today's rule, worked out from the heading without a marker). An id is
   unique in its day: a second entry carrying an id already seen in the file is read as having none, and a derived id
   never equals a stored one.
3. [x] **Writing** (P2). Whenever a day is saved for any reason, every entry in it with no stored id is given its
   derived id as its marker, the same value a reader would have been told before the save. A day is never written
   because it was read. A file with no markers stays valid (D16), and so does one whose markers were deleted by hand:
   those entries simply get ids again.
4. [ ] **The id stays.** Retiming, retitling, moving (`moveEditOf`) and editing an entry in the page all keep its
   marker. The page never shows the marker, never lets it be typed over, and never loses it on a round trip through
   the editor (`dom-tree.ts`, `headingMarkdown`). It never reaches a PDF or a chip's text.
5. [x] **What already holds a reference.** Find everything stored or sent that names an entry or a block (chips,
   refs in events, `reveal`): say in your notes what each holds, and make sure a reference made before this change
   still resolves or is refused in the plain words it is today.
6. [x] **The seam.** Decide whether this changes what `plugin.d.ts` or the spec promises a host. If `SEAM`
   (`src/seam.ts`) must move, STOP and tell GM: nclite pins that number.
7. [x] **Proof and spec.** Tests that run it: an id survives a retime, a retitle, a move and a body edit; an entry
   written by hand gets an id on the next save and keeps the id a reader saw; a copied marker is not trusted twice; a
   file with markers and one without both read with no problems; the marker is counted by `MAX_DAY_BYTES`. Bring
   § The data in line, each claim held to a symbol and a named test.

---

## Validation

- [ ] `npm test`, `npm run check`, `npm run build:plugin` clean; every existing fixture day still reads as it did
- [x] On the dev page: retime and retitle an entry, then read the day file: one marker, unchanged
- [x] Open a day file with markers in a plain Markdown preview: no id shows (pandoc's CommonMark and GFM readers; no windowed previewer)

---

## Implementation Notes

_To be completed by agent after task completion._
_Re-run? Add a `### Run N` block below the last one; never overwrite an earlier run._

**Status**: Deviation (the work is done and proven; the suite is green only with a patch to two test files this task does not own)  
**Completed**: 2026-12-15 23:10  

### The design, in one paragraph
An entry's id is a comment that ends its heading line: `## 09:30 · Title <!-- id:1f3a9c0e-0 -->`. Its form is declared
once (`readId`, `writeId`, `ID_RE`, `src/format/blocks.ts`). **A heading's block is given without its marker**
(`blocksOf`): its `text` and its key are its words, and its `end` still covers the whole line. Everything else follows
from that one cut: the page, a `block` chip, a PDF and the drag never hold a marker because they are never sent one; a
heading replaced in the editor takes the place of the old words and the line keeps its id; and storing an id changes no
block's key, so nothing on the page is redrawn and no reference made before dies. Every save gives the day its ids first
(`withIds`) and plans the edit on that (`plan`, `src/store/edits.ts`), so an entry keeps the id a reader was told.

### Changes Made
- `src/format/blocks.ts`: the marker (`readId`, `writeId`, `ID_RE`); `blocksOf` cuts it off an entry heading's `text`.
- `src/format/day.ts`: the file's rules name the one id; `entryOf` reads a line with or without a marker, and gives `id`.
- `src/format/entries.ts`: `entrySpans` works out ids (stored, first holder only; else the heading's key, or the next key
  free); `entrySpansOf` reads the stored ones from the file's text; `withIds` (what a save writes) and `withoutIds`.
- `src/store/edits.ts`: `plan` gives the day its ids before planning; `checked` gives them to what the edit added;
  `planReplace` keeps a heading line's id; `planRange` lets a range end on a heading as the page shows it; `keyed`:
  a `move` and a `remove` name an entry by its heading's key (what the page has always sent).
- `src/engine/tools/write.ts` (API_04's, one line): `changeBlock` finds its block in `withIds(day.text)`, so the place it
  answers with is the place in what is saved. Nothing else there changed.
- `src/view/editor.ts`: `idShift`, used in `save`: the save that stores a day's ids moves every place under them, and the
  caret landed nowhere. Also FE_02-R3 (below).
- `src/view/specs.ts`: FE_02-R3; one comment. `days.ts`, `dom-tree.ts`, `move.ts`, `pdf.ts`, `print.css`: not touched,
  since no marker reaches them.
- Tests: `tests/format.test.ts` (13 new), `tests/store.test.ts` (8 new; the old ones compare the writing, ids set aside),
  `tests/view/ids.test.ts` (new, 8), `tests/view/adding.test.ts` (1 new, R3), `tests/view/fake-host.ts` (`written`).
- `docs/specification/plugin.md` § The data: five bullets rewritten or added, each held to a symbol and named tests.

### Step 5: what already holds a reference
| What | Holds | After this change |
|---|---|---|
| A `block` chip's ref, and a change line's `reveal` (`BlockRef`, `src/seam-types.ts`; `blockChip`, `src/view/chips.ts`; `save`, `src/engine/tools/write.ts`) | `{ date, key }`: a block's key | Resolves as before. A heading's key is its words' hash, with or without a marker, so a ref made before is not broken by the save that stores ids. A block whose words changed is refused `gone` in the same words (`journal.chip.gone`). |
| A `days` chip's ref, a watch event, a change line with no block | `{ from, to }`, `{ date }` | Names days only: untouched. |
| `reveal(ref)` (`readReveal`, `src/view/reveal.ts`) | The three shapes above | Untouched: `KEY_RE` is as it was. |
| A tool's `entry` (`anchor`, `src/engine/tools/schemas.ts`) | An entry's id, pattern `KEY_RE` | An id read before this change was its heading's key. An entry with no marker still answers to that key, so the id still names it, and a save then stores it. An id's shape is a key's (`ID_RE`), so the schema is right as it stands. |
| The page's `move` and `remove` (`moveEditOf`, `removeSeen`) | The heading's key and the blocks' keys, as seen | Untouched: the engine matches the heading's key (`keyed`). Never stored. |
| The view's `host.store` (`place.ts`, `options.ts`, `pdf.ts`) | Dates and options | Names no entry or block. |

### Step 6: the seam
**`SEAM` stays 2: no type in `src/seam-types.ts` changes.** What a host is told changes in two sentences of that file's
comments, which this task does not own (Requests, 3): `Block`'s "its source text" (an entry heading's is now without its
marker, and `end - start` can be more than `text.length`), and `WriteResult.entry`'s "(its heading's key)" (it is the
stored id). `Day.version` is still the sha256 of the file. If GM reads a `Block` whose `text` is not its slice as a
breaking change, the number moves and nclite's pin with it: that is his call, not made here.

### Validation
- `npm run check` and `npm run build:plugin`: clean.
- `npm test`: 370 of 380 pass in the tree as left. The 10 that fail are in `tests/tools.test.ts` (7) and
  `tests/routes.test.ts` (3), which this task does not own: each compares a file's bytes after a save with bytes that have
  no marker. `FMT_03_engine-tests.patch`, beside this file, changes those expectations and nothing else; with it applied
  the suite is 380 of 380 (run in place before the two files were put back, and again on a copy).
- Every fixture day reads as it did: `tests/format.test.ts` "a day with markers and the same day without both keep the
  rules, and read as the same entries" runs over all of `tests/fixtures/days/`. No fixture was changed.
- **Seen on the dev page** (my own server on 5193, stopped by its process id; `dev/data/` copied first and put back,
  `diff -r` clean), before `planRange` was last changed, which tests alone hold: on 3 November, which had no ids, a
  heading retitled and retimed (20:00 Called home to 20:30 Rang home), then retimed again to 08:00, which moved it above
  09:30. The file after each save: one marker to an entry, `d4ed165a-0` and `67a83f3f-0` both times, which are the ids
  `entriesOf` gave for the file before any save. The page showed no marker (`main.innerText` searched), and focus came
  back to the heading after both saves.
- **Markdown preview**: `pandoc -f commonmark` and `-f gfm` keep the marker as an HTML comment inside the `h2`, and the
  plain-text rendering shows no id. Not seen in a windowed previewer (VS Code, Obsidian, GitHub): none was opened.

### FE_02-R3: the bar's Add time on a saved entry with no time
Handled, in the two files named. `timeSwitch` (`src/view/specs.ts`) arms the time's place when it shows it, as
`addTitle` arms a title; `arm` (`src/view/editor.ts`) now arms an element once, since `giveTime` (`journal.ts`) arms the
same place itself and a second arming would hear every key twice. Proven by `tests/view/adding.test.ts` "the bar’s Add
time, on a heading already open, shows the time as a field with the caret in it, and what is typed there is saved",
which fails with the fix taken out.

### Issues & Resolutions
- **The page's marker handling was planned in `dom-tree.ts` and `headingMarkdown`; it is in `blocksOf` instead.** With the
  marker in a block's text, six files outside this task read it as words: `drafts.ts` (a new entry is found again by its
  heading's text), `chips.ts` (a chip's label), `journal.ts` (a chip's detail), `bar.ts` (the clash preview), `drag.ts`
  and `resolve.ts`; and every heading's key would have changed on the save that stored its id, which redraws the page and
  kills every `block` chip of a heading. Cutting the marker off where blocks are made needs none of them changed.
- **`drag.ts` holds that an entry's id is its heading's key** (`ready`). It is not this task's file, so `entrySpans`
  read from blocks alone, as the page reads a day, still gives the key, and the engine matches a `move` and a `remove` by
  the heading's key. The stored id is read from the file's text (`entrySpansOf`, `entriesOf`). See Open Items, 2.
- **The save that stores ids moves every offset under them**, and the page lands its caret by offsets it held before the
  save. Two of FE_02's tests failed on it. `idShift` (`editor.ts`) moves the places an edit names by the markers written
  above them, counted from the answer; four tests fail without it.
- **A `range` names bytes of the file as it was read**, and every other edit is planned on the day with its ids. So a
  range is held to the file's bytes, then made in the day with its ids, its two places moved past the markers written
  before them (`withIdsAt`, `planRange`): it starts after the marker of a heading it follows and ends before the marker
  of one it ends on. An entry written between two others under the very heading they have takes no id of theirs, and a
  range that changes a title's words keeps the line's id (`tests/store.test.ts` "entries under one heading keep the ids
  they were read with when one of them goes, moves or loses its heading").
- **A triple-click aimed at an entry's time removed the entry** on the dev page (800px frame): Delete's bin sits over the
  time there, FE_01's open question. The day was put back from the copy. Nothing of this task's.
- **Long File Strategy**: `tests/view/ids.test.ts` (about 150 lines) and the new blocks of `tests/store.test.ts` (about
  140) and `tests/format.test.ts` (about 115) were single writes. No connection reset happened; reported as the rule asks. These notes were written in chunks.

### Caught Beyond the Brief
1. **An undo no longer puts a day that held no ids back to the byte.** It puts the bytes back and the save then stores
   each entry's id, the same ids as before. On a day that already holds its ids, an undo is exact as it was. This follows
   from step 3 ("saved for any reason"); it changes what `tests/routes.test.ts` "every saved edit answers its undo, and
   the undo puts the bytes back" promises, and § Routes with it. GM may prefer an undo to be exempt: then the entry FE_02
   writes between two others (also a `range`) would not be given its id by its own save.
2. **A bot sees the markers**: `read_days`' `text` is the file as it is. Its tool words tell it to give a block "exactly as
   read_days showed it", and a heading copied with its marker is refused `no-block`, because a heading's block has none
   (`anchored`, `src/engine/tools/write.ts`). One line there fixes it (Requests, 2). Until then a bot can change a saved
   entry's heading only by leaving the marker off.
3. **A `range` that puts words straight after a heading's last word, on a line with no stored id, lands them after the
   marker.** No edit the page or an undo sends does that (an undo is worked out on a saved day, whose lines all hold
   their ids), but a tool that builds its own `range` could. API_04: change an entry through `replace`, `insert` and
   `remove`; they name blocks, and need no arithmetic.
4. **A day within a marker's length of `MAX_DAY_BYTES` that holds no ids takes no save** until one makes room: each id
   costs about 23 bytes, an entry. It still reads. Proven, and said in § The data.
5. **An id is unique in its day, not in the journal**: two days that each have `## Notes` give it the same id. A
   reference that names an entry must carry its date (O1's chip).
6. **An id says something of the heading it was first saved under**: it is that heading's 32-bit hash, kept after a
   retitle. Anyone who can read the file can already read the entry, so this tells them little; it follows from P2.
7. **Two copies of one day with no ids, saved on two machines, get the same ids**, since an id is worked out from the
   text alone: a sync tool sees one change, not a conflict of markers.
8. **A marker shows in a source editor**, as `##` does: it is hidden only where Markdown is rendered.
9. `skill/SKILL.md` says "No HTML and no front matter", and nothing of the marker (API_04's file).

### Deviations from Plan
1. **Two test files outside this task must change for `npm test` to pass**: `tests/tools.test.ts` and
   `tests/routes.test.ts` assert file bytes with no marker after a save, which step 3 makes untrue. Not edited: the
   change is `FMT_03_engine-tests.patch` in this folder (`git apply` it from the repo's root; 380 of 380 with it).
2. **The marker is cut off in `blocksOf`, not in `dom-tree.ts` and `headingMarkdown`** (Issues, 1). No view file reads or
   writes a marker.
3. **`src/view/editor.ts`, granted for FE_02-R3, also holds `idShift`** (Issues, 3): without it this task breaks the
   caret's landing, and two of FE_02's tests.
4. **Step 4, "never a chip's text", is met for `block` chips and not for `days` chips**: their text is the whole file
   (`days`, `src/engine/resolve.ts`, not this task's). `withoutIds` is there for it (Requests, 1).
5. **The page names an entry by its heading's key, the bot by its stored id** (Issues, 2). The plan did not say which.

### Requests (files this task does not own)
1. `src/engine/resolve.ts` (`days`): send `withoutIds(file.text)`; a `days` chip's text holds markers until then.
   Blocking for the set. `tests/resolve.test.ts` wants one test with it.
2. `src/engine/tools/write.ts` (`anchored`): match a heading by `readId(want).text`, so a heading given with its marker
   is found. Blocking for API_04. `tests/tools.test.ts` wants one test with it.
3. `src/seam-types.ts`: three comments (`Block`, `WriteResult.entry`, `Edit`'s "by its id" for `move` and `remove`).
4. `tests/tools.test.ts`, `tests/routes.test.ts`: apply `FMT_03_engine-tests.patch`. Blocking: the suite is red without.
5. `docs/specification/plugin.md` § Routes, § Tools, § The view: claims this change made untrue or loose: "name an entry
   or a block by its id" and "its id and `blocks`" for `move` and `remove` (it is the heading's key); "succeeds with the
   file's text untouched, to the byte" for a move to where the entry is (ids are stored); the undo claims of
   `tests/routes.test.ts`; "Removing an entry names it by its id". For the doc audit.
6. `src/view/drag.ts` (`ready`, `drop`), `src/view/move.ts`, `src/format/entries.ts`: once the page is sent stored ids
   (O1), compare `entries[i].blocks[0].key`, not `.id`. Not blocking.

### Open Items
1. Whether an undo should store ids on a day that held none (Caught, 1). GM's.
2. How the page learns an entry's stored id for O1: a `Block` has no field for it and holds no marker. One more field on
   an entry heading's block (`id`, a seam addition, not a break) is the small way; then Requests, 6.
