---
task_name: Page Redesign, Header Controls And Stored Entry Ids
created: 2026-12-15
completed: 2026-12-17  # Set when ALL tasks reach Completed
status: completed  # planned | in-progress | completed | deferred
categories: [journal-view, journal-format, journal-engine, journal-contract, journal-build]
tracker:             # optional: path#ID[,ID]
base: 46e29ebfbd2b80c1fb7ef5074dd395f2f7c9e906  # the commit the set starts from
---

# Page Redesign, Header Controls And Stored Entry Ids - Task Status

> **Plan**: [PLAN.md](./PLAN.md)  
> **Created**: 2026-12-15

---

## Instructions for Agents

1. **Read PLAN.md first** to understand full context
2. **Read notes from completed tasks** before starting yours
3. **Respect the Wave column** — do not start a task whose wave has not been reached
4. **Reuse Shared Foundations** — check that table before writing a helper, type, or component;
   if it is listed, import it, do not reinvent it
5. **Touch only the files you own** (File Ownership below, or your task's *Files to modify*). Need
   a change elsewhere? List it under `REQUESTS` in your return block — the orchestrator routes it
6. **If you need to deviate, STOP and inform the user**
7. **Update frontmatter `status`** per `cortex-task-exe`'s Task-Set Frontmatter Lifecycle:
   `planned` → `in-progress` when you start. Closing the set (`completed`) is the orchestrator's
   job — or, with no orchestrator, whoever finishes the last row, after the full gates
8. **Update your row** in the Task List table below when you finish
9. **Add implementation notes** to your task file and brief notes here. Re-run? Add a `Run N:`
   line here and a `### Run N` block in your task file; never overwrite an earlier run
10. **No git commands that change state** (commit, merge, branch, stash, checkout) — the
    orchestrator commits each checked task or wave (`cortex-task-exe` § Commits)
11. **Working in a git worktree?** Follow the Where You Work block in your prompt. Edit this file
    and your task file only in the main checkout it names

---

## Task List

| # | ID | Wave | Model | Own worktree | Persona | Task | Status | Notes |
|---|-----|------|-------|--------------|---------|------|--------|-------|
| 1 | FE_01 | 1 | strong | no | Editorial product designer who codes — the writing leads and the date is a signpost; nothing is a pixel off its line, in any face, size or mode. | [The page: layout, type and faces](./FE_01_page-layout-and-type.md) | Completed | Two requests block shipping: the two new licences in the build, and a cog for the options' control (it reads "Settings") |
| 2 | FE_02 | 2 | strong | no | Interaction designer for writing tools — a control appears where the hand already is, takes no room when idle, and works the same from the keyboard and on a phone. | [Adding and editing in place](./FE_02_adding-and-editing-in-place.md) | Completed | FE_01-R1 to R4 handled. Two things for the owner: an entry goes to the chat as one chip for each block, and the contract has no sign of a chat with nowhere to stage |
| 3 | FMT_03 | 3 | strong | no | File-format engineer — a person's file stays theirs: readable anywhere, valid without the app, and never rewritten behind their back. | [Stored entry ids](./FMT_03_stored-entry-ids.md) | Completed | Its patch applied by the orchestrator and every request done (FMT_03-R1 to R7). Done and proven in its own files. `npm test` is red until `FMT_03_engine-tests.patch` (this folder) is applied to two test files it does not own; one request blocks the set (a `days` chip's text) |
| 4 | API_04 | 4 | strong | no | Tool designer for AI agents — an agent working from memory must succeed on the first call, and a refusal must say what to do next. | [Entry-level tools](./API_04_entry-level-tools.md) | Completed | Gates green. Two things to rule or do: `delete_block` now refuses a heading that has writing under it, and the entry chip is live only once `API_04_engine-days.patch` (this folder) is applied to `src/engine/days.ts`, which this task does not own |
| 5 | FE_05 | 5 | strong | no | Plugin engineer on a host contract — use what the host gives, exactly as documented, and keep working on a host that gives less. | [The app's header and cog](./FE_05_app-header-and-cog.md) | Completed | With `host.header` the list goes to the app's header (Add to chat off, options in the cog) and no toolbar row is drawn; without it, the toolbar as before. 444 tests. Seen on the dev page's stand-in at 850 and 400px. Nothing the bot sees changed |
| 6 | VERIFY_01 | 6 | strong | no | A person who keeps a daily journal in the best writing apps — expects to open it, read back a week, add a line and tick a box without thinking about the tool. | [Final verification](./VERIFY_01_page-and-tools.md) | Completed | Run 1 (FE_05 not built). Gates green; D1 to D10, D15, D16 met; doc audit done, nothing owed. One request blocks the entry chip in nclite: `reveal` does not read its ref. Three new questions for GM. Run 2: FIX_06 and FIX_07 met, each step seen or measured; 420 tests; 4 doc fixes; three non-blocking requests (the month line covers the bin; the bin over a block's own first line; an untitled time a line low). Run 3: FE_05 met on the dev page (D10 to D14, each Validation line; nclite's lines owed to its re-vendor); FIX_06 to FIX_09 held; 444 tests; 4 doc fixes. Two non-blocking requests: a press that closes a header pop-up also acts on the page (D22); the stand-in loses focus after a pick. Three questions for GM, one new: who takes that closing press |
| 7 | FIX_06 | 7 | standard | no | — | [A sent entry chip shows; focus stays in the page](./FIX_06_reveal-focus-and-words.md) | Completed | An entry chip reveals; focus kept after a tick, an undo and Esc; 411 tests (was 401+) |
| 8 | FIX_07 | 8 | strong | no | Interaction designer for writing tools — nothing a person is looking at is ever covered, lost from sight, or moved by a control arriving. | [Bin, compact days, month line, toolbar height](./FIX_07_bin-compact-month-and-toolbar.md) | Completed | Four findings closed, each measured on the dev page; FIX_06-N1 handled; 420 tests |
| 9 | FIX_08 | 9 | standard | no | — | [Delete below the block, bars that keep their size](./FIX_08_bin-below-and-steady-bars.md) | Completed | Five steps done, 427 tests. Bin at the block's bottom right lies over the next block's first line under 808px when a heading is written in (the card's stop-if; not moved) |
| 10 | FIX_09 | 10 | standard | no | — | [Delete by the field being written in](./FIX_09_bin-by-its-field.md) | Completed | Four steps done, 431 tests. Bin at the corner of the focused field (title, time, or block) at every width, 0.8 at rest |
| 11 | FIX_10 | 11 | standard | no | — | [The day to the toggle's left](./FIX_10_day-left-of-toggle.md) | Completed | Day listed first in the header; stand-in keeps its controls and focus. 447 tests. 850px: toggle, Page, PDF edges equal in Journal and Day; 400px: not (the stand-in drops words in Day; FIX_11) |
| 12 | FIX_11 | 12 | standard | no | — | [Spoken names and one toggle width](./FIX_11_spoken-names-and-width.md) | Completed | Spoken names and the toggle's `possibleLabels` in `headerSpecOf`; stand-in speaks `ariaLabel`, holds the widest word and keeps a per-width floor. 451 tests. 850 and 400px: toggle, Page, PDF edges equal in Journal and Day after the first switch to Day |

**Status Values**: `Pending` | `In Progress` | `Completed` | `Blocked` | `Deferred`

**Wave**: execution order, assigned by the planner. Same number = safe to run in parallel.
Waves run in ascending order; a wave completes before the next starts. All-distinct numbers
= fully sequential. The orchestrator reads waves from this column only — it does not read task
files to schedule. FMT_03 and API_04 do not depend on FE_01 or FE_02; the order only keeps one writer in the tree.
VERIFY_01 may run once FE_01 to API_04 are done, and again after FE_05.

**Own worktree**: `no` for every task: the set is sequential.

---

## Dispatch record

The model each task ran on, and why (PLAN.md D19).

| Task | Class | Model | Why |
|---|---|---|---|
| FE_01, FE_02, FMT_03, API_04, VERIFY_01 run 1 | strong | the session's top model | Chosen by default, with no reason recorded. GM questioned it; in hindsight only FMT_03 (a file-format change) had a case for the top tier. |
| FIX_06 | standard | the session's general model (Sonnet class) | A Card: every decision made, small edits, a failing test first for each. |
| FIX_07 | strong | the session's strong model (Opus class) | Layout and interaction choices inside the view, proved by measure; no contract and no data on disk. |
| FIX_08 | standard | the session's general model (Sonnet class) | A Card: every placement decided by GM, small CSS and one popover change, each proved by measure. |
| FIX_09 | standard | the session's general model (Sonnet class) | A Card: placement and opacity decided by GM, one function and one stylesheet. |
| VERIFY_01 run 2 | strong | the session's strong model (Opus class) | A review of view-only fixes; nothing since run 1 touches the contract or the file format. |
| FE_05 | strong | the session's strong model (Opus class) | Builds against a new host contract and moves the controls into it; no file-format change, so not the top tier. |
| VERIFY_01 run 3 | strong | the session's strong model (Opus class) | A review of FE_05 against a new host contract, plus the doc audit; by an agent that wrote none of the set's code. |
| FIX_10 | standard | the session's general model (Sonnet class) | A Card: the order decided by GM, one list function, the stand-in and their tests. |
| FIX_11 | standard | the session's general model (Sonnet class) | A Card: the names landed in the contract, words reused, the stand-in and tests. |

---

## Shared Foundations

| Artifact | Created by | Consumed by |
|----------|-----------|-------------|
| The Journal's own options (face, date place, compact days): one module that reads and keeps them through `host.store`, as `src/view/place.ts` keeps the place | FE_01 | FE_02, FE_05 |
| The page's markup for a day (date margin, entries, the line under the day) in `src/view/days.ts` and `src/view/feed.ts` | FE_01 | FE_02 |
| An entry's stored id: read, written and derived in `src/format/` (one function each, exported from `src/format/index.ts`) | FMT_03 | API_04 |

---

## File Ownership

| Wave | Owner | Files |
|------|-------|-------|
| — | orchestrator | `package.json`, `src/vendor/**`, `AGENTS.md` |

---

## Requests

| Request | From | Need | Routed to | Status |
|---------|------|------|-----------|--------|
| FE_01-R1 | FE_01 | `bin/build-plugin.ts` (`shipFonts`), `tests/build.test.ts`, `docs/specification/plugin.md` § The look — ship the two new faces' OFL texts in the built folder; blocking | FE_02 (files granted by the planner) | Done |
| FE_01-R2 | FE_01 | `src/view/icons.ts`, `src/view/toolbar.ts`, `words/words.json` — a cog icon for the options control in place of the word; blocking | FE_02 | Done |
| FE_01-R3 | FE_01 | `src/view/css/drag.css` — seat the drag handle in the 22px gutter; the lifted copy in the chosen face | FE_02 | Done |
| FE_01-R4 | FE_01 | `dev/index.html` — the Serif switch no longer fits; add a 400px width | FE_02 (file granted by the planner) | Done |
| FE_02-R1 | FE_02 | `src/view/css/root.css` — move the cog's two `.toolbar .options` rules there from the top of `sheet.css` | FE_05 | Done |
| FE_02-R2 | FE_02 | `docs/specification/plugin.md` § References, § Routes, § Words, § Not covered — four claims stale (who makes block and days chips; `range` as an undo only; two mentions of the gap marker) | VERIFY_01 (doc audit) | Done |
| FE_02-R3 | FE_02 | `src/view/specs.ts` (`timeSwitch`, `headingSpec`) or `src/view/editor.ts` (`act`) — the bar's Add time on a saved untimed entry shows a time that cannot be typed in | FMT_03 (`editor.ts` granted by the planner) | Done |
| FE_02-R4 | FE_02 | `dev/host.ts` (`dress`), `dev/dev.css` — take the Serif switch out; hold the 400px width with the others | FE_05 (`dev/dev.css` granted by the planner) | Done |
| FE_02-O1 | FE_02 | One chip for a whole entry: a `resolve` kind for an entry, named by its stored id, declared in the manifest; the page's entry mark stages that one chip in place of one per block | API_04 (`src/engine/resolve.ts`, `src/format/chips.ts`, `src/view/chips.ts`, `src/view/days.ts`, `tests/resolve.test.ts`, `tests/view/**` granted by the planner) | Done |
| FMT_03-R1 | FMT_03 | `tests/tools.test.ts`, `tests/routes.test.ts` — apply `FMT_03_engine-tests.patch` (byte expectations now set a save's stored ids aside); blocking | orchestrator (the task's own patch, applied as written) | Done |
| FMT_03-R2 | FMT_03 | `src/engine/resolve.ts` (`days`) — a `days` chip's text holds no marker (`withoutIds`), with a test; blocking | API_04 | Done |
| FMT_03-R3 | FMT_03 | `src/engine/tools/write.ts` (`anchored`) — a heading given as `block` with its marker, as `read_days` shows it, must match; blocking | API_04 | Done |
| FMT_03-R4 | FMT_03 | `src/seam-types.ts` — three comments no longer true (`Block`, `WriteResult.entry`, `Edit`) | API_04 | Done |
| FMT_03-R5 | FMT_03 | `src/view/drag.ts` (`ready`, `drop`) — compare the heading's key, not the entry id, once the page is sent stored ids | API_04 (with FE_02-O1; `src/view/drag.ts` granted by the planner) | Done |
| FMT_03-R6 | FMT_03 | `skill/SKILL.md` — says "No HTML and no front matter" and nothing of the marker | API_04 | Done |
| FMT_03-R7 | FMT_03 | `docs/specification/plugin.md` § Routes, § Tools, § The view — claims now untrue or loose (move/remove "by its id", a still move "to the byte", the undo claims) | VERIFY_01 (doc audit) | Done |
| API_04-R1 | API_04 | `src/engine/days.ts` (`dayOf`), `tests/routes.test.ts`, `tests/view/chips.test.ts` — apply `API_04_engine-days.patch` so the engine sends each entry heading its entry's id | orchestrator (the task's own patch, applied as written) | Done |
| API_04-R2 | API_04 | `src/view/move.ts` (`moveEditOf`) — name the entry and `before` by the heading's key, not the id (equal today) | FE_05 (`src/view/move.ts` granted by the planner) | Done |
| API_04-R3 | API_04 | `docs/specification/plugin.md` outside § Tools and § The skill — the manifest sample, § The data, § Routes, § References, § Resolve, § The view's Add to chat, § Words, § The types | VERIFY_01 (doc audit) | Done |
| API_04-R4 | API_04 | `dev/host.ts` (`chip`) — log a chip's kind | FE_05 | Done |
| FE_01-R5 | FE_01 | `docs/specification/plugin-patterns.md` § Fonts names Literata alone | VERIFY_01 (doc audit) | Done |
| FE_01-R6 | FE_01 | `docs/specification/plugin.md` § The folder has no `view/fonts/` row; § The look's opening says the sheet has no `@font-face` | VERIFY_01 (doc audit) | Done |
| VERIFY_01-R1 | VERIFY_01 | `src/view/reveal.ts` (`readReveal`), `src/view/journal.ts` (`reveal`), `tests/view/reveal.test.ts` — a sent `entry` chip cannot be shown; blocking before nclite vendors the entry chip | FIX_06 | Done |
| VERIFY_01-R2 | VERIFY_01 | `src/view/journal.ts` (`tick`), `src/view/undo.ts` (`undoLast`) — focus is lost after a tick and after an undo, so the next Cmd+Z is not heard | FIX_06 | Done |
| VERIFY_01-R3 | VERIFY_01 | `src/view/drafts.ts` (`entryDraft`'s `restore`) — after Esc on an empty new page, focus goes nowhere | FIX_06 | Done |
| VERIFY_01-R4 | VERIFY_01 | `src/engine/tools/write.ts` (`storeRefusal`), `src/format/blocks.ts` (header) — three comments no longer true | FIX_06 | Done |
| FIX_06-N1 | FIX_06 | `src/view/journal.ts` (`tick`) — on a day with no stored ids, the first tick's save stores them and moves every offset, so focus lands on the entry's heading and not the box | FIX_07 | Done |
| VERIFY_01-R5 | VERIFY_01 run 2 | `src/view/css/sheet.css` (`.month-line`), `src/view/css/bar.css` (`.block-bin`) — the sticky month line covers the top of Delete's bin when the block written in sits just under it (caused by FIX_07) | FIX_08 | Done |
| VERIFY_01-R6 | VERIFY_01 run 2 | `src/view/css/writing.css`, `bar.css` — below 808px the bin lies over the last letter of the edited block's own first line when it runs to the edge, and over descenders of the line above | FIX_08 | Done |
| VERIFY_01-R7 | VERIFY_01 run 2 | `src/view/css/writing.css` (`.entry-head:not(.has-title)`) — an untitled entry after another untitled entry sets its time 16.9px below its line (older than this set's fixes) | FIX_08 | Done |
| FIX_08-O1 | FIX_08 | `src/view/css/bar.css` (`.block-bin`) — under 808px, while a heading is written in, the bin lies over the end of the next block's first line (8 to 11px across; 3 to 7 blocks per width) | FIX_09 (GM, 2026-12-16: the bin by its field, see-through at rest) | Closed (GM, 2026-12-16: "I think it's fine", with the bin by its field and 20% transparent) |

**Status Values**: `Open` | `Done` | `Closed`

---

## Implementation Notes

### FE_01: The page: layout, type and faces
_Status:_ Completed  
_Notes:_ Gates green (321 tests, `tsc`, the build). Seen on the dev page beside the mock-up: measures agree, and the to-do box is on its line in every face at 14, 15 and 18px. Full notes, requests and open items: the task file.
- **For FE_02 (the markup you build on).** A day is `section.day > header > h2` (`dayHeading`, `src/view/days.ts`: `.day-rail` with `.day-num` and `.day-wd`, and `.day-line`; the stylesheet shows one), then `.entries`, then `.add-zone`, which is `position: absolute` in the day's lower room (`--journal-day-pad`) and takes none. The line under a day is `.day`'s `border-bottom`. `.gap-marker` (`feed.ts`) already sits on that line. The month is `.month-line` (`monthLine`, `layout`). **Blocks are still one flat list** in `.entries`: a titled heading is a flex row (title, then `.time` by `order`), an untitled one floats right; put a new mark inside `.entry-head` and give it an `order`.
- **The margin layout is one block**: `&:not([data-dates='over'])` inside `@container journal (min-width: 560px)` (`src/view/css/sheet.css`). Everything outside it is the date-over-the-day layout, which a narrow pane also gets: write a rule there first, then its margin form in that block.
- **Options**: `createOptions(...).now` (`src/view/options.ts`) is `{ face, date, days }`; the root wears `data-face`, `data-dates`, `data-days`. Compact days: `openEntry` (`days.ts`); a new control inside an entry must not be swallowed by the open-on-press in `journal.ts` (buttons are handled before it only if you return early, as `.drag-handle` does).
- **Delete's bin** (`.block-bin`) is in the side margin from 808px; under that it sits on the corner, over a time. A mark you add at the line's end meets it there.
- **Requests** (not mine to change): `bin/build-plugin.ts` licences (blocking), `src/view/icons.ts` cog (blocking), `src/view/css/drag.css` handle seat, `dev/index.html` Serif switch, two doc claims outside my sections.

---

### FE_02: Adding and editing in place
_Status:_ Completed  
_Notes:_ Gates green (350 tests, `tsc`, the build). Each control tried on the dev page, by pointer, by keys and with no hover; what was not seen is listed in the task file. Full notes, requests and open items: the task file.
- **The routed requests**: FE_01-R1 (the three licences ship; a test holds it), R2 (a cog, the word gone), R3 (the handle inside the gutter; the lifted copy in the chosen face) and R4 (the dev page's switch relabelled, a 400px width) are done. R4's switch can only be taken out with `dev/host.ts`.
- **No engine file changed.** An entry between two others is one `range` edit (exact bytes in front of the next entry's heading), so one undo; `entry` then `move` would have been two. An entry's Add to chat is the `block` chips of its writing, since `resolve` answers no entry.
- **For FMT_03 and API_04**: an entry put between two others is written with no id marker (a `range` carries the view's bytes), which D16 allows; the view finds it again by where it starts (`entryDraft`'s `landing`). A stored id would let one chip name a whole entry: open item 1 in the task file.
- **For FE_05**: the Journal's own toolbar now ends in a cog (`[data-options]`); `canStage` (`src/view/chips.ts`) is where a host with no chat is told apart; a day's and an entry's Add to chat are on the page, so the header needs none.
- **For VERIFY_01**: four claims outside § The view want the doc audit (the task file's Requests, 2); the bar's Add time leaves a time that cannot be typed in on an entry that already exists (Requests, 3).

---

### FMT_03: Stored entry ids
_Status:_ Blocked (a patch to two test files this task does not own)  
_Notes:_ `tsc` and the build clean. `npm test`: 370 of 380 in the tree as left; 380 with `FMT_03_engine-tests.patch` applied (`tests/tools.test.ts`, `tests/routes.test.ts`: file bytes expected with no marker). Seen on the dev page: an entry retitled and retimed twice kept one marker, unchanged. Full notes, requests and open items: the task file.
- **The marker**: `## 09:30 · Title <!-- id:1f3a9c0e-0 -->`. `readId`, `writeId`, `ID_RE` (`src/format/blocks.ts`); an id has a block key's shape, so the tools' `entry` pattern is right as it stands.
- **For API_04 (the foundation)**: `entriesOf(text)` gives each entry with its id: stored, or with none its heading's key (the next key free where a stored id has that value). `entrySpansOf(text)` gives the same ids with each entry's blocks. `withIds(text)` is the day as a save writes it; `withoutIds(text)` the day with no marker. All from `src/format/index.ts`.
- **A heading's block has no marker** (`blocksOf`): its `text` and key are its words, its `end` the end of the line. So a heading's key does not change when its id is stored, and `b.end - b.start` can be more than `b.text.length`.
- **Plan on `withIds(text)`** when a tool works out offsets itself, as `changeBlock` now does (`src/engine/tools/write.ts`, the one line changed there): `plan` gives the day its ids before it makes any edit, so offsets taken from the raw text are not where the answer's blocks are.
- **The store's `move` and `remove` name an entry by its heading's key** (`e.blocks[0].key`, what the page sends), not by its id. To remove an entry by id: find it in `entrySpansOf(text)`, send its heading's key and its blocks' keys.
- **Still wrong for a bot**: `read_days`' `text` shows markers, and a heading given as `block` with its marker is refused `no-block` (the task file's Requests, 2). A `days` chip's text shows them too (Requests, 1).
- **The page is sent no stored id** (a `Block` has no field for one). O1's entry chip needs it: the task file's Open Items, 2.
- **For VERIFY_01**: § The data is in line. § Routes, § Tools and § The view hold claims this made untrue or loose (Requests, 5); an undo on a day that held no ids now leaves them stored (Caught Beyond the Brief, 1: GM's to rule).
- **FE_02-R3 handled** in `src/view/specs.ts` (`timeSwitch`) and `src/view/editor.ts` (`arm`), with a test.

---

_Planner's ruling on FMT_03's deviation (2026-12-15):_ accepted. The marker is cut off where blocks are read (`blocksOf`), so a heading's key does not change when its id is stored; `editor.ts` carries `idShift`; an undo on a day that held no ids leaves them stored. None changes what a person sees. `SEAM` stays 2: no type's shape changed. Two questions go to GM, neither blocking: whether a `Block` whose text is no longer its exact slice counts as a seam change, and the undo wording.

---

### API_04: Entry-level tools
_Status:_ Completed (one deviation to rule; one patch to a file this task does not own)  
_Notes:_ Wide tier green: `npm test` 399 of 399, `tsc`, the build; 401 of 401 with `API_04_engine-days.patch` applied on a copy. Each new test was made to fail by a one-line break. Seen on the dev page, patched copy: one `chat.add` for an entry of three blocks. Full notes, requests and open items: the task file.
- **The names, for the host app's team**: tools `replace_entry` and `delete_entry` (seven in all, the first five as they were); chip kind `entry`, ref `{ date, entry }`; change word `journal.change.remove`. `SEAM` stays 2: `Block.id?`, `WriteResult.blocks` and `EntryChipRef` are additions.
- **The report, checked**: 1 and 5 confirmed; 2 already fixed by FMT_03; 4 half (no read was ever needed for the version, but one call changed one block); 3 worse than reported: `delete_block` on a later entry's heading saved, and gave the writing under it to the entry above. It is refused now (`not-empty`, naming `delete_entry`), which is the one case where an old tool no longer answers as before.
- **`replace_entry`** takes the writing alone, or the entry whole: a heading that opens `text` becomes the entry's. A heading with nothing under it is refused (`no-writing`).
- **`read_days` shows no marker** (the choice FMT_03-R3 asked for): ids are in the list over the day, beside each heading; `text` is `withoutIds`, which is also a `days` chip's text now (FMT_03-R2). `ReadDay.text` no longer hashes to `version`.
- **Every write answers** `blocks`, the keys the entry now holds, and its sentence names the entry's id: a chain of writes needs no read.
- **Routed requests**: FMT_03-R2, R3, R4, R6 and R5 done. FE_02-O1 done in this task's files: `resolve` answers `entry`, the manifest declares it, the page stages one chip when a heading carries its entry's id. **The engine does not send that id until `dayOf` does**: `API_04_engine-days.patch` (with its two tests). Until then the page stages an entry block by block, as before.
- **For VERIFY_01**: the spec's § Tools and § The skill are in line. Claims outside them that this made untrue are listed in the task file (Requests, 3): the manifest sample, § The data on a day's whole text, § References, § Resolve, § The view's Add to chat and its test titles, § Words, § The types. The skill changed, so its scenarios (nclite `N220`) are owed again.
- **For FE_05**: nothing changed in the toolbar or the options. An entry heading's element now carries `data-entry`.

---

_Planner's ruling on API_04's deviation (2026-12-15):_ accepted. `delete_block` now refuses a heading that still has writing under it, and names `delete_entry`: before, that call saved and handed the writing to the entry above. `read_days` shows each entry's id beside its heading and the day's text with the markers set aside, so `ReadDay.text` is no longer the file byte for byte. `SEAM` stays 2; both go to GM as questions, neither blocking.

---

### FE_05: The app's header and cog
_Status:_ Completed  
_Notes:_ Gates green (444 tests, `tsc`, the build). Built to the contract at nclite `087dec8c7` (no change to it on nclite's `main` since). Full notes: the task file.
- **For nclite's re-vendor**: with `host.header` the Journal sets `{ items: view, [day], page, [pdf], addToChat: false, options: true }` and draws no toolbar row; `day`, `page`, `pdf` and `:options` are panels it fills in the element `open` hands over (inside `div.journal.journal-panel`, so its sheet reaches it). Its icons are path data of its own. The skill, tools, manifest and words did not change: no scenario rerun is owed for this task.
- **Requests closed here**: FE_02-R4 (Serif switch out; 400px, and 850px, in `dev.css`), API_04-R2 (`moveEditOf` by the heading's key, with a test where id and key differ), API_04-R4 (a chip's kind in the dev log).
- **For VERIFY_01 run 3**: files beyond the task's list are named in its Deviations (`icons.ts`, `draw.ts`, `options.ts`, `dev/index.html`, `dev/header.ts`, `README.md`, `tests/view/build.test.ts`). Two things for GM, neither blocking: a header control has one name for eyes and ears (the toggle is heard "Journal", not "Journal, switch to Day"); the toggle's width follows its word, so what follows it moves a little between Journal and Day.

---

### FIX_06: A sent entry chip shows; focus stays in the page
_Status:_ Completed  
_Notes:_ All eight steps done, test first, 411 tests green, `npm run check` and `npm run build:plugin` green. Two reads of the Card to know: (1) the block "now at the same `date` and `start`" after a tick is only the same block when the heading already holds its stored id; a first save of a legacy file adds the marker and moves `start`, so focus then falls to the last block before it (step 5's rule). (2) `restore` keeps the existing target (the writing above, or the day's way to start) when it is still on the page, and uses step 6's order only after it. One doc claim outside the two named sections was made untrue and fixed: the § Not covered bullet on an entry chip's reveal is removed. Step 7 found one comment, not two, that said the bot never sends `remove`; the one beside it (`changed`) was reworded too.

---

### FIX_07: Bin, compact days, month line, toolbar height
_Status:_ Completed  
_Notes:_ Gates green (420 tests, `tsc`, the build). Measured on the dev page, light and dark, each face. Full notes: the task file.
- **Bin**: under 808px, while a heading or its first block is written in, Add to chat goes under the bin and the time
  (+ time, the open control) moves into its room; the title keeps its width. Its room is kept where the host has no chat.
- **Compact**: `.entry-open` ends each entry's line (`aria-expanded`, `journal.view.entry.whole`), seen only with
  `has-more` (measured; `markEntries` on resize); Esc closes.
- **Month**: sticky in the running journal; `--journal-month-h`, `scroll-padding-top`; the margin date sits under it.
- **Toolbar, for FE_05**: `controlsOf(place, today, { pdf })` (`src/view/toolbar.ts`) is the one list (`ToolbarControl`:
  `view`, `day` with `weekday` and `dayMonth`, `page`, `pdf`, `options`); Day's panel is `DayPicker.day`. The toggle's
  `data-view` names the view a press shows. FE_02-R1 (the cog's rules into `root.css`) done here.
- **FIX_06-N1**: `tick` finds the block by its place among the day's blocks; test on a day with no id markers.


---

### FIX_08: Delete below the block, bars that keep their size
_Status:_ Completed  
_Notes:_ Bin at the block's bottom right (`placeBin`); FIX_07's aside rules removed; untitled entries' gap counted once; a closing press swallows its click (`popover.ts`); bars one size with an unseen touch area on a coarse pointer. 427 tests (was 420). Measured on the dev page: untitled times and plus within 0.2px, bars 52/49px at 848, 560, 460, 360px. Stop-if met: under 808px the bin lies over the next block's first line when a heading is written in (4 cases at 714px); not moved. Full list in the task file.

---

### FIX_09: Delete by the field being written in
_Status:_ Completed  
_Notes:_ Bin by the focused field's corner (title, time or block), same at every width, 0.8 at rest and 1 on hover, focus, press or no-hover devices. 431 tests, check and build green; measured on the dev page for title and time (centre 1.5px inside the right edge, top 8px above the bottom). FIX_08-O1 not re-measured: for you to close or keep.

---

### VERIFY_01: Final Verification
_Status:_ Completed (Run 1; to run again after FE_05)  
_Notes:_ Run 1: wide tier green (`npm test` 401 of 401, `tsc`, the build, byte for byte what is in `dist/`). Nothing in the code or the tests was changed. Full notes, requests and open items: the task file; the audit: `doc-audit.md`.
- **Decisions**: D1 to D10, D15 and D16 are met, each seen or measured on the dev page or run through the tools; D11 to D14 are FE_05's and not built. P1 to P4 were followed.
- **The page**: beside the mock-up it breaks its lines at the same words. Measured in 208 combinations of mode, colours, face, date place, density and width: no sideways scroll, every time on the writing's edge, the date centred on its margin, every to-do box within 0.03px of its line's centre (D7, each face at 14, 15 and 18px).
- **By hand**: every way in adds what it says and leaves nothing when left empty, by keys and by pointer; retime, retitle, `+ time`, drag, tick and staging work both ways; each undoes in one step.
- **A bot from memory**: a week read, a three-block entry rewritten in one call, retimed, changed twice more and deleted, five writes on the versions the writes answered; the id never changed. An entry written into the file by hand kept the id it was first told by.
- **The doc audit**: 55 rows; 28 claims fixed in `plugin.md`, `plugin-patterns.md` and `README.md`; the five routed requests are Done. Nothing owed.
- **What falls short** (requests, none fixed here): `reveal` does not read an `entry` chip's ref, so a sent entry chip cannot be shown (`readReveal`, `src/view/reveal.ts`); after an undo, and after a tick by Space, focus is on nothing and the next Cmd+Z is not heard until a Tab; two stale code comments.
- **For GM, new**: an id shows as text in a Markdown viewer that has raw HTML turned off (P1 says every viewer hides it); D13 against the Journal's own toolbar, which takes a second row in Day on a 400px pane (44px to 94px); the month is out of sight while a month scrolls, and when the pane reopens.
- **For FE_05**: the 400px measure above is its validation line's; `pageChip()` still answers a chip, so the app's header still offers Add to chat until its step 5.

_Run 2 (FIX_06, FIX_07; `a7e2391..9bf4328`):_ Completed. Wide tier green (`npm test` 420 of 420, `tsc`, the build, byte for byte `dist/`). Nothing in the code or the tests changed. Full notes: the task file, `### Run 2`.
- **Every step of both fixes met**, each seen or measured on my own dev server: an entry chip revealed and its entry opened; focus kept after a tick (also on a day with no marker), after four undos in a row, and after Esc on an empty new page; no overlap of bin and time at 848, 560 and 400px; compact days opened and closed by keys alone; the month line in sight and on reopening; toolbar and toggle one height in Journal and Day (32/32px at 848 and 560, 44/44px at 460, 400, 360, 340). 96 combinations of mode, face, date place and days measured with no failure.
- **What falls short** (three requests, none blocking): FIX_07's month line hides the top half of Delete's bin when the block written in sits just under it; the bin also lies over the last letter of the written block's own first line on a narrow pane (more often than the open item FIX_07 named, which is a one or two pixel nick on descenders); an untitled entry after another untitled one sets its time a line low (older than this range).
- **Doc audit**: rows 56 to 82 in `doc-audit.md`; 4 fixes in `plugin.md` (the bin sentence, a stale parenthesis on `readReveal`, a § Not covered bullet, § Resolve's `block` refusal); nothing owed.
- **For GM, a glance**: in Day, a press outside the day panel on a blank day also starts that day's page.

_Run 3 (FE_05, with FIX_08 and FIX_09 re-checked; `1725ed8..2fe480a`):_ Completed. Wide tier green (`npm test` 444 of 444, `tsc`, the build, byte for byte `dist/`). Nothing in the code or the tests changed. Full notes: the task file, `### Run 3`.
- **D10 to D14 and every FE_05 Validation line met on the dev page**, stand-in header and none, 848 and 398px, light and dark: header 44px and controls 30px, own toolbar 49px and 32px, the same in Journal and Day, one row; every control worked from the header by pointer and keys; Add to chat off in the header and on entries and days. The lines "in nclite itself" and the palette and mode line are owed to nclite's re-vendor.
- **Held**: the bin by its field (0.8, its corner as FIX_09 measured), heights between Journal and Day, untitled entries in a row, Esc on an empty page. **Not held from the header**: the closing press (D22) acts on the page under a header pop-up; it holds in the Journal's own toolbar.
- **FE_05's two open items, as a user**: the spoken name is wrong-footing for a screen reader ("Day" takes you to Journal), not blocking; the toggle's width matters more than it looks, because the controls stand at the row's end, so the toggle itself jumps and a second press at the same spot opens the day's calendar.
- **Doc audit**: rows 83 to 109; 4 fixes (`plugin.md` § The view and § Not covered, `plugin-patterns.md` § The date picker, `src/ui/date-pick/README.md`); nothing owed.
- **For the orchestrator**: nclite is waiting for the Journal commit to vendor; FE_05 is `2fe480a`, and this run's doc fixes will be the next commit.

---

## Completion Checklist

- [ ] All implementation tasks complete
- [ ] Verification task complete
- [ ] Doc audit complete: `doc-audit.md` in this folder, every row with a verdict (`cortex-docs`)
- [ ] Every request `Done` or `Closed`
- [ ] Close committed (see below)

---

## On Completion

When ALL tasks are done and the project's full gates pass. Done once, by whoever closes the set —
the orchestrator, or with no orchestrator the agent that finishes the last row (`cortex-task-exe`
§ Task-Set Frontmatter Lifecycle). Each task's own file and commit are its record; do not restate
them.

1. Update frontmatter: `status: completed` and `completed: YYYY-MM-DD`
2. If `tracker` is set, delete those rows and rewrite Status. Whoever closes the set, after the full set.
3. Add a tracker row for anything the set left open (`cortex-change-protocol` § Open items).
4. Commit the close (`cortex-task-exe` § Commits): `Completed set: [task_name]`. That commit and
   this folder are the record; there is no log to write.
