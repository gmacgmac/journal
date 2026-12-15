# API_04_entry-level-tools: Entry-Level Tools

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md)  
> **Plan**: [PLAN.md](./PLAN.md)

---

## Objective

Let a bot change or remove a whole entry in one call, carry on from a write without reading again, and learn from the
skill how blocks work.

---

## Context

A bot that exercised the five tools (`TOOL_NAMES`, `src/engine/tools/schemas.ts`) on 2026-12-14 reported these. None
has been checked against the code yet:

1. Each paragraph is its own block and the skill does not say so; replacing or deleting a multi-paragraph body with its
   full text fails. Shortening one entry took four calls.
2. An entry's id changed when its heading was retimed; the next edit failed on the old id. (FMT_03 fixes the cause.)
3. No way to delete an entry: block by block, then the heading refuses ("writing must sit under an entry's time"),
   leaving an empty entry only the page could remove.
4. One version round trip per block makes restructuring slow.
5. On a text-match failure, the refusal gives no hint of what is there.

**Read FMT_03's notes in TASK-STATUS.md before starting.**

---

## Inputs

- **Files to modify**: `src/engine/tools/schemas.ts`, `index.ts`, `write.ts`, `read.ts`, `result.ts`, `check.ts`;
  `words/words.json`; the skill's source (found from `skill` in `src/manifest.ts` and `tests/skill.test.ts`);
  `src/manifest.ts` if the tools list is not derived; `src/seam-types.ts`; `tests/tools.test.ts`,
  `tests/skill.test.ts`, `tests/manifest.test.ts`; `docs/specification/plugin.md` (§ Tools, § The skill)
- **Files to reference**: `src/store/edits.ts` (`plan`, the edit kinds); `src/format/entries.ts`
- **Shared artifacts to reuse**: FMT_03's entry id functions from `src/format/index.ts`. Import; do not re-create.
- **Skills**: `cortex-architecture`, `cortex-docs`

---

## Steps

1. [x] **Check the report.** For each of the five findings, say in your notes whether the code confirms it, citing the
   file and symbol. A finding the code refutes is not built.
2. [x] **Replace a whole entry.** One tool takes a day, an entry id, the day's version and the entry's new writing as
   Markdown, and replaces everything under the heading. Decide whether it may also set the time and title, and write
   the choice down; one call must be able to shorten or rewrite an entry.
3. [x] **Delete a whole entry.** One tool removes the heading and everything under it, marked destructive as
   `delete_block` is. The refusal a bot meets when it tries to remove a heading names this tool.
4. [x] **Every write answers with what it wrote.** The entry's id, the day's new version, and the keys of the blocks
   it wrote or left in that entry, so the next call needs no read. Find what a write's answer carries today (`save`
   and its `at` and `removedFrom`, `src/engine/tools/write.ts`) and add only what is missing.
5. [x] **A refusal that helps.** When the given text matches no block, the refusal quotes the start of the nearest
   block of that entry, within a small bound, so a typo is seen at once.
6. [x] **The skill.** It says, in the bot's terms: each paragraph, list and quote is one block; an entry's id does not
   change; a block's key changes with its text; change or remove a whole entry with the entry tools. Keep to the
   skill's budget (`tests/skill.test.ts`); every answer still fits the reply limits (`tests/budget.test.ts`).
7. [x] **Words, schemas, proof.** Every description and refusal is a words key. Tests run each tool: a three-paragraph
   entry rewritten in one call; an entry deleted in one call with nothing left behind; two writes in a row with no read
   between; a mistyped anchor refused with its hint; the old five tools answering as before.
8. [x] **The spec.** Bring § Tools and § The skill in line. Note for GM, in your notes, the new tool names: nclite may
   have to allow them when it next vendors the Journal.

---

## Validation

- [x] `npm test`, `npm run check`, `npm run build:plugin` clean
- [x] The built manifest lists the tools the code serves, and the skill names only tools that exist

---

## Implementation Notes

_To be completed by agent after task completion._
_Re-run? Add a `### Run N` block below the last one; never overwrite an earlier run._

**Status**: Deviation (the eight steps are done and proven, and the tree is green; `delete_block` changed in one case, and FE_02-O1 is live only once `API_04_engine-days.patch`, beside this file, is applied to a file this task does not own)  
**Completed**: 2026-12-15 23:20  

### For the host app's team (GM passes these on)
- **Two new tools**: `replace_entry` and `delete_entry`, on nclite's wire `mcp__nclite__journal_replace_entry` and
  `mcp__nclite__journal_delete_entry`. Both write; both carry MCP's `destructiveHint`. The other five keep their names,
  their order and their schemas (`TOOL_NAMES`, `src/engine/tools/schemas.ts`); the list is now seven.
- **One new chip kind**: `entry`, ref `{ date: 'YYYY-MM-DD', entry: '<8 hex>-<n>' }` (`EntryChipRef`, `src/seam-types.ts`),
  declared in the manifest's `chips` with the words key `journal.plugin.chips.entry` ("Entry").
- **One new change word**: `journal.change.remove` ("Removed an entry from {subject}"), in the manifest's `changeWords`.
- **`SEAM` stays 2.** Every type change adds: `Block.id?` (an entry heading's), `WriteResult.blocks`, `EntryChipRef`.
  Two meanings changed with no shape changing, for GM to rule as he does FMT_03's: `ReadDay.text` is the day's writing
  with id markers set aside, so it no longer hashes to `ReadDay.version`; and a refusal code a host might switch on,
  `delete_block` of a heading over writing, is now `not-empty` where it was `rules` or a save.

### Step 1: the report, checked against the code
Each was run through `tools.call` on a scratch day before anything was changed.

| # | Finding | Verdict | Where |
|---|---|---|---|
| 1 | A body of several paragraphs sent as one `block` fails; the skill does not say paragraphs are blocks | **Confirmed.** `anchored` (`src/engine/tools/write.ts`) matches `block` against one block's whole text, so three paragraphs matched none (`no-block`). `skill/SKILL.md` said what a block is, not that each paragraph is its own | Built: steps 2, 5, 6 |
| 2 | An entry's id changed when its heading was retimed | **Confirmed as it was, and already fixed by FMT_03**: the id was the heading's key (`entrySpans`, `src/format/entries.ts`); it is now stored on the line. Held by `tests/tools.test.ts` "replace, delete and insert change only the anchored block" ("the entry keeps its id through a new heading") | Nothing to build; the skill and `no-entry` no longer say "its heading changed" |
| 3 | No way to delete an entry; the heading refuses, leaving an empty entry | **Half confirmed, and worse than reported.** With every block under it removed first, `delete_block` of the heading did succeed (`planReplace`, `src/store/edits.ts`, an empty `after`), so no empty entry was stranded. But over writing: under the day's first entry it was refused `rules` with the sentence reported ("Writing must sit under an entry's time."); under any later entry **it was saved, and the writing passed to the entry above**, with "Saved" as the answer | Built: step 3, and `not-empty` |
| 4 | One version round trip per block | **Refuted as a read, confirmed as a call.** No read was ever needed for the version: every write answered it (`journal.saved`, `WriteResult.version`). But one call changes one block, and each needs the version the call before answered (`opened`) | Built: `replace_entry`. A batch of edits is out of scope (PLAN) |
| 5 | A text-match failure gives no hint | **Confirmed**: `journal.refusal.no-block` quoted nothing | Built: step 5 |

### The choices, written down
1. **The names**: `replace_entry`, `delete_entry`, beside `add_entry`, `replace_block`, `delete_block`.
2. **`replace_entry` may set the time and title, by one rule: a heading that opens `text` is the entry's new heading.**
   No separate field. A bot working from memory sends one of two things, the entry back whole as it read it or the
   writing alone, and both are right on the first call; a `heading` field would have refused the first. The heading
   keeps `replace_block`'s rules for a heading (the three forms, `entry-exists`, the move into time order) and the line
   keeps its id whatever marker comes with it. **A heading with nothing under it is refused `no-writing`**: read as
   "retitle" it would have emptied the entry. `text` is required and not blank, as every tool's is, so `replace_entry`
   cannot empty an entry; `delete_block` and `delete_entry` remove.
3. **`delete_block` refuses a heading that has writing under it** (`not-empty`, naming `delete_entry` and the three
   fields to pass). A heading with nothing under it still goes as one block, as before. This changes what an old tool
   did in the case that was a bug (finding 3); the other four tools answer as they did.
4. **`read_days` shows no marker** (FMT_03-R3's question). Each entry's id is named once, beside its heading in the list
   over the day (`journal.read.entry`), and `text` is the day with markers set aside (`withoutIds`). Why this serves a
   bot best: the id has one home; what it reads is what it writes, so "copied exactly from read_days" is true of a
   heading; a bot that quotes the journal to the person shows them no ids; and a read's text is the text a `days` chip
   sends (FMT_03-R2), so one day never reaches the bot in two forms. What it costs: two entries with one heading are
   told apart in the list by their order alone (the list says "in the page's order"), and `text` no longer hashes to
   `version`. The bot meets a marker only in the file itself (the `malformed` path), which the skill now covers, and a
   heading sent with its marker is still matched (`anchored`).
5. **What a write answers.** It carried `date`, `version`, `entry`, `key`. Added: `blocks`, the keys of the blocks the
   entry now holds, heading first, empty once it is gone. And the sentence the bot reads now names the entry's id and
   how many blocks are under its heading (`journal.saved`), or that the entry is gone (`journal.saved.removed`): before,
   the id of a new entry was in `structuredContent` only.
6. **The hint** quotes the nearest block of that entry (most characters shared from its two ends), at most `NEAR_CHARS`
   (80), round the place the text first differs, as a JSON string: a line break the bot dropped shows as `\n`.
7. **The entry chip** is `{ date, entry }` and resolves to the entry as `read_days` shows it: heading, then writing,
   no marker; `where` names the day and the entry. It takes what a `days` chip takes (`CHIP_TEXT_CHARS`), with its own
   sentence when it is more (`journal.chip.entry-too-long`).

### Changes Made
- `src/engine/tools/schemas.ts`: the two tools (`TOOL_NAMES`, `defs`); `entryAnchor` under `anchor`. The manifest's
  tools are derived (`toolDecls`), so `src/manifest.ts` changed only for the chip kind and the change word.
- `src/engine/tools/write.ts`: `replaceEntry`, `deleteEntry`; `entryOpened` (what the three block tools and the two
  entry tools share before they plan); `anchored` matches a heading with or without its marker (FMT_03-R3); `nearest`;
  `not-empty`; `save` answers the entry's blocks and takes a plan, so `replace_entry` plans the store's own edits one on
  the other and writes once. `landedHeading` went: a replaced heading is found by its entry's id (`headingAt`).
- `src/engine/tools/read.ts`: `text` is `withoutIds`. `result.ts`: `not-empty`, `no-writing`. `index.ts`: the two
  cases. `check.ts`: a comment.
- `words/words.json`: the two tools' words and `replace_entry`'s `text`; `journal.saved` reworded, `.saved.removed`;
  `no-block` (the hint), `no-entry`, `not-empty`, `no-writing`; `journal.change.remove`; `journal.plugin.chips.entry`,
  `journal.chip.entry-too-long`; the block tools', `read_days`', the instructions' and two fields' descriptions.
- `skill/SKILL.md`: the two entry tools; a Blocks section; an entry keeps its id; a write needs no read after it; the
  marker (FMT_03-R6); `no-block`, and `no-entry` no longer blames a new heading. 5,258 bytes of `SKILL_BYTES` (8,192).
- `src/seam-types.ts`: `Block.id?`, `WriteResult.blocks`, `EntryChipRef`; the comments on `Block`, `Edit`,
  `WriteResult` and `ReadDay` (FMT_03-R4).
- `src/engine/resolve.ts`: the `entry` kind; a `days` chip's text is `withoutIds` (FMT_03-R2). `src/format/chips.ts`:
  two comments.
- `src/view/chips.ts` (`entryChips`), `src/view/days.ts` (`setRange`: `data-entry`), `src/view/drag.ts` (`ready`,
  `drop`: the heading's key). `src/view/wire.ts` was granted and needed nothing.
- Tests: `tests/tools.test.ts` (8 new, 6 widened), `tests/resolve.test.ts` (3 new), `tests/skill.test.ts` (1 new),
  `tests/manifest.test.ts` (1 new), `tests/view/adding.test.ts` (3 rewritten, 1 new), `tests/view/ids.test.ts` (1
  rewritten), `tests/view/drag.test.ts` (1 new), `tests/view/fake-host.ts` (sends ids; a knob for a host that sends none).
- `docs/specification/plugin.md` § Tools and § The skill.
- `API_04_engine-days.patch` (this folder): not applied. See Requests, 1.

### The routed requests
| Request | Done | How |
|---|---|---|
| FMT_03-R2 | Yes | `days` (`src/engine/resolve.ts`) sends `withoutIds(file.text)`, and counts what it sends. `tests/resolve.test.ts` "a days chip’s text holds no id marker: each day’s writing as read_days shows it (FMT_03-R2)" |
| FMT_03-R3 | Yes | `anchored`: a heading matches `readId(block).text` too; only a heading, so a paragraph that ends like a marker is still matched whole. And the choice asked for: `read_days` shows no marker (The choices, 4). `tests/tools.test.ts` "a day is read with no id marker, each entry’s id beside its heading; a heading is matched as read, and with its marker too (FMT_03-R3)" |
| FMT_03-R4 | Yes | The three comments, and `ReadDay`'s, which this task made untrue |
| FMT_03-R6 | Yes | The skill's rule on HTML names the marker: `read_days` leaves it out, never write one, leave it when fixing a file |
| FE_02-O1 | **In this task's files; the engine's half is a patch** | `resolve` answers `entry`; the manifest declares it; the page stages one `entry` chip when its heading carries the entry's id. Nothing sends the page that id until `dayOf` does (Requests, 1). Until then the page stages an entry as it did, block by block, which `entryChips` keeps for a page sent no id |
| FMT_03-R5 | Yes | `ready` and `drop` compare `blocks[0].key`. No behaviour changes: read from blocks alone an entry's `id` is that key. `tests/view/drag.test.ts` "on a day whose entries store their ids, a move still names each heading by its key, the ids go with their entries, and the handle keeps focus" |

No type's shape breaks a host: nothing was stopped for the seam.

### Validation
- **Wide tier.** `npm test`: 399 of 399 (380 before). `npm run check`: clean. `npm run build:plugin`: clean. Each run
  under a time limit (`perl -e 'alarm N; exec @ARGV'`; this machine has no `timeout`).
- **With `API_04_engine-days.patch` applied**, on a copy of the tree outside the repo: 401 of 401, `tsc` and the build clean. The
  patch passes `git apply --check` on the tree as left.
- **The built manifest** (`dist/plugin/journal/manifest.json`) lists `read_days, add_entry, replace_block, delete_block,
  insert_after, replace_entry, delete_entry`, chips `block, entry, days`, five change words, `seam` 2; the built
  `skill.md` names those seven tools and no other.
- **Each new test was made to fail**: eleven one-line breaks of the code (the marker left in a `days` chip, the heading
  match, `not-empty`, `no-writing`, the hint, `blocks`, the read's `withoutIds`, `data-entry`, the `entry` kind, its
  text, the heading step of `replace_entry`), each caught by a test, each file put back.
- **Seen on the dev page**, patched copy only (my own server on 5193, none was running; stopped by its process id; it
  ran over the copy's own `dev/data`, so the repo's was never opened): all 19 entry headings carried `data-entry`, and
  the mark on an entry of three blocks logged one `chat.add`. Not seen: a chip resolved in a real chat (the dev page
  has none; `resolve` is held by its tests), and nothing in nclite.

### Issues & Resolutions
- **"Send the page each entry's stored id" needs `dayOf` (`src/engine/days.ts`), which was not among the files
  granted.** Not edited. Everything else of FE_02-O1 is in place and proven against a fake host that sends ids as the
  patch makes the engine send them; the patch adds a test that holds that fake's day equal to the engine's own
  (`tests/view/chips.test.ts`), and one of the route itself (`tests/routes.test.ts`). The tree is green with the patch
  and without it.
- **`replace_entry` is three of the store's edits, not one `range`.** One range would have needed its own tidying of
  the writing and its own refusal of a heading, which are the store's (`planInsert`, `planReplace`). FMT_03's warning
  about a range after a heading's last word does not arise: the range is made on the day with its ids (`withIds`), and
  it only removes. The order matters: what is there goes first, so the day is never bigger on the way than it ends,
  and a day near `MAX_DAY_BYTES` can still be made shorter.
- **The nearest block is scored from both ends**, not the start alone: a typo in a block's first word shares no start.
  Several blocks sent as one are nearest whichever of them is longest; the sentence after the quote says why they
  match none.
- **The fake DOM's `dataset` cannot delete**, so `setRange` sets `data-entry` and never clears it. A heading's element
  is a heading for as long as it lives, so nothing needs clearing.
- **`.claude/rules/cortex-change-protocol.md` asks for a line in `cortex/LOG.md`, and `CLAUDE.md` loads
  `cortex/PROFILE.md`; neither file exists** (AGENTS.md § Records and TASK-STATUS.md § On Completion: the commit and
  this folder are the record). No log line was written. The `.claude/` mirrors look older than the kernel beside them.
- **Long File Strategy**: kept. `write.ts`, the new tests and these notes were written in parts; no connection reset.

### Caught Beyond the Brief
1. **`delete_block` on a later entry's heading saved, and gave the writing under it to the entry above** (Step 1, 3).
   A bot was told "Saved" for what the person would call their entries merged. Refused now.
2. **A bot that only reads a tool's text never learned a new entry's id**: `journal.saved` named the version alone, and
   `add_entry` then `insert_after` needed a read. Whether nclite shows the model `structuredContent` is not established
   in this repo. The sentence now carries both, so it does not matter.
3. **An id is one entry's in its day only** (FMT_03, Caught 5). A bot that passes one day's id with another day's
   date gets `no-entry`; the sentence now says that may be why.
4. **`TEXT_MAX_CHARS` (20,000) bounds one `replace_entry`**: an entry longer than that can be rewritten only to
   something shorter, then added to with `insert_after`. Said nowhere to the bot but in the schema's `maxLength`.
5. **A write answers keys, and no tool takes a key.** `blocks` is what the step asked for and what code and `reveal`
   use; a bot names a block by its text, which it knows because it sent it. The skill says so in one sentence.
6. **The page counts an entry's size with its marker in it** (`entryChips`): an entry within a marker's length of
   `CHIP_TEXT_CHARS` is said to be too much when `resolve` would have sent it. Erring that way never stages a chip
   that is then refused.
7. **`tests/budget.test.ts` measures a refusal where it means a write**: its `insert_after` passes `entry: '09:00'`,
   which is no id, so the call is refused `input`. Not this task's file. `tests/tools.test.ts` "an entry of as many
   blocks as a day may hold is changed, rewritten and removed with every answer inside the reply limit" measures real
   writes for the tools.
8. **The dev page logs a chip's label and detail, not its kind** (`chip`, `dev/host.ts`): a `block` chip and an
   `entry` chip of one entry read alike there.
9. **The skill's scenarios are owed again** (nclite TRACKER `N220`, as § The skill says): this changes what it tells a
   bot to do, and they cannot be run from here.

### Deviations from Plan
1. **`delete_block` no longer answers as before in one case**: a heading over writing (The choices, 3). Step 7 asks
   for "the old five tools answering as before"; step 3 asks that a bot removing a heading be sent to `delete_entry`.
   Where they pull apart the bug went. Every other case of the five is as it was, and their tests pass unchanged but
   for what a write now adds (`blocks`).
2. **`ReadDay.text` is not the file byte for byte** (The choices, 4): the choice the planner asked this task to make.
3. **FE_02-O1 is not live until `dayOf` sends ids** (Requests, 1): a file outside this task's.
4. **A fifth change word, `journal.change.remove`**, not in the steps: "Removed writing from…" under-says an entry
   gone. An addition to the manifest's `changeWords`.

### Requests (files this task does not own)
1. `src/engine/days.ts` (`dayOf`), `tests/routes.test.ts`, `tests/view/chips.test.ts`: apply
   `API_04_engine-days.patch` (`git apply` from the repo's root). **Blocking for FE_02-O1** in the running app; not for
   the tree. `tests/routes.test.ts` changes because three of its tests expect a day's blocks with no `id`.
2. `src/view/move.ts` (`moveEditOf`): name the entry and `before` by `blocks[0].key`, not `.id`. Not blocking: the two
   are equal while `entrySpans` is read from blocks alone, which `drag.ts` does.
3. `docs/specification/plugin.md`, outside § Tools and § The skill, for the doc audit (VERIFY_01). Claims this task
   made untrue:
   - § The manifest: the JSON sample (seven tools, three chips, five change words).
   - § The data, "A heading's block is its words": "A day sent as its whole text is the file as it is, markers
     included: `read_days`' `text` … and a `days` chip's text". Neither holds a marker now.
   - § Routes: a `Block` may carry `id` (once Requests, 1 lands).
   - § References and § Resolve: no row for the `entry` chip; `days`' text is `withoutIds`; `journal.chip.entry-too-long`.
   - § The view, Add to chat: "An entry is staged as the `block` chips of its writing" and the three test titles
     after it, which changed (`tests/view/adding.test.ts`); the `chat` row of the host table; "A chip is `{ kind:
     'block', … }`"; `tests/view/ids.test.ts`' title on staging.
   - § Words: `journal.plugin.chips.entry`, `journal.saved.removed`, `journal.change.remove`.
   - § The types: `WriteResult`'s shape, `EntryChipRef`, `Block.id`.
4. `dev/host.ts` (`chip`): log a chip's kind. Not blocking.

### Open Items
1. **GM: two meanings changed under an unchanged type** (`ReadDay.text`; `delete_block`'s refusal for a heading over
   writing). Blocks nothing. Either he reads them as additions and `SEAM` stays 2, or the number moves.
2. **GM: what nclite must take when it next vendors the Journal**: the two tool names, the `entry` chip kind, the
   change word (For the host app's team, above). Blocks the tools' use in nclite if it lists tools by name.
3. **The skill's scenarios** (Caught, 9). Blocks nothing here.
4. **Whether `entryChips` keeps its block-by-block path once the engine sends ids.** It is then reached only by a page
   sent none. Keep it (a view that works on an engine that gives less), or take it out with its test.
