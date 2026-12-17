# The Journal as a plugin

The Journal is one page of Markdown per day, entries by time, kept in the bot's workspace. The person writes in place,
beside the chat; the bot reads and writes through tools; each sees the other's change as it lands. It is a plugin to
nclite's contract, and this page is its interface: what its folder holds, what its engine and view give, its routes, its
references, its tools, its words and its look. Built for nclite, vendored with nclite's `scripts/plugin-vendor.ts`.

**The contract is nclite's**, not this repo's: `src/vendor/plugin-host/plugin-host.ts` is a copy of nclite's `shared/plugin-host.ts`
(§ The copies of nclite's files), and its members are described there and in nclite's `docs/plugins.md`. This page names a contract
type where the Journal gives or takes one and says only what the Journal does with it. Where this page and the contract
disagree, the contract wins.

Each rule names the test that holds it. A test named here that does not exist yet says which task writes it: **JR_02** the
engine's core (the day format, the store, the routes, `watch`, `resolve`); **JR_05** the bot's tools, their instructions,
the skill and the words; **JR_03** the view's port, every piece of state inside the mount; **JR_04** the view on the real
host (`mount`, the `PluginView` it gives, the look); **build** the `bin/` changes (`bin/types.ts`, `bin/sync-*.ts`,
`bin/build-plugin.ts`), which the orchestrator assigns.

## The folder

`npm run build:plugin -- --out <dir>` writes the folder (default `dist/plugin/journal/`), and only that. The same input gives
the same bytes; nothing names the machine.

| Part | What it is | From |
|---|---|---|
| `manifest.json` | § The manifest | `src/manifest.ts` |
| `view/journal.js` | Browser ES module, one export, `mount`; no import, no chunk | `src/view/` |
| `view/journal.css` | The one stylesheet, every rule under `.journal` (§ The look) | `src/view/journal.css` and its parts |
| `view/fonts/` | The faces the sheet declares, and each family's licence text beside them (§ The look, Type) | `src/view/fonts/`: `FONTS` and `FONT_LICENCES` (`src/manifest.ts`), copied by `shipFonts` (`bin/build-plugin.ts`) |
| `engine/engine.js` | Node ES module, one export, `createEngine`; imports `node:` modules only | `src/engine/` |
| `words.json` | Every sentence the person or the bot reads, by key (§ Words) | `words/words.json` |
| `skill.md` | What the bot reads every turn while the Journal is on (§ The skill) | `skill/SKILL.md` |
| `plugin.d.ts` | The types a host compiles against (§ The types) | `src/vendor/plugin-host/plugin-host.ts` and `src/seam-types.ts` |
| `vendored.json` | The sha256 of each nclite file this repo carries a copy of, by its path in nclite (§ The copies of nclite's files) | `src/vendor/*/SHA256.json` |

Proven by `tests/build.test.ts`: "a clean build writes exactly the folder parts", "two builds give the same bytes", "the
engine bundle imports only node: modules", "the view is one file with no import, exporting only mount", "the folder names no
absolute path or user name".

## The copies of nclite's files

Two folders of this repo are copies of nclite's files, never edited here, and they are held in two different ways:

- `src/vendor/markdown/`: every `.ts` file under nclite's `shared/markdown/`, its `inline/` folder included (not the
  tests; `COPIES`, `bin/sync-nclite.ts`): the parser the chat uses, with block offsets
  (`parseMarkdownSpans`) and the serializer (`blockMarkdown`, `blocksMarkdown`, `inlineMarkdown`). **Code the Journal runs,
  so held byte for byte**: nclite's test compares each entry of `vendored.json` with its own file, and **a change to nclite's
  parser fails nclite's tests until this repo is synced, rebuilt and vendored again** (`docs/plugins.md` § How a plugin
  reaches nclite).
- `src/vendor/plugin-host/plugin-host.ts`: nclite's `shared/plugin-host.ts`, the contract. **Types and bounds the Journal is
  built against, so held by structure**: nclite pins the Journal's seam in its row and compiles its host against this repo's
  `plugin.d.ts`. Its `vendored.json` entry records what this build was made against and is never compared, so a change to the
  contract that is not breaking needs no rebuild here; one that is breaking fails nclite's app check until this repo is
  synced, `SEAM` is raised, and the Journal is rebuilt and vendored. Every optional member the view uses (`savePdf`,
  `header`) is looked for as it mounts, so the Journal runs on a host that gives less, drawing its own controls instead
  (§ The view).

Each folder has a `SHA256.json` (file name to sha256), written by `npm run sync:nclite -- <nclite checkout>`
(`bin/sync-nclite.ts`). The build writes `vendored.json` from the two manifests, keyed by nclite's path:

```json
{ "shared/markdown/index.ts": "<64 hex>", "shared/markdown/inline.ts": "<64 hex>",
  "shared/markdown/inline/autolink.ts": "<64 hex>", "shared/markdown/inline/chars.ts": "<64 hex>",
  "shared/markdown/inline/pairs.ts": "<64 hex>", "shared/markdown/inline/tree.ts": "<64 hex>",
  "shared/markdown/parse.ts": "<64 hex>", "shared/markdown/repair.ts": "<64 hex>",
  "shared/markdown/serialize.ts": "<64 hex>", "shared/markdown/types.ts": "<64 hex>",
  "shared/plugin-host.ts": "<64 hex>" }
```

Proven by `tests/build.test.ts`: "the vendored … holds exactly the files its manifest lists, each matching its sha256" (for
each copy), "the vendored … holds no test files", "vendored.json names every copied file by its nclite path, with its
sha256".

## The manifest

`src/manifest.ts` `manifestOf(version)`, written to `manifest.json` as below (`version` is `package.json`'s). Text is a
words key. The `input` of each tool is that tool's JSON Schema exactly as `tools.list()` gives it (§ Tools).

```json
{
  "id": "journal",
  "name": "journal.plugin.name",
  "version": "0.1.0",
  "seam": 2,
  "icon": "journal",
  "view": { "module": "view/journal.js", "styles": ["view/journal.css"], "export": "mount",
            "fonts": ["view/fonts/figtree-variable.woff2", "view/fonts/bricolage-grotesque-latin-wght-normal.woff2",
                      "view/fonts/literata-latin-wght-normal.woff2", "view/fonts/literata-latin-wght-italic.woff2"] },
  "engine": { "module": "engine/engine.js", "export": "createEngine" },
  "chips": [
    { "kind": "block", "words": "journal.plugin.chips.block" },
    { "kind": "entry", "words": "journal.plugin.chips.entry" },
    { "kind": "days", "words": "journal.plugin.chips.days" }
  ],
  "tools": [
    { "name": "read_days", "words": "journal.tool.read_days", "input": { "…": "§ Tools" }, "writes": false },
    { "name": "add_entry", "words": "journal.tool.add_entry", "input": { "…": "§ Tools" }, "writes": true },
    { "name": "replace_block", "words": "journal.tool.replace_block", "input": { "…": "§ Tools" }, "writes": true },
    { "name": "delete_block", "words": "journal.tool.delete_block", "input": { "…": "§ Tools" }, "writes": true },
    { "name": "insert_after", "words": "journal.tool.insert_after", "input": { "…": "§ Tools" }, "writes": true },
    { "name": "replace_entry", "words": "journal.tool.replace_entry", "input": { "…": "§ Tools" }, "writes": true },
    { "name": "delete_entry", "words": "journal.tool.delete_entry", "input": { "…": "§ Tools" }, "writes": true }
  ],
  "skill": "skill.md",
  "words": "words.json",
  "changeWords": ["journal.change.entry", "journal.change.replace", "journal.change.delete", "journal.change.insert",
                  "journal.change.remove"]
}
```

- **No `settings`.** nclite draws none yet, so there is no paper switch: the page follows the bot's light or dark
  (nclite PLAN O5). The Journal's own options (§ The view) are not settings of the manifest: the view draws them and
  keeps them itself.
- **`view.fonts`** is `FONTS` (`src/manifest.ts`), each under `view/fonts/`: the faces the sheet declares (§ The look).
- **`chips`** is the list `manifestOf` writes, one for each kind `resolve` answers (§ Resolve); **`tools`** is
  `toolDecls()` (`src/engine/tools/schemas.ts`); **`changeWords`** is `CHANGE_WORDS` (`src/manifest.ts`).
- **`icon` `journal`** is a name nclite adds to its icon list when it vendors the Journal; until then nclite draws its plugin
  glyph.
- **`seam`** is `SEAM` (`src/seam.ts`), raised by one with every breaking change to `plugin.d.ts`, the contract's included.

Proven by JR_05 `tests/manifest.test.ts`: "the manifest's tools are exactly tools.list(): names, schemas and words",
"every chip kind the manifest declares is one resolve answers, and a kind it does not declare is refused",
"every words key the manifest names is in words.json", "lists every face the view ships; the faces and each family’s
licence are the files in src/view/fonts, and nothing else is (a build rule: the files must exist)", "every changeWords key
starts journal. and is used by a tool".

## The data

`createEngine`'s `dir` is the data folder nclite makes: `.journal/` in the bot's workspace (nclite's plugin table, the
default `.<id>`). Inside, one file per day:

```
.journal/2026/11/2026-11-07.md
```

- **A day file** (`src/format/` `checkDay`, carried from the proof's `format.ts`): the first line is
  `# Weekday D Month YYYY`, matching the file's date; each `## HH:MM` or `## HH:MM · Title` starts an entry, times `00:00`
  to `23:59`, and so does `## Title` alone, an entry with no time (GM, 2026-11-09; its title may not start like a time,
  `9:30`); an entry's body is paragraphs, lists (to-dos included) and quotes; no front matter, no HTML, lines end with a
  plain `\n`. The file keeps one id and only one, an entry's own (below). Dates are `YYYY-MM-DD` throughout, worked out in
  UTC so a time zone never moves a day.
- **An entry's id is kept in its day file, and stays until the entry is removed** (GM, 2026-12-15). It is held by the
  marker, a comment that ends the entry's heading line, which a Markdown viewer that renders HTML does not show (one
  that shows raw HTML as text shows the comment too: § Not covered):

  ```
  ## 09:30 · Title <!-- id:1f3a9c0e-0 -->
  ```

  The marker's form and the id's shape are declared once, in `src/format/blocks.ts`: `writeId` writes a heading line with
  its marker, `readId` reads one (a marker spaced by hand is still read), and `ID_RE` is the id's shape, which is a block
  key's (below). Only the end of an entry's heading holds a marker: a comment anywhere else, or an id of another shape, is
  that line's own text, read and refused as it was before. `entryOf` gives an entry's time and title without the marker.
  Proven by `tests/format.test.ts` "the marker has one written form, a comment that ends the heading line, and reads back as
  the id it holds", "a marker spaced by hand is still read; any other comment, or an id of another shape, is the line’s own
  text", "entryOf gives an entry’s time and title without the marker, and the id it stores", "a comment anywhere but the end
  of an entry’s heading is treated as it was: the line’s text, and a problem where it was one".
- **A day needs no marker to be valid.** An entry written with none, by hand or by a tool that knows nothing of ids, is a
  whole entry: it answers to its heading's key or, where another entry already stores that value, to the next key free, so
  an id worked out never equals a stored one (`entrySpans`, `src/format/entries.ts`). An id is one entry's: a second
  heading that stores an id already met in the file (an entry copied by hand, marker and all) is read as storing none.
  `entriesOf` gives each entry with its id: what the bot names an entry by, so an entry with no time, or two at one time,
  are named all the same, and an entry whose heading was changed is still named as it was. Proven by `tests/format.test.ts`
  "a day with markers and the same day without both keep the rules, and read as the same entries", "an entry with no marker
  answers to its heading’s key, and withIds stores that same id: what a reader was told stays true", "a stored id is the
  entry’s whatever its heading then says, and wherever it then stands", "a copied marker is not trusted twice: the first
  entry keeps the id, the copy is read as storing none, and a save gives it its own", "an id worked out for an entry never
  equals one another entry stores", "a marker deleted by hand leaves a valid day, whose entry answers to its heading’s key
  again".
- **Every save stores every entry's id; reading a day never writes it.** `plan` (`src/store/edits.ts`) gives the day its
  ids first (`withIds`) and plans the edit on that, so each entry keeps the id a reader was told before the save, wherever
  the edit puts it; what the edit adds is given its id last (`checked`). A new heading takes the place of the old one's
  words and the line keeps its id (`planReplace`); a marker sent with a heading, or typed after a title, is not the
  writer's to choose and is dropped. A `range` names bytes of the file as it was read and is held to them; it is then
  made in the day with its ids, its places moved past the markers written before them (`withIdsAt`), so it starts after
  the marker of a heading it follows and ends before the marker of a heading it ends on. One that names a heading as the
  page shows it, without the marker, ends before the marker too (`planRange`). An undo is a `range`: it puts a day that
  held its ids back to the byte, and a day that held none back with each entry's id stored. A marker is counted as any byte is (`dayFits`). Proven by `tests/store.test.ts` "reading a
  day never writes it; the first save of any kind stores every entry’s id, the one a reader was told", "an id survives a
  body edit, a retime, a retitle and a move: one marker to an entry, unchanged", "an entry written straight into the file
  gets its id on the next save, and keeps the id a reader saw", "entries under one heading keep the ids they were read with
  when one of them goes, moves or loses its heading", "a heading is saved with the id its line had, whatever marker is sent
  with it; a new entry’s title carries none", "a range that names a heading as the page shows it leaves its marker; the
  entry the range writes is given its id", "an undo puts a day that held no ids back with the ids its entries were read
  with", "a marker is counted as any byte is: a day that fits only without its ids takes no save until there is room".
- **A heading's block is its words.** `blocksOf` (`src/format/blocks.ts`) gives an entry heading's block without its
  marker: its `text` and its key are the heading's words, and its `end` is the end of the line, marker included. So nothing
  that shows, keys, edits or sends a block holds a marker (the page, a `block` chip, a saved PDF), and storing an entry's id
  changes no block's key. The page names an entry by its heading's key when it moves or removes it, which is the entry as
  the person saw it (`keyed`, `src/store/edits.ts`); read from blocks alone, `entrySpans` gives that key as the entry's id.
  The engine's `entrySpansOf` reads the stored ids from the file's text.
  **No day is sent with a marker either.** `read_days`' `text` (`readDay`, `src/engine/tools/read.ts`) and a `days` chip's
  text (`days`, `src/engine/resolve.ts`) are `withoutIds` of the file (`src/format/entries.ts`: a day's text with no
  marker), and an `entry` chip's text is its heading's words and the writing under it (`entry`, `src/engine/resolve.ts`).
  An entry's id is sent beside its heading instead: to the bot in a read's list of entries (§ Tools), and to the page as
  `id` on each entry heading's block (`sentBlocks`, `src/engine/days.ts`; § Routes).
  Proven by `tests/format.test.ts` "a heading’s block
  is its words: the marker is inside its place in the file, and in neither its text nor its key", "read from blocks alone,
  as the page reads a day, an entry is named by its heading’s key", and `tests/view/ids.test.ts` "no marker is on the page:
  not in what is shown, nor in what a block holds as its text", "a heading retimed and retitled in the editor is saved onto
  its own line: the marker is not the editor’s to lose or to type over", "a move sent as the page names it (moveEditOf)
  takes each entry’s id with it", "an entry staged for the chat names itself by its stored id and shows no marker, and it
  resolves to words alone", "a saved PDF holds no marker"; `tests/resolve.test.ts` "a days chip’s text holds no id marker:
  each day’s writing as read_days shows it (FMT_03-R2)"; `tests/routes.test.ts` "each entry’s heading is sent with the
  entry’s id, the one read_days lists, before any is stored and after; no other block has one (API_04)"; and
  `tests/tools.test.ts` "a day is read with no id marker, each entry’s id beside its heading; a heading is matched as read,
  and with its marker too (FMT_03-R3)".
- **The entry rules have one home**, `src/format/entries.ts`, which the engine plans by and the view draws by, so neither
  restates them: `entrySpans` groups a day's blocks into entries (the date line belongs to none; `entrySpansOf` from a day's
  text), `placesFor` says where an entry may be moved to, `inOrder` and `timePlace` are time order, and `hasWriting` says
  whether a day holds anything past its date line. Proven by `tests/format.test.ts`:
  "entrySpans groups a day into entries, each heading with the writing under it, and leaves the date line out", "entriesOf is
  the same entries, as the day reads them", "a day has writing when it holds anything but its date line".
- **Order**: an entry with a time is placed by its time (before the first entry with a later one); one with no time stays
  where it was put, and a new one goes at the end of the day. Time order is strict, one entry to a time (`inOrder`): a new
  entry or a new time at a taken one is refused `entry-exists`. **An entry keeps time order when its time changes**: a heading
  replaced with another time moves its entry, writing and all, to where that time falls (`inTimeOrder`, `src/store/edits.ts`;
  the day is then rebuilt as a move rebuilds it, § Routes),
  whether the person or the bot made the change; the bot's answer names the entry where it now is (`headingAt`,
  `src/engine/tools/write.ts`). One with no time, or already between its timed neighbours, stays. `placesFor` is the same
  rule for a move: an entry with no time may go anywhere, one with a time only where the timed entries stay in order, and
  where it already is is always a place. Proven by `tests/store.test.ts` "a heading given a new time moves its entry, writing
  and all, into time order (GM, 2026-11-19)", `tests/tools.test.ts` "a heading given a later time moves its entry into time
  order, and the answer names it there (GM, 2026-11-19)", and `tests/format.test.ts` "an entry with no time may go anywhere;
  a timed one only between its timed neighbours", "where it already is is always a place".
- **A title cannot start like a block.** Beside the time-like start the format refuses (`entryOf`), the view refuses a title
  that starts like a list, a to-do, a quote or a heading (`BLOCKISH_RE`, `headingMarkdown`, `src/view/specs.ts`), saying
  `journal.view.write.titleShape`, since `- milk` as a title would be saved as the heading `## - milk`. The check is the
  view's own; the engine's rule for a title is `entryOf`'s. Proven by `tests/view/dom-tree.test.ts` "refuses a title that
  starts like a list, a quote or a heading (GM, 2026-11-19)".
- **A day with only its date line has no page.** `hasWriting` is false for it; the engine's `GET pages` leaves such a file
  out (§ Routes) and the view draws it as a day with no page (`hasPage`, `src/view/days.ts`). The file stays: `GET days` still
  says `exists`.
- **Offsets** are into the file's text as a JavaScript string indexes it (UTF-16 code units), from nclite's parser:
  `parseMarkdownSpans(text)` gives each top-level block `{ block, start, end }`. The Journal never re-scans the grammar.
- **A block's key** is stable on screen and in a chip: the FNV-1a 32-bit hash of the block's text (offset basis
  `0x811c9dc5`, prime `0x01000193`, over UTF-16 code units), as 8 lowercase hex digits, then `-` and how many blocks with
  the same text come before it in the file: `9c1f02ab-0`. Any change to a block's text changes its key. An entry heading's
  text is its words, so the id its line stores is no part of its key.
- **A day's version** is the first 16 hex digits of the sha256 of the whole file; a day with no file has version `null`.
- **Writes are atomic**: a temporary file `.<random>.tmp` in the day's own folder, then a rename over the day's file.
  A day the Journal writes is always one that passes `checkDay`.
- **Only what changed is written.** An untouched block's bytes are its slice of the file as it was (nclite's serializer cannot
  round-trip every tree); only a block the person edited in place is written from the editor's tree (`blocksMarkdown`). The
  one thing a save adds beside its edit is the marker of each entry that stored no id.

**A day that breaks the rules** (the bot or the person edited the file by hand) is read, never crashed on: its blocks are
parsed as they are, and its `problems` list what is wrong, in the Journal's words. It is shown as it is, read only, with
its problems over it, and every write to it is refused (`malformed`), the bot's tools included, which tell the bot to fix
the file itself. A day that is too big is not read: its day says `too-big` and shows nothing else. Too big is any of: over
`MAX_DAY_BYTES` (256 KiB) as a file, over `MAX_DAY_BLOCKS` (2,000) top-level blocks, or over `MAX_DAY_JSON_BYTES` (384 KiB)
as its text sent as a JSON string (`dayFits`, `src/store/size.ts`). The last two keep a day legal by size from answering
past the contract's reply limit: each block costs an answer its key and offsets, and a control character is sent as six
bytes, so a 256 KiB day of tiny blocks once answered 5.5 MB, and one of U+0001, 1.57 MB (review S2).
Anything in `.journal/` that is not a day file at its own path (`YYYY/MM/YYYY-MM-DD.md`, the date real) is not read.

**The bot can change `.journal/`, so the engine reads and writes it as an equal's ground** (the store's `DayFile` state
`odd`): a day path that is a link or a folder, or that sits under a month or year folder resolving outside the data
folder, is never read through or written through. Its day is shown with the problem `journal.problem.not-a-file` and
every write to it is refused. The file is opened with `O_NOFOLLOW`, and each folder above it is checked by its real path
against the data folder. A write that would make a day too big (any of the three) is refused `too-big` and writes nothing. An
edit's offsets must be whole numbers from 0 with `end` not before `start`, or the edit is refused `unreadable` (a negative
`start` once counted from the end). A day lists at most 20 problems (`MAX_PROBLEMS`), each said once, so a broken page
still answers small.

Proven by JR_02 `tests/format.test.ts` and `tests/store.test.ts` (carried from the proof, with the sample days of
2026-09-28 to 2026-10-09 as fixtures under `tests/fixtures/days/`, never shipped) and: "a day that breaks the rules is read
with its problems and refused for every write", "a day over MAX_DAY_BYTES is too-big and not read, and no write makes
one", "a day over MAX_DAY_BLOCKS blocks, or whose text as JSON is over MAX_DAY_JSON_BYTES, is too-big, and no write makes
one" (FIX_01b), "a write leaves every untouched block’s bytes as they were, over every sample day", "a write is atomic: a reader sees
the old file or the new one, and no temp file is left", "an edit writes only under the data folder: a bad date, a link, or
a folder leading out is refused", "a day that breaks the rules says each problem once" (`tests/format.test.ts`).

## The engine

```ts
createEngine(options: PluginEngineOptions): PluginEngine   // src/engine/engine.ts
```

`PluginEngineOptions` and `PluginEngine` are the contract's. The Journal uses `dir` and `warn` (a day it cannot read, a
watch that fails); it shows nothing in place of `dir`, so `name` is not read; it reads no `flags`. It has no `image`: every
picture is the host's 404. Nothing is held in memory that the files do not say, so a restart loses nothing, and two engines
on one folder (never in nclite) would not corrupt it.

### Routes

The person's calls, through nclite's pass-through, with `caller` `{ by: 'person' }`; any other caller is answered `403`.
`path` is relative and carries its query; every other path answers `null` (nclite's `404`). A problem is
`{ "title": <sentence>, "status": <the reply's status>, "code": <code>, "day"?: Day }`.

**`GET days?from=YYYY-MM-DD&to=YYYY-MM-DD`**: every day from `from` to `to`, both included, at most `MAX_RANGE_DAYS` (93);
a day with no file is a gap, not an error. `200`:

```ts
interface Day {
	date: string;               // YYYY-MM-DD
	title: string;              // "Saturday 7 November 2026": dateTitle, src/format/dates.ts
	exists: boolean;
	version: string | null;     // 16 hex, null when no file
	blocks: Block[];            // empty when no file or too-big
	problems: string[];         // the Journal's sentences; [] for a day that keeps the rules
}
interface Block { key: string; start: number; end: number; text: string; id?: string }
// id: on an entry's heading only, the entry's id (§ The data): what an `entry` chip names it by. The edits below never take it.
// 200: { "days": Day[], "next"?: "YYYY-MM-DD" }
// 400 problem, code "dates": not dates, backwards, or more than 93 days
```

The answer holds **whole days from `from` until the next would take the days' text past `DAYS_MAX_CHARS` (300,000
characters), or the answer past `REPLY_BUDGET` bytes as JSON** (the contract's `REPLY_LIMITS` `bytes` less 64 KiB for the
host's wrapping, `src/store/size.ts`, measured with `jsonBytes` as the host measures it), always at least one; `next` is then
the first day left out, and the view reads on from it. A day that is not too big (§ The data) answers well inside
`REPLY_BUDGET` alone, so the first day always fits; the host answers anything over `REPLY_LIMITS` as too large.

**`GET pages?before=YYYY-MM-DD&limit=N`**: the days that have a page (a file holding more than its date line,
`hasWriting`; one with only that is passed over, and listing goes on past it, so a batch still gives `limit` pages when the
journal has them, `readPages`, `src/engine/days.ts`) before `before` (not included), newest first, at
most `limit` (1 to `MAX_PAGES`, 31; `PAGES_DEFAULT`, 10, when left out), for the view's running journal. The day files are
found by walking the year and month folders (`datesWithPages`, `src/store/folders.ts`), never through a link. `200`
`{ "days": Day[], "next"?: "YYYY-MM-DD" }`, each day whole, under the same budget as `days` (always at least one); `next`
is the oldest day given, and only when an older page with writing is left (a run of bare files promises nothing), so the
view reads on with `before=next`. `400` `dates` (not a date) or
`limit`. Proven by `tests/routes.test.ts`: "pages answers only the days that have a page, newest first, before a date, and says
where to read on", "pages gives PAGES_DEFAULT when not told how many, none for an empty journal, and refuses a bad date or
limit", "pages stops at the budget, always gives one day, and says next", "a file holding only its date line is no page, and
reading on still reaches the older ones" (which also holds that older bare files give no `next`).

**`POST edit`**, body one `Edit`, JSON (`src/store/edits.ts` `plan`). Four are anchored to bytes the view saw (the proof's
edits) and four name what the person saw, and the engine does the bytes. Each is refused, never merged, when what it names
has changed:

```ts
type Edit =
	| { op: 'replace'; date: string; start: number; end: number; before: string; after: string }   // '' after deletes
	| { op: 'insert'; date: string; start: number; end: number; before: string; text: string }     // new writing after a block
	| { op: 'entry'; date: string; time: string | null; title: string | null; text: string }       // a new entry: by time, or none and a title
	| { op: 'range'; date: string; start: number; end: number; before: string; after: string }     // exact bytes: an undo, or an entry put between two others
	| { op: 'move'; date: string; entry: string; blocks: string[]; before: string | null }        // entry, before: a heading's key (before null: the end); blocks: the entry's keys as seen
	| { op: 'remove'; date: string; entry: string; blocks: string[] }                             // the entry as seen (its blocks' keys), writing and all
	| { op: 'clear'; date: string; version: string }                                              // every entry; the date line stays
	| { op: 'join'; date: string; first: string; second: string; text: string };                  // two paragraphs by key, as one: Backspace
// 200: { "day": Day, "undo": RangeEdit }
// 400 "unreadable": not an Edit · 409 "changed": the bytes, entry or version moved (with day) · 422 "rules", "heading",
//     "date-heading", "entry-exists", "order", "join", "malformed", "too-big" (with day)
```

**`move`, `remove`, `clear` and `join` name what the person saw: an entry by its heading's key (a `Block`'s `key`, never
its `id`; `keyed`), a block by its key, the day by its `version`** (§ The data), so the
view says what it wants and the engine finds the bytes (`planMove`, `planRemove`, `planClear`, `planJoin`,
`src/store/edits.ts`):

- `join` makes paragraphs `first` and `second` (block keys), which must stand one straight after the other, into the one
  paragraph `text`, whatever blank lines lay between them. `text` is the editor's writing, not derived from the two: the
  person may have changed the second before pressing Backspace. A missing key, or a pair not side by side, is `409 changed`; a
  block that is not a paragraph, or `text` that is not one paragraph, is `422 join` with the day (`journal.problem.join`).
  `tests/store.test.ts` "join: two paragraphs side by side, named by key, become the one given, however they were spaced";
  `tests/routes.test.ts` "takes move, remove and clear by entry id and day version…" (a join made, undone, and refused).

- **`move` and `remove` name the entry as the person saw it**: its heading's key and `blocks`, the keys of all its
  blocks, heading first. Unless the entry holds exactly those blocks now, the edit is `409 changed` (`seenIndex`): writing the bot added to
  an entry after the person saw it is never moved or removed unseen, and a key that has come to name another entry under the
  same heading is not taken for it. `tests/store.test.ts` "remove and move name the entry as it was seen…";
  `tests/view/remove.test.ts` "an entry the bot has added to since the person saw it is not removed…".
- `move` puts entry `entry` in front of entry `before`, or at the end of the day when `before` is `null`. A missing `entry` or
  `before` is `409 changed`. A move that would put a timed entry out of time order is `422 order`
  (`journal.problem.entry-order`; `placesFor` decides), and a timed entry moves only by changing its time. A move to where
  the entry already is succeeds and rebuilds nothing (`planMove`): the writing and its spacing stay as they were, and the
  save stores each entry's id, as every save does (§ The data).
- `remove` takes out the entry, its heading and all its writing; a key that names no entry is `409 changed`. `clear` takes out every entry
  of the day and leaves the date line, so the file stays; a `version` that is no longer the day's is `409 changed`. A day
  with no page answers `409 changed` to `move`, `remove`, `clear` and `join` alike.
- **The engine rebuilds the day** from its date line and each entry's own text (its first block's start to its last block's
  end), one blank line between, ending in `\n`; the spacing the file had by hand between its blocks is not carried, and what
  an entry holds inside itself is (`rebuilt`). So a hand-spaced file is moved and removed all the same.
- Each answers its undo as a `range` over the changed bytes, so Undo stays an ordinary `range` and never moves. The view
  sends all four (§ The view). Of the bot's tools only `delete_entry` plans one, a `remove` (`deleteEntry`,
  `src/engine/tools/write.ts`; § Tools); none sends `move`, `clear` or `join`. Should an `order` or a `join` refusal
  reach the tools' own planner, `order` is worded as a page that has moved on and `join` as writing not taken
  (`storeRefusal`, `src/engine/tools/write.ts`).
- A body that is not one of the eight (a missing `entry`, `blocks` missing, empty or not strings, a `version` that is not a
  string, `before` neither a string nor `null`) is `400 unreadable` (`isEdit`).

Proven by `tests/store.test.ts` "move, remove and clear name an entry or a day, and the engine does the bytes (GM,
2026-11-19)", "a hand-spaced file is moved and removed all the same, and each edit undoes by a range", "move, remove and
clear are applied through the store with an undo that restores the file"; and `tests/routes.test.ts` "takes move, remove
and clear by entry id and day version, and answers each with an undo that restores the day".

Every saved edit answers the edit that undoes it (an undo is a save too: on a day that stored no ids it puts the
writing back and each entry's id stays stored, § The data). **The answer is built and measured before the write** (`planEdit`, then
`writeDay`): when the day with the undo would be over `REPLY_BUDGET` (a large change of control characters), the edit is
refused `too-big` (`journal.problem.edit-too-big`) and nothing is written. So an edit that lands always answers `200`, and
one answered as refused never landed (review S2: a landed save once answered `502`). An `entry` at a time the day already has, or a heading replaced to such
a time, is refused `entry-exists`.

**The wire, beyond the routes above.** A served path with the wrong method is `405` (`method`) naming the method it takes
in `Allow`, which nclite's pass-through drops with every header of the plugin's. A query left on `path` (`days?from=…`) is
read. An unexpected I/O failure is `warn`ed and answered `500` (`failed`), never thrown.

**A block open for writing survives a write earlier in the same day.** The person opens a block; the bot adds an entry above
it; the person's offsets are now stale. For `replace` and `insert`, when the block at `start`..`end` is not `before` but
exactly one top-level block of the day's text now equals `before`, the engine anchors to that block instead; when none, or
more than one, does, the edit is refused `changed` with the day as it is. `range` (an undo, or an entry put between two
others) is never moved: it is exact bytes. The answer's `day` gives the view the block's new offsets.
Proven by FIX_01b `tests/budget.test.ts`: "a legal day of tiny blocks lets its week be read, and an edit to it answers
within the limit", the same for "U+0001 text", "an edit that lands never answers as if it failed, even with a large undo", "a
day at every limit at once still answers alone within the limit, by the route and the tool"; and JR_02 `tests/routes.test.ts`:
"days answers every day in the range, gaps included, and refuses a bad range",
"days stops before DAYS_MAX_CHARS, always gives one day, and says next", "a day that breaks the rules, or is too big, is
answered as it is, with its problems", "an open block’s save lands after a write earlier in the same day: its text found once,
it is moved", "a before found twice, or not at all, is refused changed", "an edit anchored to bytes that moved is refused with
the day as it is now", "every saved edit answers its undo, and the undo puts the bytes back", "refuses what is not an edit, a
heading, an entry at a taken time, and any write to a day that breaks the rules", "a caller that is not the person is
refused", "a path the Journal does not serve is null, and a wrong method names the one it takes"; and `tests/store.test.ts`:
"an open block survives a write earlier in the day: its text found once, the edit moves to it", "an undo is refused once the
bytes it would put back over have changed, and never moves".

### Watching

`watch(onChange)` says `{ date: 'YYYY-MM-DD' }` for each day file that appeared, changed or went, from anyone: this engine,
the bot's own file tools, the person's editor. It **polls**, because it runs in nclite's jail, which allows no system file
watcher (the board's ledger polls the same way):

- every `WATCH_POLL_MS` (1,000 ms) while a watcher is subscribed, it stats each month folder (`YYYY/MM`) and the day files
  of any month whose folder changed and of the current and previous month; every `WATCH_SWEEP_MS` (30,000 ms) it stats every
  day file; at most `WATCH_MAX_FILES` (20,000) day files;
- a file's identity is its modification time, size and inode; the first pass only records;
- a write of this engine's own says its day at once, without waiting for the next poll, and is recorded so the next poll is
  silent;
- the first pass, made when the first listener subscribes, only records; the "current and previous month" are the person's
  local today's; the timer does not hold the process open (`unref`) and stops with the last listener; a listener that throws
  does not stop the others;
- a failure to read the folder is `warn`ed once, until a pass succeeds, and the next poll tries again; it never throws out of
  the timer; more than `WATCH_MAX_FILES` day files is `warn`ed once and the rest are not watched;
- a pass with more than `WATCH_MAX_EVENTS` (50) changed days says one catch-up `{}` instead of a `{ date }` each (review S8),
  so a burst of files never floods the host's event stream.

The host turns each into an event `{ plugin: 'journal', ref: { date } }` (or `ref: {}`); `{}`, the watch's or nclite's own
catch-up, makes the view read again every day it shows. Proven by JR_02 `tests/watch.test.ts`: "a day written by another writer is said within two polls",
"an in-place edit of an old month is said by the next sweep", "a burst of writes to one day between two polls is said once",
"the engine’s own write is said at once, and not again by the next poll", "a folder it cannot read is warned once and never
throws", "a listener that throws does not stop the others, and the last stop ends the polls", "at most maxFiles day files are
watched, and the cap is warned once", "a pass with more than maxEvents changes says one catch-up {} instead" (FIX_01b); in
nclite's real jail, by nclite's INT_01 test "a day file written straight into the
folder is heard by a watcher, in the jail".

### References

Every reference the Journal makes is a contract `Ref` (keys of letters, short strings), and it answers every shape it has
ever made, or refuses it, never throws:

| Ref | Shape | Made by |
|---|---|---|
| A `block` chip's `ref` (`BlockRef`) | `{ date: 'YYYY-MM-DD', key: '<8 hex>-<n>' }` | The view's Add to chat on a block, in the writing bar (`blockChip`, `src/view/chips.ts`); an entry's own mark too, on a page sent no entry id (`entryChips`) |
| An `entry` chip's `ref` (`EntryChipRef`) | `{ date: 'YYYY-MM-DD', entry: '<8 hex>-<n>' }`: the entry's id, which is one entry's in its day only, so the ref carries the day | An entry's own Add to chat mark (`entryChips`, § The view) |
| A `days` chip's `ref` (`DaysRef`) | `{ from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }` | `pageChip()`: the days on show; the Add to chat mark by a day's date, for that day (`daysChip`) |
| An event's `ref` | `{ date }`, or `{}`: a pass with many changes, or the host's own catch-up | `watch` |
| A change line's `reveal` | `{ date, key }`, `key` the changed block's new key, absent for a removal | The tools |

`resolve` answers each chip's ref (below). The view's `reveal` reads `{ date }`, `{ date, key }`, `{ date, entry }` (an
`entry` chip's) and `{ from, to }` (`readReveal`, `src/view/reveal.ts`); any other shape is said through `notify`.

### Resolve

`resolve(kind, ref)` says what a chip says now, as the message goes, or why it cannot go:

| Kind | Answers | Refuses |
|---|---|---|
| `block` | `{ where: "Journal, Saturday 7 November 2026, 21:30 · Walk", text: <the block's Markdown> }`: the block with that key on that day, under its entry | `gone`: no block of that day has that key (it changed or went), the day is gone, or the ref is not this shape; `too-long`: a block over the contract's `CHIP_LIMITS.textChars` |
| `entry` | `{ where: <as a block's, naming the day and the entry>, text: <the entry as `read_days` shows it: its heading with no id marker, then its writing> }`: the entry with that id on that day, as it is when the message goes, whatever its heading or writing has become since the chip was made | `gone`: no entry of that day has that id (it was removed), the day is gone, or the ref is not this shape; `too-long`: more than `CHIP_TEXT_CHARS` of text, in an entry's own words (`journal.chip.entry-too-long`) |
| `days` | `{ where: "Journal, 2 to 8 November 2026", text: <each day that has a file, in order, as `read_days` shows it (`withoutIds`: no id marker), a blank line between> }`, `where` naming the one day when `from` is `to`; `text` `''` when no day has a page | `too-long`: more than `CHIP_DAYS` (14) days, or more than `CHIP_TEXT_CHARS` (24,000) characters of text; `gone`: not this shape |
| any other | — | `gone` |

`where` and every `reason` are the Journal's words (§ Words), and no answer carries an `ack`. A day it cannot read is refused
`gone` and `warn`ed, never thrown. Proven by JR_02 `tests/resolve.test.ts`: "a block chip says the block’s text now, and is
gone once its text changed", "every block of every sample day resolves to its own text", "a days chip says each day with a
page, and refuses a range too long", "a days chip’s text holds no id marker: each day’s writing as read_days shows it
(FMT_03-R2)", "a days chip over CHIP_TEXT_CHARS is refused too-long", "an entry chip says the whole entry now, by an id
that outlives a new heading and new writing, and is gone once the entry is", "an entry over CHIP_TEXT_CHARS is refused
too-long in an entry’s own words, and a ref of another shape is gone", "an unknown kind or a ref of
another shape is refused, never thrown at", "a day it cannot read is refused gone and warned, never thrown".

## Tools

Seven tools (`TOOL_NAMES`, `src/engine/tools/schemas.ts`), in MCP's shapes (`tools.list()`, `tools.call()`), on nclite's wire as `mcp__nclite__journal_<name>`. Every input
is checked against its schema by the engine itself (nclite passes it through unread); every write goes through `checkDay`
and the atomic write the person's edits use; a refusal is a result with `isError: true` and
`structuredContent: { refused: <code> }`, its text one sentence saying why and what to do, never a throw. A tool's
`caller` is `{ by: 'agent', agent }`; the Journal records nothing of it.

**Every change of existing writing is anchored and versioned.** For `replace_block`, `delete_block` and `insert_after` the
bot names the day, the entry (its id, as `read_days` lists it) and the block's whole text as `read_days` showed it, and passes the day's `version`
from that read (required): a day that changed since is refused `stale`, an anchor that matches more than one block is refused
`ambiguous` unless `nth` says which, and the offsets the anchor found are then checked against the bytes, as the person's
edits are. `replace_entry` and `delete_entry` name the day, the entry's id and the day's `version`, and no block.
**An entry's id does not change while the entry exists** (§ The data: it is kept on the heading's line), so an id read
once names its entry through every later change, a new time or title included; `no-entry` means the entry was removed.
The tools do not call the person's `applyEdit`: a write composes the store's pieces (`readDayFile`, the rules, the
version, the anchor, `plan`, `writeDay`) so the `version` the bot passed is checked against the very text that is planned on,
and a write landing between the tool's read and its own is refused `stale` rather than moved (the move of the person's open
block, above, is for the person's edits only). `add_entry` changes no existing writing (it places a new entry), so its `version` is optional: given,
it is checked the same way; left out, the entry is placed in the day as it is now.

Shared schema parts (`$defs` written out in each tool's schema; each `description` is a words key's text, § Words):

```json
{ "date": { "type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}$" },
  "time": { "type": "string", "pattern": "^([01]\\d|2[0-3]):[0-5]\\d$" },
  "entry": { "type": "string", "pattern": "^[0-9a-f]{8}-\\d{1,6}$" },
  "version": { "type": ["string", "null"], "pattern": "^[0-9a-f]{16}$" },
  "text": { "type": "string", "minLength": 1, "maxLength": 20000 } }
```

| Tool | Input (`type: object`, `additionalProperties: false`) | Does |
|---|---|---|
| `read_days` | `from` (date, required), `to` (date) | Reads `from` to `to` (`to` defaults to `from`), at most `READ_MAX_DAYS` (31) days and `READ_MAX_CHARS` (60,000) characters, and `REPLY_BUDGET` bytes as JSON (each day counted twice: its sentences and its `structuredContent`): whole days from `from` until the next would not fit, and then says where to read on |
| `add_entry` | `date`, `text` (required); `time`; `title` (string, at most 80 characters, one line; required when there is no `time`, else refused `untimed`); `version` (null for a day with no page; checked when given); `future` (boolean) | A new entry `## time`, `## time · title` or `## title` with `text` as its body: with a time, placed before the first later entry; with none, at the end of the day; makes the day's page when it has none |
| `replace_block` | `date`, `version`, `entry` (an entry's id, the pattern of a key), `block` (text), `text` (required); `nth` (integer from 1); `future` (boolean) | The block under the entry `entry` whose whole text is `block` becomes `text`. The entry's heading is a block too: replacing it gives the entry a new time or title, or takes its time off (`## Title`); a new time moves the entry, writing and all, to where that time falls, and the answer names it there (§ The data, Order) |
| `delete_block` | `date`, `version`, `entry`, `block` (required); `nth`, `future` | Removes that block and the blank line after it. An entry's heading goes only when nothing is under it; over writing it is refused `not-empty`, naming `delete_entry` |
| `insert_after` | `date`, `version`, `entry`, `block`, `text` (required); `nth`, `future` | New writing after that block, under the same entry |
| `replace_entry` | `date`, `version`, `entry`, `text` (required); `future` | Everything under the entry's heading becomes `text`, however many blocks were there. A heading that opens `text` becomes the entry's own, as `replace_block` of the heading would make it; with none the heading stays |
| `delete_entry` | `date`, `version`, `entry` (required); `future` | Removes the entry: its heading and every block under it |

- **A day after today needs `future: true`.** Each write tool refuses a `date` after the engine host's local date
  (`localToday`) as `future`, and saves nothing, unless `future` is `true`; `future` on today or an earlier day changes
  nothing. The check comes before the day is read, so a later day with no page is refused `future`, not `no-page`.
- **`block` is matched whole**: the block's text equals `block` with leading and trailing whitespace of both set aside.
  `nth` counts matches under that entry from the top. A heading matches with or without the marker of its id, so a line
  copied from the file itself is found (`anchored`, `src/engine/tools/write.ts`). Each paragraph, list and quote is a
  block of its own: text that runs over two matches none (`no-block`).
- **`text` holds body writing only** (paragraphs, lists, quotes) except in `replace_block` of a heading, and at the
  start of `replace_entry`'s; a heading anywhere else in it is refused `heading`. The date line is never a block a tool
  can change (`date-heading`).
- **`replace_entry` takes the entry's writing alone, or the entry whole** (`replaceEntry`). A bot that sends back what
  it read, heading first, and one that sends only what goes under the heading both succeed. The heading's own rules hold
  (one line of the three forms; a time another entry has is refused `entry-exists`; a new time moves the entry into time
  order), the line keeps its id whatever marker was sent with it, and a `text` that is a heading with nothing under it is
  refused `no-writing`: it would read as a retitle and empty the entry. It is planned as the store's own edits, one on
  the other (`range` to take what is there, `insert` for the writing, `replace` for the heading), and written once.
- **`delete_entry` is the store's `remove`** (`deleteEntry`): the edit the person's own removal of an entry sends, so the
  day is spaced again as that leaves it. The last entry of a day leaves its date line.
- **`delete_block` never takes a heading from over its writing** (`changeBlock`): the writing would pass to the entry
  above, or, under the day's first entry, be left under none.

**What a read gives.** `content[0].text` is, for each day, a line naming it and its version, its entries in the page's
order, each with its id beside its heading, then the day's writing; a day with no page says so; problems are listed under
their day. **No id marker is shown** (`readDay`, `src/engine/tools/read.ts`: `withoutIds`): `text` is the file's text
with each entry's marker set aside, and `version` is still the file's. Chosen for the bot (API_04): the id is named in
one place; what it reads is what it writes and what it may quote to the person; a block copied from a read is a block of
the page, a heading included; and a read's text is a `days` chip's text. The bot meets a marker only in the file itself,
which the skill covers. `structuredContent`:

```ts
{ days: { date: string; title: string; exists: boolean; version: string | null; text: string; problems: string[];
          entries: { id: string; time: string | null; title: string | null }[] }[];
  next?: string }   // the first day not read, when the range did not fit
```

**What a write gives: all the next change needs, with no read between** (`save`, `src/engine/tools/write.ts`).
`content[0].text` says the day was saved, its new version, the entry's id and how many blocks are under its heading
(`journal.saved`), or that the entry is gone (`journal.saved.removed`). `structuredContent`:
`{ date, version, entry, blocks, key }`: `entry` the id of the entry written in or removed; `blocks` the keys of the
blocks that entry now holds, its heading first, empty once it is gone; `key` the changed or new block's (for
`replace_entry` the entry's heading's), absent for a removal. A block is named by its text, never by its key: a key
changes whenever its block's text does, and is there for code and for `reveal`. `_meta` carries the contract's
change line, `plugin/change`:

```json
{ "plugin/change": { "words": "journal.change.replace", "count": 1, "subject": "Saturday 7 November 2026",
                     "reveal": { "date": "2026-11-07", "key": "9c1f02ab-0" } } }
```

`words` is one of `CHANGE_WORDS` (`src/manifest.ts`): `journal.change.entry`, `journal.change.replace` (`replace_block`
and `replace_entry`), `journal.change.delete`, `journal.change.insert`, or `journal.change.remove` ("Removed an entry
from {subject}", `delete_entry`); `count` the blocks written or removed (1 for a replaced or deleted block or a new entry;
the blocks of `text` for an insert; the blocks now under the heading for `replace_entry`; the entry's blocks, heading
included, for `delete_entry`); `subject` the day's title; `reveal` the day and the block's new key (no `key` for a
removal). A refusal carries no change.

**Refusals**, each `journal.refusal.<code>` in `words.json`:

| Code | When | The bot is told to |
|---|---|---|
| `input` | The input does not fit the schema | Fix the field named |
| `dates` | A range backwards or too long | Fix the dates (forwards, at most the days named) and call again |
| `stale` | The day's version is not the one passed | Read the day again, then change what is there now |
| `no-page` | A change to a day with no page | Start it with `add_entry` |
| `no-entry` | No entry of that day has that id (it was removed, or the id is another day's) | Read the day again and use an id it lists |
| `untimed` | `add_entry` with no time and no title, or a title that starts like a time | Pass a title, or a time |
| `no-block` | No block under that entry has that whole text | Name one block, whole, or rewrite the entry with `replace_entry`. The refusal quotes the nearest block of that entry (`nearest`: the most characters shared from its two ends), at most `NEAR_CHARS` (80) of it, round where the given text first differs, as a JSON string, so a line break shows |
| `ambiguous` | More than one does, and no `nth` | Pass `nth` (1 to the number of matches) |
| `not-empty` | `delete_block` of a heading that has writing under it | Remove the whole entry with `delete_entry`, same date, version and entry |
| `no-writing` | `replace_entry` with a heading and nothing under it | Change a heading alone with `replace_block`; remove the entry with `delete_entry` |
| `entry-exists` | `add_entry` at a time the day has | Add to that entry with `insert_after`, or pick another time |
| `future` | A write to a day after today, without `future: true` | Call again with `future: true` if the person asked for that day; otherwise write on today's page |
| `heading` / `date-heading` | Writing that holds a heading / a change to the date line | Use `add_entry` for a new entry; leave the date line |
| `rules` | The day would break its rules | The rules broken are named |
| `malformed` | The day already breaks its rules | Fix only what breaks the rules, with its own file tools, naming the file `.journal/YYYY/MM/YYYY-MM-DD.md`, and tell the person what was fixed |
| `too-big` | The day is too big (§ The data: `MAX_DAY_BYTES`, `MAX_DAY_BLOCKS`, `MAX_DAY_JSON_BYTES`), or the write would make it so | Ask the person: shrinking it would lose their writing |
| `tool` / `failed` | A tool the Journal has not / an unexpected I/O failure (`warn`ed, never thrown) | Not call it / try again |

Through nclite, an unknown Journal tool never reaches the engine: the host checks the name against the manifest's tools and
answers it first, so `tool` is for a caller that calls the engine directly.

Choices the first draft of this page did not make, each tested: a `text` of only whitespace is refused `input` (the planner
would have turned a replace into a delete); an `nth` past the matches is refused `ambiguous`, saying how many match; a
write that would make a day too big says so (`journal.problem.would-be-too-big`); a description shared by several tools'
fields is one words key each (`journal.tool.field.*`), not a copy per tool; every tool carries MCP annotations
(`readOnlyHint` for `read_days`, `destructiveHint` for `replace_block`, `delete_block`, `replace_entry` and `delete_entry`), and an input is checked by `badField`
(`src/engine/tools/check.ts`), a JSON Schema subset the tools use, with lengths in code points.

`tools.instructions` is two sentences (`journal.tool.instructions`): read the days first and pass back the version read
and the entry's id; every write answers with both, so a next change needs no new read.

Proven by JR_05 `tests/tools.test.ts`: "read_days gives each day with its version and says where to read on",
"a day that breaks the rules is read with its problems, and one too big is named and not read", "add_entry places an entry by
time and makes a missing page", "replace, delete and insert change only the anchored block", "a stale version is refused and
nothing is written", "an ambiguous anchor is refused unless nth says which", "a write's _meta is the contract's change
line, inside its bounds", "every refusal is a result with its code, never a throw", "an input outside its schema is refused
input", "lists the seven tools, the first five as they were, each with a closed object schema, and says the instructions";
API_04: "replace_entry rewrites a three-paragraph entry in one call, and leaves its heading, its id and every other entry
alone", "replace_entry takes the entry back whole: a heading that opens the text retimes or retitles it, the id stays, and
a new time moves it into time order", "delete_entry removes the heading and everything under it in one call, with nothing
left behind", "delete_block refuses a heading that has writing under it and names delete_entry; the writing never passes
to the entry above", "every write answers with the version, the entry and its blocks, so five writes in a row need no read
between", "a mistyped block is refused with the nearest block of that entry, quoted round where the text first differs",
"a day is read with no id marker, each entry’s id beside its heading; a heading is matched as read, and with its marker
too (FMT_03-R3)"; `tests/manifest.test.ts`: "the
manifest's tools are exactly tools.list(): names, schemas and words", "every changeWords key starts journal. and is used by a
tool"; nclite's INT_01 "the Journal's tools add, change and read entries through the run
door".

## The skill

`skill/SKILL.md`, written to `skill.md`, at most `SKILL_BYTES` (contract: 8,192 bytes), kept as far under that as it
can say what a bot needs, since it rides every turn on a host that sends it whole. It opens with front matter, which a host that discloses skills progressively
(nclite, GM 2026-11-07) lists while the rest is read when needed: `name`, the plugin's id, and `description`, one line that
says what the Journal is and when to read the skill, and `label`, the few plain words nclite's Skills page names it by
("Keeps your journal"). Then, in this order:

1. What the Journal is: the person's journal, one page a day, entries by time, kept in `.journal/` in the workspace. Change
   it with the tools, never by writing the files, so the person sees each change and nothing is half-written.
2. Read first: `read_days`, and pass each day's `version`, and the id of the entry changed, back with every change. An
   entry keeps its id for as long as it exists. Every write answers with the new version and the entry's id, so the bot's
   own changes need no read between them.
3. Which tool for what, one line each: the two entry tools (`replace_entry` to shorten, reorder or rewrite an entry,
   `delete_entry` to remove one) before the three block tools.
4. Blocks: each paragraph, each list and each quote is one block, and so is an entry's heading; a block tool takes exactly
   one, named by its whole text; text that runs over two matches none; a block has no id to keep (the key a write answers
   for it changes with its text); several blocks of one entry are changed with `replace_entry`, once.
5. A page's rules, in four lines (the date line, entries with a time, a title or both, body kinds, no HTML), and the one
   thing in the file that is the journal's own: the id marker that may end a heading's line, which `read_days` leaves out,
   and which the bot never writes and leaves where it is when it fixes a file by hand.
6. The person's words are theirs: change them only when asked, and add an entry in their voice only when asked to log
   something for them.
7. What to do on `stale`, `ambiguous`, and on every refusal that sends the bot to the file: `malformed` (fix only what breaks
   the rules) and `too-big` (ask the person before touching it), on `no-block` (name one block, whole, or use
   `replace_entry`) and on `no-entry` (the entry was removed: read again, use an id it lists); after a fix it tells the person what it changed. `malformed` and `too-big` are the only times the skill lets the bot write a file.

Under `add_entry` it says that a day with no page takes `null` as its version, or none (WORDS_01 W3).

It is a prompt: a change to it runs its scenarios (nclite TRACKER `N220`); FIX_01b's change (W3, W4) and API_04's (the
entry tools, blocks, the marker) have not run them yet, so they are owed. Proven by JR_05 `tests/skill.test.ts`: "the skill is within SKILL_BYTES", "the skill opens with front matter naming the plugin, labelling it, and saying when to read it", "every tool the skill names is a
tool of the manifest"; FIX_01b: "every refusal that sends the bot to the file is named where the skill says what to do when
refused", "the skill says what add_entry takes as the version of a day with no page"; API_04: "what the skill says of
blocks, ids and whole entries is what the tools do" (each claim run against the engine; that the skill says it is read).

## The view

```ts
mount(root: HTMLElement, host: PluginHost): PluginView   // src/view/view.ts
```

`root` is empty and has a definite size. The view adds the class `journal` to it, draws everything inside it, and talks to the
world only through `host`. **Every piece of state belongs to one mount**, made by `mount` and dropped by `unmount`: no
module-level variable holds a day, a session, a listener or a timer, so two mounts in one page share nothing.

**Two views of one journal**, on one page (`src/view/views.ts`):

- **Journal**, the running journal, newest first: today, always, then only the days that have a page (GM, 2026-11-09: no
  row per empty day). The recent days, today and the six before it (`RECENT_DAYS`, `recentDays`), are read at once; older
  pages `PAGE_BATCH` (10) at a time from `GET pages`, read on as the person nears the foot, or with Earlier pages
  (`src/view/feed.ts`). Today with no page is one line: its date, named Today, and Start today's page, unseen until that line is pointed at (`.day.gap > header .add-entry`); the line under it offers what every day's does (The line under a day, below). A page left with only its date line (its last entry deleted, or the day removed) is that line too: it has no page (`hasPage`). Where the next
  day down is not the day before, the line under a day ends in Add a page (`gapAdd`, `layout`; a plus and "Page", no
  count of the days, GM 2026-11-09): one day skipped, that day at once, and the control is named for it; more, a strip of those days, newest
  first, `STRIP_DAYS` (7) at most, then Other day… for the calendar held to the gap. A day not shown that gains a page, from anyone, is drawn in.
  Over the first day, and over each day in another month than the day above it, a line names the month and, only there,
  the year (`monthLine`, `layout`, `src/view/feed.ts`); a line that is still right is kept through a relayout, as an
  Add a page is. **The month stays in sight** (P7): its line stays at the top of the pane while its days scroll under it,
  on the page's own ground, and the next month's line comes up over it; a day brought to the top, as when the pane opens
  on the day it was left on (`find`), stops under it, so that day's month is what shows, and the place kept is the first
  day below it (`scrolled`, `src/view/views.ts`). The stylesheet's, § The look.
- **Day**, one day alone under its month's line (`drawDay`, `src/view/views.ts`), for a long day. The day beside the view
  toggle (in the toolbar, or in the app's header) opens its panel: the day before, Today and the day after, over the calendar (`DayPicker.day`, `src/view/day-picker.ts`). A
  step goes there and keeps the panel open on the new day, focus on the step pressed (on Today, once there, the
  calendar), so the days can be walked; Today waits, unpressable, while today is shown; a day picked in the calendar goes
  there and closes it.

**A day's date** (`dayHeading`, `src/view/days.ts`) is drawn both ways it can stand, and the stylesheet shows one
(`data-dates`, § The look): in the margin, the day's number over its weekday, which reads Today on today; over the day,
one line (`Mon 14 Dec`), which Today follows. Both drawings are hidden from a reader of the page, who hears the
heading's name instead: the whole date, and "Today, {date}" on today (`journal.view.day.todayTitle`). Proven by
`tests/view/days.test.ts` "is drawn both ways, in the margin and as one line, and named in full for a reader of the page",
"today’s weekday reads Today in the margin, Today follows its line, and its name says so", and the mount test "a month
line stands over the first day and over each day in another month than the day above it; a day alone stands under its
own".

**The Journal's own options** (`src/view/options.ts`, GM 2026-12-15) are three, each one of a list, the first the default
(`DEFAULT_OPTIONS`):

| Option | Values | Is |
|---|---|---|
| `face` | `FACES`: `figtree`, `bricolage`, `literata`, `app` | The font: Figtree with titles in Bricolage Grotesque; Bricolage Grotesque throughout; Literata; the app's own font (§ The look, Type) |
| `date` | `DATE_PLACES`: `margin`, `over` | Where a day's date stands: in the margin beside its entries, or as a line over them |
| `days` | `DENSITIES`: `open`, `compact` | Each entry in full, or its heading and two lines until it is opened (below) |

They are kept per bot on this device through `store`, under `options` (`readOptions`, `keepOptions`); a value that is
missing, lost or not one on offer answers its default, each by itself. The root wears them as `data-face`, `data-dates`
and `data-days` (`wearOptions`), which is all the stylesheet reads, so a choice shows at once and nothing is drawn again.
The toolbar's control (`[data-options]`) is a cog (`cog`, `src/view/icons.ts`) with no word on it, named "Journal
settings" for a reader of the page and as its hint (`journal.view.options.button`); it opens them in the panel Save as
PDF's choices use (`createOptions`, `DayPicker.panel`):
Font, Date and Days, each a radio group whose arrows move the choice. The panel stays open after a choice, to try
another; a second press on the control closes it. In a host with a header, the same panel fills the part of the app's
cog the app keeps for the Journal (The app's header, below). Proven by `tests/view/options.test.ts`: "the toolbar’s control for
them is a cog, with no word on it, named for a reader of the page", "the first time: Figtree with
titles in Bricolage, the date in the margin, days open", "come back as they were kept", "a value that is missing or not
one on offer answers its default, each by itself; a store that throws is ignored", "the root wears them from the first
draw; a choice in the panel shows at once, is kept, and is worn by the next mount", "each option is a radio group: an
arrow moves the choice, round from the last to the first".

**Compact days** (`openEntry`, `closeEntry`, `src/view/days.ts`). With `days` `compact`, an entry that is not open shows its heading and
the first two lines of its first block (the stylesheet's, § The look). **Every entry ends its line with one control that
opens and closes it** (`.entry-open`, a button whose `aria-expanded` says which, named "All of {entry}",
`journal.view.entry.whole`), in the Tab order and there with no hover. It is seen only on an entry that has more than it
shows (`has-more`, `markOpen`): a block past its first, a second part of that block, or a first part longer than two
lines, which is measured, and measured again when the page's width or type changes (`markEntries`, a `ResizeObserver` on
the sheet in `src/view/journal.ts`); every entry keeps its room, so nothing on its line moves when the measure says so.
**Esc**, with focus in an open entry and nothing being written, closes it and puts focus on its control. **A press on a closed entry, or Enter, only opens
it and writes nothing; once open, a press writes there** as it does everywhere else, so reading never starts an editor
by accident. A box in the two lines shown still ticks and leaves the entry closed, and a link still opens. An open entry's
heading and blocks wear `open`; a block that joins an open entry is open. An entry the person's own change puts on the
page is open, so what they have just written is not put away; one the bot adds is not (`patchDay`, its `fresh`). A
`reveal` of a block opens its entry. A page that breaks the rules is shown whole. Proven by
`tests/view/compact.test.ts`: "a press on a closed entry opens it and writes nothing; a press on it once open writes
there", "Enter does the same from the keys: the first opens the entry, the second writes", "a box in a closed entry still
ticks, and leaves it closed", "a reveal of a block opens its entry, so there is something to show", "each entry ends its
line with one control that opens and closes it, saying so; an entry with nothing more to show has none to see", "Esc
closes the open entry focus is in, and focus goes to its control; while writing, Esc is the writing’s", "with days open,
a press writes at once"; and `tests/view/days.test.ts` "a first drawing opens
nothing; an entry the person’s own change adds is open with its blocks; the bot’s is not", "openEntry opens a closed entry
from any of its blocks, once; a block that joins an open entry is open", "a page the person’s own change brings is drawn
with its entries open; one the bot brings is not".

**Asking for a day** (`src/view/day-picker.ts`, GM 2026-11-09) uses the date-pick package, `src/ui/date-pick/` (its own
README; no dependencies, nothing imported from the Journal, its words all the Journal's): a month calendar under Add a page
(up to today) and in Day's panel (above), dotting the days that have a page (read a month at a time through `GET days`), and a strip
of days for a gap. One panel at a time, inside the view's root; it closes on a pick, Escape, a press outside (that press is not also a click on what lies under it), focus leaving
it, the paper scrolling, or its own button pressed again. A panel opened from the app's header is instead put in the
element the header hands over (a `Slot`, `fill`), which the app places and closes (a press outside it is the app's, and does nothing else: BotVolt's `docs/plugins.md`
§ Panes, `swallowNextClick`; the dev page's stand-in does not take it: § Not covered); a step in it (a day either side, a
range's second day) fills the same pop-up, and a pick closes it only when nothing took its place (below). The package's sheet is nested under `.journal` by the build
(`bin/scope-css.ts`), and its `--dp-*` tokens are set from the Journal's. Proven by `tests/ui/date-pick.test.ts` and the
mount tests "Add a page asks which day…" and "a gap of one day adds a page there at once; a longer gap offers its days,
newest first".

**The toolbar** (`src/view/toolbar.ts`, D13, D17) is one row of one height at every width down to 340px, in Journal and in
Day, as the mock-up's header is: the view toggle, one control filled as Done is (`--journal-fill`, white on it), its
arrows and its word the view shown, which a press swaps (`.views`); in Day, the day beside it, its weekday ("Today" on
today) and its day and month, one size and style, which opens Day's panel (`.day-pick`, above); Add a page, a flat plus
(`src/view/icons.ts`) and "Page"; Save as PDF, its icon and "PDF"; and the Journal's own options, a cog (above). **The
controls are one list made from the place** (`controlsOf`, `ToolbarControl`), so the same list can go to the app's
header where the host gives one (below), and then this toolbar is not drawn; each is drawn once and `show` brings it in
line, so a control never leaves the bar while focus may be on it. Every control is `--journal-tool-h` high (32px, at every width) and nothing in one may grow it, so
no control changes height or pushes a neighbour taller when the day comes or goes. On a narrow pane
(`src/view/css/phone.css`) Page, PDF and the cog are their icons alone (named "Add a page", "Save as PDF…" and "Journal
settings" either way), each as wide as it is high, and the day stacks its weekday over its date, centred, inside its
own height. Proven by `tests/view/toolbar.test.ts` ("in Journal: the toggle, its word the view shown, then Page, PDF when
the host can save one, and the cog", "in Day: the day beside the toggle, its weekday and its date as two parts, so either
can stack over the other", and, as rules of the stylesheet, "every control of the toolbar is the bar’s one height, and
the row never wraps, wide or narrow", "short of room the day stacks its weekday over its date, one size, centred") and the
mount tests "the view toggle is one control whose word is the view shown, and a press swaps Journal and Day", "Day shows
one day; its panel steps a day at a time, staying open, and comes back to today". The heights on a screen are § Not
covered.

**The app's header** (`src/view/header.ts`; D11 to D13, GM 2026-12-14; nclite `docs/plugins.md` § Panes). Where the host
gives `header`, the view hands it the toolbar's list (`headerSpecOf`, from `controlsOf`) and draws no toolbar row: the
app draws the controls in the pane's header, in its own control style, and fits them (words go, a detail stacks, the row
never wraps or grows). The list is set as the view mounts and again whenever the place changes (`createHeader`'s `show`)
or a PDF starts or ends; never from `unmount` or after it. The list's order is not the toolbar's: the app's row ends at
the right, so in Day the day is listed first, to the toggle's left, and the toggle, Page and PDF stay where they are
between Journal and Day (D26; `controlsOf` keeps the toolbar's order). The toggle also asks for the width of its widest
word (`possibleLabels`: Journal and Day), so it keeps one width when its word changes (D26). The toggle, Page and PDF
carry `ariaLabel`, the spoken name the toolbar gives them ("Day, switch to Journal", "Add a page", "Save as PDF…"), while
their labels still show (D28). Its items, in the order listed:

| Item | Kind | Is |
|---|---|---|
| `day` | `panel`, group `view` | In Day only, first, joined to the toggle on its left (D26): the weekday ("Today" on today) as its label, the day and month as its `detail`, which the app stacks under it when room is short; it opens Day's panel |
| `view` | `button`, `primary`, group `view` | The view toggle: its label the view shown, its icon the swap's arrows; a press shows the other |
| `page` | `panel` | "Page", the plus: the calendar up to today; the day picked gets a new entry |
| `pdf` | `panel` | "PDF", its icon, only when the host can save one, `disabled` while one is being saved: Save as PDF's panel |

Its icons are the Journal's own (`iconPath`, `src/view/icons.ts`), given as path data, which the app strokes itself. The
list asks for the cog's part for the Journal (`options: true`): `open` with `HEADER_OPTIONS_ID` fills it with the
Journal's own options (above), drawn by the Journal since the app offers plugins no choice menu of its own. **Add to chat
is off** (`addToChat: false`, D10): an entry and a day offer it on the page. Each panel is filled in the element `open`
hands over, inside its own `.journal` box (`journal-panel`, so the sheet reaches it in the app's pop-up and its tokens are
the pane's), and forgotten on `close`; what each control does is the toolbar's (`ToolbarActions`). A close the view asks
for (a pick, Save) waits a microtask and shuts the pop-up only if nothing filled it meanwhile, so a step stays in one
pop-up. Proven by `tests/view/header.test.ts`: "in Journal: the toggle, filled, its word the view shown; Page; PDF when
the host can save one; the options in the cog; no Add to chat", "in Day: the day first, joined to the toggle on its left, its weekday the
label and its day and month the part the app may stack (D26)", "while a PDF is being saved, its control waits", "every list is
inside the header’s bounds, so the app drops nothing of it", "draws no toolbar row of its own: the app’s header has the
list, set from the start", "the toggle shows the other view, and the list is set again with the day joined to it, and
without it on the way back", "the day’s panel is filled in the app’s pop-up: a step goes there and keeps it open; a day
picked goes there and closes it", "Page asks which day in its pop-up, closes it, and opens a new entry on that day",
"PDF’s choices fill its pop-up; a range asks its two days in that same pop-up, and saving closes it", "the Journal’s own
options fill the app’s cog’s part for it: a choice shows at once and is kept; the pop-up stays", "once unmounted, the
header is never set again and what it sends does nothing", and, with no header, "draws its own toolbar, as before: the
toggle, Page and the cog", "the toggle, Page and PDF are heard by what they do, as the Journal’s own toolbar names them,
in Journal and in Day (D28)" and "the toggle asks for the width of its widest word, Journal and Day, in both views (D26)".
How the app draws and fits the list is the app's; the dev page has a stand-in header
(`dev/header.ts`), and nclite checks its own.

**The writing bar is one row at every width** (`src/view/draw.ts`, GM 2026-11-09): B, I, Link, To-do (icons), Add title, No
time or Add time, then Add to chat (a send icon and "Chat"; on a narrow pane the icon alone), in a strip
that scrolls sideways when it does not fit, its right edge faded while more lies past it; Done stays at the end, outside the
strip. Every icon's button is named for readers (`aria-label`) and hinted (`title`). The icons are the Journal's own, flat
strokes in the text's colour. **Delete is a bin on the field being written in**, at its bottom right (`src/view/bar.ts` `placeBin`; GM 2026-12-16: less
likely to get in the way, and nothing at the line's end has to move for it), seen at 30px and pressed in 44; it goes
when the writing closes. The field is the block, or, in an entry's heading, the title or the time, whichever has focus
(the bin moves when focus does). Its top sits 8px above the field's bottom edge and it stands 45% past its right edge, so
it hangs below the ring, at every pane width; it is see-through (opacity 0.8) until pointed at, focused or pressed, and
full where nothing can hover (`.block-bin`, `src/view/css/bar.css`). The time, + time, the open control and Add to chat stay where they stand
while a block is written in. Proven, as rules of the stylesheet, by `tests/view/steady.test.ts` and, for where it is
placed, `tests/view/bin.test.ts` and `tests/view/mount.test.ts` "Delete’s bin is placed by the bottom edge of the block written in…". Where it still
lies over writing is § Not covered.

**An entry with or without a time.** A new entry's time, when it has one, is filled in with now; the writing bar's No time
takes it off (the title then opens, and holds the entry) and Add time puts it back; an entry's heading, opened for writing,
and any of its writing offer the same (`timed`, `setTimed`, `bodySpec`, `src/view/specs.ts`). A time stands at the end of
its entry's line (§ The look); an entry with no time keeps the time's place empty and hidden, and its title where every
title sits. Nothing written, not even a title, saves nothing, with a time or without
(`entryDraft`, `src/view/drafts.ts`). Proven by the mount test "a new entry can be written with no time: No time takes it
off and opens the title, Add time puts it back" and "an entry with no time keeps the time’s place empty and hidden, and
its title where every title sits".

**The line under a day** (`addZone`, `src/view/days.ts`; GM, 2026-12-15): what can be added to a day stands on the line
under it and takes no room (`.add-zone`, `src/view/css/writing.css`). At rest it shows one faint plus at the writing's left
edge, which is the first control's own. Pointing at the line, or focusing into it, shows **+ Entry**
(`journal.view.add.entry`, no time; its title holds it), **an entry timed now**, whose label is the time itself and which
gives the time it says (`tellTime`: told again each time the line is pointed at or focused; named "Add an entry at {time}",
`journal.view.day.addTimed`), and, where days were skipped under the day, **+ Page** at the line's end (above). Each is
full only when pointed at itself. The line is hidden while a new entry is being written in the day (`drafting`, read from
the page, so a save that patches the day brings it back). A day with no page has the line too, under Start this page; a
page that breaks the rules keeps it for Add a page alone. A day's page is made by Add a page and Start this page (and a
press anywhere on a day with no page in Day), each opening an entry with no time (`entryDraft` with `time` `null`).
Proven by `tests/view/adding.test.ts` "holds Entry and an entry timed now, named for the time it gives; Add a page ends it
where the next day down is not the day before", "a page that breaks the rules keeps the line for Add a page alone: nothing
is added to it", "the timed way in gives the time its label says, told again each time the line is pointed at or focused";
`tests/view/days.test.ts` "Add an entry comes back once a new entry is saved: the day is no longer drafting"; and, as
rules of the stylesheet, `tests/view/adding.test.ts` "the line under a day takes no room and sits on the line; at rest only
its first control shows, the rest once it is pointed at or focused into" and `tests/view/touch.test.ts` "Add an entry
starts its words where an entry’s writing starts: at the left edge, and past the date’s margin where there is one".

**An entry between two others** (`entryDraft`'s `before`, `src/view/drafts.ts`; GM, 2026-12-15): every entry but a day's
first has a plus in the gutter, midway between it and the entry above, shown faintly while the day is pointed at and named
"Add an entry before {entry}" (`journal.view.add.before`). A press opens a new entry with no time there, drawn where it
will land. An entry with no time may stand anywhere (`placesFor`, § The data), so every such place is offered. **It is
saved as one edit, so one Undo takes it back.** The engine's `entry` adds an entry with no time only at the end of the day,
so the view sends a `range` that puts the entry's Markdown in front of the next entry's heading and names that heading as
it stands on the page (its `before`); the engine checks the day's rules on it as on any edit. When that heading is no
longer at those bytes (the page changed above it), the engine refuses the `range` (`409`), the view says "The page changed
round this while you were writing." (`journal.view.clash.around`; `between`, `src/view/drafts.ts`), the page is patched
with the refusal's day, and saving again lands in the place as it now is. Given a time before it is saved (the bar's Add
time), it is sent as an `entry`, and its place is its time's. Proven by `tests/view/adding.test.ts`: "the plus on an entry
adds one with no time in front of it, drawn where it will land: one edit, and one Undo takes it back", "with a title and no
writing it is saved all the same, in its place", "given a time, it is saved as any timed entry is: its place is its
time’s", "when the page has moved under it, the refusal says so in the page’s own words, and saving again lands in the
place as it now is".

**A time for an entry that has none** (`giveTime`, `src/view/journal.ts`; GM, 2026-12-15): pointing at an entry with no
time shows **+ Time** where a time would stand (`journal.view.add.time`, named "Give {entry} a time"). A press opens the
entry's heading for writing with the time now in the time's place and the caret in it, so it can be put right before it
is saved. It is saved as any change to a heading is (a `replace`); the entry then stands in time order (§ Routes) and has
no handle, a timed entry's place being its time. Proven by `tests/view/adding.test.ts` "+ time opens the entry’s heading
with the time now in its place, ready to be typed over; saved, the entry has its time and no handle".

**Nothing empty is left behind** (GM, 2026-12-15; `entryDraft`'s `read` and `restore`): a new entry or page is on the page
only, until it has words. Closed with none, by Esc, by Done or by focus leaving it, it saves nothing and is taken off
again, and a day put on the journal only to write in goes with it. Closed from inside (Esc, or Done), focus goes to the
writing just above, or to the day's way to start, or, when the day goes with the draft, to the nearest day left, so a
keyboard keeps its place; focus that had already gone elsewhere
stays where it went. Proven by `tests/view/adding.test.ts`, one test
for each way in: "Entry, on the line under a day: left with no words, it goes away by Esc, by Done and when focus leaves
it, and nothing is saved", and the same sentence for "the entry timed now, on the line under a day", "the plus between two
entries", "Add a page, at the end of the line" and "Start today’s page, on a day with no page"; and "left by the keys,
focus goes back to the writing just above, or to the day’s way to start: a keyboard keeps its place; focus that went
elsewhere stays there".

**Add to chat, on an entry and by a date** (`stage`, `src/view/journal.ts`; GM, 2026-12-15): a small mark, the writing
bar's own Add to chat icon (`send`), at the end of an entry's line before its time, and by a day's date beside Remove this
day (`.day-marks`), each shown while its place is pointed at or it is focused. An entry's is named "Add the entry {entry}
to chat", a day's "Add {date} to chat". Writing open on the page is saved first, so what is staged is what the file holds.
**An entry is staged as one `entry` chip** (`entryChips`, `src/view/chips.ts`), which names it by its id (the
heading's `data-entry`, from the `id` its block was sent with: `setRange`, `src/view/days.ts`), so `resolve` sends the
entry as it is when the message goes, heading and writing, whatever was changed in it since (§ Resolve). Its label is the
day and the entry's heading, its detail the entry's first words. An entry longer than `resolve` takes
(`CHIP_TEXT_CHARS`, counted as the file holds it, so never under) is said ("That is more than one message can carry.",
`journal.view.chip.tooMuch`) and nothing is staged. A page sent no id for the entry (an engine that sends none) stages
what such a page can: the `block` chips of the entry's writing, in order, or its heading alone when it has none; more of
them than one message resolves (`CHIP_LIMITS.perMessage`, 32) is said the same way. **A day is staged as one `days` chip** for that day alone (`daysChip`); a day `resolve` would refuse as too
long is said the same way. The marks are drawn on every page and shown only where the host's chat can take a chip: the
root wears `data-chat` when `host.chat.add` is there (`canStage`), and the stylesheet draws none on a root without it.
Proven by `tests/view/adding.test.ts`: "an entry’s mark stages the entry as one chip, named by its id, and resolve
answers it with the whole entry; an entry with no writing is its heading", "writing open on the page is saved before its
entry is staged, and the chip names the entry by the id the file then holds", "an entry of many blocks is still one chip;
one longer than resolve takes is said, and none of it is staged", "a page sent no entry id stages the entry as the block
chips of its writing, in order, or its heading alone; more than one message resolves is said", "the mark by a day’s date stages that day as one
days chip, named for the day; a day too long to send is said", "the marks are offered only where the host’s chat can take
a chip: the root says so, and says nothing once unmounted", and, as a rule of the stylesheet, "Add to chat is not drawn on
a root that does not say the host’s chat can take a chip".

**Reaching the controls.** Each control above is a button with a spoken name from the words file, in the Tab order, and
wears the page's focus ring under a keyboard's focus; one unseen at rest shows in full once focused, so none is focused
unseen. An entry's marks show while the pointer is on any block of the entry: its heading wears `pointed`
(`src/view/journal.ts`). Proven by `tests/view/adding.test.ts` "every control of the line, on an entry and by a date is a
button with a spoken name, every placeholder filled", "pointing at any block of an entry marks its heading, so its marks
show while the pointer is anywhere on the entry", and, as a rule of the stylesheet, "an entry’s marks are unseen until its
heading is pointed (or the day, for the plus between entries), full when pointed at or focused themselves, with the page’s
focus ring; none stands over a day’s first entry".

**Remove this day** (`removeDay`, `src/view/journal.ts`): by a day's date, beside Add this day to chat (`.day-marks`: at the
end of the date's line; under its weekday, each its icon alone, where the date is in the margin), shown only while the date
is pointed at, taking no room. It asks through `host.confirm` ("Remove {date}?", how many entries go, "Remove the day"); on yes it
saves any writing open, then sends **one `clear`** naming the day's `version` the view last read, so one Undo puts the whole
day back. The day stays on the sheet as a day with no page (`placed`) until the journal is drawn again, so Undo's patch finds
it and the journal does not close up round it; a refused `clear` leaves the day as it was and says why. Proven by
`tests/view/remove.test.ts` "Remove this day clears it by the version seen, keeps it on the sheet with no page, and Undo
brings it back", "a clear the engine refuses leaves the day as it was, with the reason said", and `tests/view/days.test.ts`
"a day with writing offers to remove it; one emptied becomes a day with no page".

**Removing an entry** names it as it is seen, by its heading's key and the keys of its blocks, and sends a `remove`
(`removeSeen`, `headingSpec`, `src/view/specs.ts`; § Routes): Delete on an entry's
heading takes the whole entry, and so does emptying the only writing of an entry that has a time and no title, a time alone
being no entry, where the cursor lands on where its heading was (`emptiedEntry`, `bodySpec`). Proven by
`tests/view/remove.test.ts` "Delete on an entry’s heading removes the entry by its id, writing and all", "emptying the only
writing of an entry with a time and no title removes the entry, by its id", "a hand-spaced file loses the entry as well: the
engine finds the bytes, not the view".

**Drag to reorder** (`createDrag`, `src/view/drag.ts`): only an entry with no time has a handle (a button beside its title,
`journal.view.move.handle`), since a timed entry's place is its time. The handle sits wholly inside the room between the
date and the writing (`.drag-handle`, `src/view/css/drag.css`), and the copy that rides under the pointer is set in the
face chosen; in a narrow pane, which has no such room, the handle ends its title's line (`src/view/css/phone.css`). The places offered are `placesFor`'s (§ The data), so
the view and the engine agree on them. A press that moves 4px (`LIFT_PX`) lifts the entry; letting go sends one
`move` naming the entry and the entry it now goes in front of (`before` is `null` past the last), built by `moveEditOf`
(`src/view/move.ts`), one Undo; letting go where it began sends nothing. Escape, a cancelled or lost pointer, the window
losing focus, the handle losing focus, or unmount puts it back and saves nothing. From the keyboard Space or Enter lifts,
Up and Down choose the place and Enter drops, said through a polite live region (`journal.view.move.*`). Proven by
`tests/view/drag.test.ts` (each of the above, one test apiece: "Space lifts and says so, Down moves and says where, Enter
drops: one move edit that names the entry and what it goes before", "a press holds the pointer, and a move under 4px is
still a click; past it, the entry lifts", "letting go lower down drops it there: one move edit, before the entry that is
nearest", "unmount mid-lift leaves no copy, no line and no listener, and saves nothing", and the rest) and
`tests/view/move.test.ts` "names the entry and the one it goes in front of, by id", "a drop past the last entry is the end of
the day", "nothing to send where the entry already is, or for a place that is not one"; `tests/view/days.test.ts` "only an
entry with no time has one: a timed entry keeps its place by its time"; and, as a rule of the stylesheet,
`tests/view/adding.test.ts` "the handle to move an entry sits wholly inside the room between the date and the writing, as
the plus between entries does; the lifted copy is set in the face chosen".

**Save as PDF…** (`createSavePdf`, `src/view/pdf.ts`) is drawn in the toolbar beside Add a page only when the host gives
`savePdf` (`pdfSaverOf`): no disabled control and no hint otherwise. It opens a panel under the control: the colours first
(three small sample pages: black and white, the theme light, the theme dark; kept per device in `store` under `printLook`),
then what to save (the day on screen, a range of days, or everything), and a choice with nothing in it says "Nothing to
save" and cannot be pressed. The element handed over is `journal journal-print` built for paper (`printContent`), the days
that have a page, oldest first, read through the Journal's own routes within `MAX_RANGE_DAYS` and `MAX_PAGES`
(`daysToSave`); its rules for paper are `&.journal-print` in `src/view/css/print.css`. It is set in the face the page
wears and nothing else of the page's look: the mount gives it the root's `data-face`, and the host's own font, which a
black and white print is not otherwise given (`inFace`, `src/view/journal.ts`). The ask is the contract's `PdfAsk`,
always with `title` (the PDF's default name, `pdfTitle`), `content` and `look` (the colours chosen), so the host sets the
page: plain with a 10 mm white margin; light or dark with a 12 mm band of the element's own ground at every page's top and
foot, page 1 included, the ground read from the element's background. So in light or dark the element has side padding only
(16 mm), and a fixed backdrop, repeated on every page, gives each page its ground to the foot. `orientation` and `size` are
left to the host's defaults. A rejection is said in the Journal's words (`journal.view.pdf.failed`); a cancel is not. The
contract's addition is optional, so the Journal stays on seam 2. What was built, and the pattern other plugins can reuse,
is `docs/specification/plugin-patterns.md` § Printing. Proven by `tests/view/pdf.test.ts`: "no Save as PDF control at all
when the host cannot save one", "This day saves the day on screen, under its date, with links as words and no control in
it", "a range saves the days in it that have a page, oldest first", "Everything saves every page, oldest first, read a
batch at a time", "the colours: black and white by default; the theme, light or dark, carries its mode; the choice is
kept", "the element for paper wears the face the page wears, whatever the colours", "a choice with nothing to save says so and cannot be pressed: the day on screen, or all of them with no pages", "the
control waits while saving; a PDF that cannot be saved is said, a cancelled one is not"; and `tests/view/build.test.ts`
"built stylesheet check (a build rule, read from the output): nclite's at-rules only (@media, @supports, @container, its own
keyframes), url() only to data:" (no `@page`).

**Hover controls show at two strengths**: `--journal-faint` (0.3) where a control is offered and `--journal-hint` (0.55) once the
pointer is in its place, and full only when pointed at itself (the drag handle, the marks by a date, the line under a day
and its controls, an entry's marks, Start this page). **With no hover** (`@media (hover: none)`) the handle shows faint
and Start this page at the hint strength; everything else of a day shows only on the day whose date line, or the line
under it, was pressed (`revealed`, `src/view/journal.ts`; one day at a time, a second press puts them away, and starting
an entry from the line does too), in full, since nothing can be pointed at, or once a keyboard has focused one, so none is
focused unseen. Until then a press on the line under a day is not a press on a control it does not show, and Remove this
day is without its words. `tests/view/remove.test.ts` "a press on a date line shows that day’s Remove this day
where nothing hovers; again puts it away; one day at a time"; `tests/view/adding.test.ts` "a press on the line under a day
shows that day’s controls where nothing hovers, as a press on its date does; again puts them away; one day at a time",
and, as a rule of the stylesheet, "where nothing hovers, a day’s controls show on the day revealed, or under a keyboard’s
focus, and take no press until then". The strengths themselves are CSS only and held by no test (§ Not covered).

**Writing in place, three details.** Typing `> ` straight under a quote carries that quote on, as one bar, and starts one
otherwise (`convert`, `src/view/editor-keys.ts`). Quotes are set upright, marked by their bar, so an italic on the page is
only the writer's own emphasis (`.block blockquote`, `src/view/css/sheet.css`). **Backspace at the start of a paragraph joins
it to the one above** by sending a `join` naming both blocks by key, with the writing as one paragraph (`merge`, `bodySpec`,
`src/view/specs.ts`); the engine finds the bytes, so a pair spaced by hand joins all the same. `tests/view/join.test.ts`
"sends a join naming both blocks by key, with the writing as one paragraph", "joins a pair spaced by hand: nothing is
refused for the blank lines between them".

**Add a page** (`+`) asks which day (the calendar, § Asking for a day) and opens a new entry on it, in its place:
on the running journal a day not shown is drawn where it falls; in Day, that day is shown. **The place is kept** per bot on
this device through `store` (`src/view/place.ts`): the view, and the day in it (the day at the top of the running
journal's scroll, or the day shown in Day). The same day, the pane opens where it was left; on another day only the view
is kept, on today. The first open is the running journal, at today.

It patches only the days that changed, and writes in place: a click or Enter on a block opens it for writing; leaving it
saves; a to-do ticks and saves at once; Undo is a toast inside `root`.

**What it uses of the host:**

| Member | The Journal's use |
|---|---|
| `api` | `days?from=…&to=…` (GET, followed by `next` until the range is read), `pages?before=…&limit=…` (GET, one batch at a time) and `edit` (POST, the eight edits of § Routes: the view sends `replace`, `insert`, `entry`, `range` (an undo, and an entry put between two others, above), `move`, `remove`, `clear` and `join` (Backspace's, below), `content-type: application/json`), paths with no leading `/`; a reply with status 400 or more is a problem (§ Routes) |
| `events` | `{ date }` of a day shown reads that day again; of an older day the running journal reaches but does not show, draws its new page in; `{}` reads every day shown again, after a draw under way (one before the first draw lands reads nothing: "an event of {} that comes before the first draw settles (the host says one as its stream opens) throws nothing and reads nothing twice"); any other ref is ignored |
| `chat` | `add(chip)` for a block's Add to chat in the writing bar (a `block` chip), for an entry's own mark (one `entry` chip; the `block` chips of its writing on a page sent no entry id) and for the mark by a day's date (a `days` chip); the marks are offered only when `add` is there (`canStage`); nothing is staged by `attach`; no `send` |
| `settings` | Nothing |
| `notify` | A refused save or tick (`error`), and a reveal it cannot show. A refused save that is a clash stays in the writing bar with its two choices instead |
| `confirm` | From `leave()`, when writing could not be saved, and from Remove this day, before a whole day goes (above) |
| `store` | The place, under `place`: `{ view, date, on }`; the Journal's own options, under `options`: `{ face, date, days }`; the colours a PDF was last saved in, under `printLook` (each § above). It may lose anything: a lost or unreadable value is the first-time one |
| `savePdf` | Optional: `savePdf({ title, content, look })`, once a choice is pressed in the Save as PDF panel (above); a rejection is said through `notify`, a cancel is not. Feature-detected through `pdfSaverOf`. The deprecated alias `print` is not used |
| `imageRoute` | Nothing |
| `pageChanged` | Called once the first draw settles, then each time `pageChip()` would answer otherwise; never from `unmount` or after (§ below, `pageChip()`) |
| `header` | Optional: `set` with the toolbar's list, Add to chat off and the cog's part asked for; `on` for a press, an `open` (a panel filled) and a `close` (forgotten), its listener removed by `unmount` (The app's header, above). Without it, the Journal's own toolbar |

**What it gives back** (`PluginView`):

| Member | Promise |
|---|---|
| `unmount()` | Removes every listener and timer it added, empties `root` and takes its class off. Never asks and never saves: the host calls `leave()` first |
| `unsaved()` | True while a block open for writing holds text other than what was saved |
| `leave()` | Nothing unsaved: true at once. Else saves it: saved, true. Refused, or not answered within half the contract's `VIEW_ANSWER_MS` (`LEAVE_SAVE_MS = VIEW_ANSWER_MS / 2`, from the contract copy, never a number of its own): asks through `confirm` ("Your writing wasn't saved", the reason, "Discard it"), true when discarded, false to keep writing, focus back in the block. So it always answers, or opens the pane's confirm, within the host's wait. A call while one is asking gets the same answer. If the host gave up and closed it anyway, nothing after `unmount` acts |
| `pageChip()` | A `days` chip for the recent days on the running journal, or the one day in Day: label "3 Nov – 9 Nov", detail "7 days"; for one day, "Sat 7 Nov" and "1 day" (`daysChip`, § Words). Never more than `resolve` takes: null when the days in it hold more than `CHIP_TEXT_CHARS` of text (an older page shown below does not count), so the header's Add to chat has nothing to add rather than a chip that would be refused (a host with `header` is asked to draw no Add to chat; one without it may). Null, never a throw, until the first draw has put days on the sheet ("pageChip asked before the first draw settles is null and throws nothing (the host asks as the pane opens)"). It is synchronous and cheap: the host asks it again after every `host.pageChanged()`, which the view calls once the first draw settles, read or refused, and then whenever `pageChip()` would answer otherwise (another view or day, a day picked or added to, days grown past `CHIP_TEXT_CHARS` or back under, the journal drawn round a new today), never for what the chip does not show (an older batch, a scroll), never once unmounted (nclite item 160). Proven by `tests/view/page-changed.test.ts` |
| `reveal(ref)` | (`readReveal`, `src/view/reveal.ts`) `{ date }`, `{ date, key }` or `{ date, entry }`: brings the day onto the sheet (in its place on the running journal, or alone in Day) and marks the block with `key`, or the heading of the entry with that id (opening its entry, under compact days), or the day when that is gone; `{ from, to }`: brings the pages of that range onto the running journal and marks the newest. A ref of another shape, or a date that is not one, is said through `notify`, and nothing moves |

A block's chip is `{ kind: 'block', ref: { date, key }, label: "Sat 7 Nov · 21:30 · Walk", detail: <the block's first 72
characters, flattened> }`, inside the contract's `CHIP_LIMITS`; an entry's Add to chat stages one `entry` chip,
`{ kind: 'entry', ref: { date, entry }, … }`, with the same label and the entry's first words as its detail, and a
day's a `days` chip for that day (Add to chat, on an entry and by a date, above). A block not yet saved
cannot go to the chat (the view says so).

**Keys.** A key the view acts on is `preventDefault`ed inside `root`; it uses no capture-phase listener on the window or the
document. Undo is `Cmd/Ctrl+Z` only while focus is in `root`, and not in writing (a to-do's box is not writing).
After a tick or an undo, focus stays in the page (`focusAt`, `tick`, `src/view/journal.ts`): on the block or box it was on, else
the last block of its day before it, else the day, else the sheet. After a tick the block is found again by its place
among its day's blocks, not by its offset, since the first save of a day that holds no stored ids writes them and moves
every offset after them. Proven by `tests/view/focus.test.ts`, "focus stays in the page".

**The focus ring shows only for Tab** (GM, 2026-11-09; the board's pointer focus). What a pointer press focused carries
`data-pointer-focus`, and every ring reads `--journal-ring`, which is transparent on it, so a modifier or another key
pressed afterwards lights nothing; focus Tab moved never carries it; writing is never marked, since there the ring says
where typing goes (`trackFocusSource`, `src/view/focus.ts`: presses on `root`, Tab on the document, bubbling). Proven by
`tests/view/focus.test.ts`.

Proven by `tests/view/` (pure parts, and the whole mount on its fake DOM, `tests/view/fake-dom.ts`): JR_03
`tests/view/mount.test.ts` (two journals in one page share nothing, and unmount leaves nothing behind); the views (GM,
2026-11-09): "opens on the running journal: today, then only the days that have a page, newest first", "a recent day with no page is
not drawn: today is one line that says so, and Add a page, at the end of the line under it, stands for the rest", "a recent day that gains a page is drawn
in, from its event or from a catch-up, and the gap round it splits", "the writing bar is one row: its tools in a strip that
scrolls, Done outside it, every icon named; Delete is a bin on the block", "before the recent days, only days with a page, Add a page under each day whose next is not the day before, and Earlier
pages while more are left", "an Add a page that did not change is kept through a relayout, so focus on it stays (review 2026-11-09)", "Day shows one day; its panel steps a day at a time, staying open, and comes back to today", "the place is kept per bot:
the next mount opens where the last one was, and on today once the date moves on", "Add a page asks which day and opens a new
entry on it, in its place; left unwritten, the day goes again", "a gap of one day adds a page there at once; a longer gap offers its days, newest first", "an event
of { date } reads a day shown again, draws a new older page in, and ignores the rest"; `tests/view/place.test.ts`;
`tests/view/dates.test.ts` "the recent days are the last seven, ending on today, across a month and a year"; JR_04 "a block's
Add to chat calls chat.add with a chip inside CHIP_LIMITS", "a days chip is null for a range longer than CHIP_DAYS, so the
header never offers one resolve would refuse", "pageChip counts only the days of its range: an older page shown below does
not make it too long", "a reveal of each ref shape the Journal has made is understood, and any other is said through notify", "a reveal of an entry chip’s ref marks that entry’s heading, and the day when the entry is gone"
(the shapes `readReveal` reads),
"leave saves, and asks nothing when the save lands", "a refused save asks through confirm: keep writing answers false and the words stay", "a save slower than LEAVE_SAVE_MS asks, inside the host’s wait; a second call gets the same answer", "an event of {}
reads every day shown again, in place". In a real browser, by nclite's smoke rows for the Journal (INT_01): opens on the
running journal, writes in place, two bots' Journals open at once without sharing, closing with unsaved writing saves it; and
by hand in `npm run dev` (README).

## The look

`view/journal.css`, built from `src/view/journal.css`, which is an index of `@import`s of the partials in `src/view/css/`
(the index lists them, by concern: the root's tokens, the sheet, writing in place, the bar, drag, the phone layout, print) that the build
bundles into the one stylesheet (`readStylesheet`, `tests/view/css.ts`, reads the index with its partials for the tests that hold the CSS). The view's own rules have: every selector under `.journal` (a class `.journal` or `.journal-…`), custom properties `--journal-*`, no
`@import`, no `url()` but `data:`, no `@font-face`, no `@page`: nclite refuses a stylesheet that breaks this (`docs/plugins.md` § A guest in
the app's page). The one thing the folder's sheet holds beside them is the `@font-face` rule of each face it ships, which the
folder build puts at its top, each with a `url()` to its file in `view/fonts/` (`shipFonts`, `bin/build-plugin.ts`; Type, below), as nclite takes a plugin's faces. The view reads the contract's `HOST_PROPERTIES` and nothing else of the page, and keeps the proof's warm
paper as its own colours when the host sets none.

- **Mode**: `.journal { color-scheme: var(--host-color-scheme, light dark) }`. Every colour of the Journal's own is a
  `light-dark()` pair, kept native in the built stylesheet, so it follows the bot's light or dark live.
- **Hierarchy** (GM, 2026-12-15: the writing leads and the date is a signpost): a day's date is its number, 26px by
  `--journal-scale`, semibold, in the date ink, with its weekday in small spaced capitals centred under it (`.day-num`,
  `.day-wd`), or one small line over the day (`.day-line`); the month is a line of small capitals where it changes
  (`.month-line`). An entry's title is upright, semibold, `--journal-title-scale` times the writing's size, in the ink
  (`.title`); its writing is in `--journal-body`. Title and writing share one left edge. A time is small (12px by
  `--journal-scale`), at weight 500, in the second colour (`--journal-second`), at the end of its title's line and on the
  title's baseline (`.entry-head.has-title`); an entry with no title has its time floated to the end of its writing's
  first line and centred on that line by the line's own height (`1lh`, `.entry-head:not(.has-title)`). There is more room
  between entries (`--journal-entry-gap`, 1.3em) than inside one (0.55em), and a title sits close over its writing
  (0.2em); days are `--journal-day-gap` (64px) apart, a line under each (`.day`). A list's bullets are small, in the
  second colour; a quote's bar is `--journal-quote`; a ticked box is drawn, its tick in `--journal-on-fill` on
  `--journal-tick`. Italics are for emphasis only.
- **Type**: the page is set in one of four faces (`FACES`, § The view), chosen by the root's `data-face`
  (`src/view/css/root.css`). Each sets what the writing is in (`--journal-face`), what an entry's title is in
  (`--journal-title-face`) and what the small labels are in (dates, times, the month: `--journal-label`), and has its own
  `--journal-adj`, so the four read at one size: `--journal-size` is `calc(15px * var(--journal-scale) * var(--journal-adj))`,
  and `--host-text-scale` scales it (default 1). The host's face ends every stack (`--journal-font:
  var(--host-font, system-ui, sans-serif)`); code is `--journal-mono: var(--host-font-mono, ui-monospace, monospace)`.

| `data-face` | Writing | Titles | Labels | `--journal-adj` | `--journal-leading` | `--journal-title-scale` |
|---|---|---|---|---|---|---|
| `figtree`, or none | Figtree | Bricolage Grotesque | Figtree | 0.97 | 1.5 | 1.12 |
| `bricolage` | Bricolage Grotesque | the same | the same | 0.98 | 1.5 | 1.12 |
| `literata` | Literata (`--journal-serif`, the system serifs after it) | the same | the host's face | 0.97 | 1.55 | 1.06 |
| `app` | the host's face | the same | the same | 0.95 | 1.5 | 1.06 |

  The three families are the Journal's own, all OFL, shipped as files and never fetched from elsewhere (GM, 2026-12-15):
  **Figtree** (the whole upright face, weight axis 300 to 900), **Bricolage Grotesque** (its 14pt optical size, Latin
  only, weight axis 200 to 800: the one file serves titles at 600 and writing at 400) and **Literata** (roman and italic,
  weight axis 200 to 900, Latin only). Figtree has no italic here and Bricolage Grotesque has none at all: emphasis in
  them is the browser's own slant. The files are `FONTS` (`src/manifest.ts`), in `src/view/fonts/` with each family's
  licence (`FONT_LICENCES`), listed in `view.fonts`. Their `@font-face` rules (`src/view/fonts.css`) go at the top of the
  built sheet, at top level and as written, and the files `FONTS` names go to `view/fonts/` with every family's licence
  text (`FONT_LICENCES`: the OFL asks that it goes wherever the faces go; `shipFonts`, `bin/build-plugin.ts`): one scoped name each (`journal-figtree`, `journal-bricolage`,
  `journal-literata`) and one listed woff2 per rule, as nclite's fonts handover asks (ADR-0382 on nclite's side). A
  browser fetches a face only once text is set in it. Proven by `tests/build.test.ts` "ships its own faces as
  nclite takes them: each listed face a real woff2 within FONT_BYTES, declared at the top of the sheet, scoped, one listed
  source each" and "ships the licence text of every family it ships, beside the faces: the OFL asks that it goes wherever
  they go"; `tests/manifest.test.ts` "lists every face the view ships; the faces and each family’s licence are the
  files in src/view/fonts, and nothing else is (a build rule: the files must exist)"; and, as rules of the stylesheet,
  `tests/view/type.test.ts` "every face on offer has its rule: the first is what a root wears with none, each other sets
  its face, its titles’ and its size", "every family the sheet names is one fonts.css declares, from a file the manifest
  lists, and no face is declared unused".
- **A to-do's box is centred on its first line by the line's own height** (GM, 2026-12-15: box and words must line up):
  the box takes its item's font, so it is `1em` square and `1lh` is the words' line, and it floats from the line's top by
  `calc((1lh - 1em) / 2)`, into the item's left room, at the writing's left edge (`input.todo`,
  `src/view/css/writing.css`). No nudge by eye, so it holds in every face at every size. `tests/view/type.test.ts` "a
  to-do’s box takes its item’s font and is centred on the first line by the line’s own height, with no nudge of its own"
  holds the rule; the measure on a screen is § Not covered.
- **The page, in the host's colours**: each token is a host property, or a small mix into one, so the page is the host's
  own surface with the bot's colours in the type:

| Token | Is | Without the host |
|---|---|---|
| `--journal-page` | `var(--host-surface)`, untinted, the ground of the whole pane under the toolbar: an accent mixed into a dark ground reads as mud, and the accent marks the type (GM, 2026-11-09) | `light-dark(#fbf6ec, #1c1916)` |
| `--journal-field` | `var(--host-surface)`: the ground of a block open for writing | `light-dark(#fffdf8, #25211e)` |
| `--journal-hover` | `var(--host-surface-sunken)` | `light-dark(#f4ecdf, #25211e)` |
| `--journal-fresh` | `color-mix(in oklab, var(--journal-page) 90%, var(--host-accent) 10%)`: a block just changed or revealed (22% failed the contrast rule with the host's values: muted text Lc 53.6 in light, links Lc 43.8 in dark) | `light-dark(#f3dfc1, #3b2d22)` |
| `--journal-rule`, `--journal-field-line` | `var(--host-line)`, `var(--host-line-strong)` | `light-dark(#e4d8c4, #332d29)`, `light-dark(#d8c8b0, #463f3a)` |
| `--journal-ink`, `--journal-ink-soft` | The writing's inks, **a step lighter** than the host's: `var(--host-ink)` and `var(--host-ink-muted)` each mixed with 12% white (`color-mix(in oklab, … 88%, #fff 12%)`); the muted ink is lifted only in the dark, since on light paper a step lighter falls under Lc 60 | the same mixes of `light-dark(#2a241e, #ece5da)`, `light-dark(#6f5f4a, #c6baac)` |
| `--journal-chrome-ink`, `--journal-chrome-soft` | The controls on the page (Add an entry, Add a page, Earlier pages, the writing bar), in the host's own inks, not lifted: `var(--host-ink)`, `var(--host-ink-muted)` | `light-dark(#2a241e, #ece5da)`, `light-dark(#6f5f4a, #c6baac)` |
| `--journal-app-*` (`bg`, `ink`, `line`, `field`, `raised`, `muted`, `line-strong`) | The toolbar, in the host's own grounds and inks: `var(--host-canvas)`, `--host-ink`, `--host-line`, `--host-surface`, `--host-surface-sunken`, `--host-ink-muted`, `--host-line-strong` | the proof's warm values, each a `light-dark()` pair |
| `--journal-body` | `color-mix(in oklab, var(--journal-ink) 82%, var(--journal-page) 18%)`: the writing, one step softer than the ink, so an entry's title (in the ink) stands over it | the same mix of the Journal's own |
| `--journal-date-ink`, `--journal-link` | `var(--host-accent-strong)` mixed with 12% white, as the inks are | `light-dark(#8a4320, #f2a77c)`, `light-dark(#9b4519, #ff9a66)` |
| `--journal-fill`, `--journal-fill-hover`, `--journal-on-fill` | `var(--host-accent-fill, var(--host-accent))`, `var(--host-accent-fill-hover, var(--host-accent-strong))`, `var(--host-on-accent)`: Done and the view shown | nclite's own warm rust, `light-dark(#c4501f, #d2602f)` and its hover `light-dark(#ac461b, #b95429)`, white on them |
| `--journal-focus` | `var(--host-focus, var(--host-accent))` | `light-dark(#c4501f, #ff8a4f)` |
| `--journal-second`, `--journal-quote`, `--journal-tick` | The second colour (GM, 2026-11-23; `docs/handover/second-colour.md`): `var(--host-secondary)`, `var(--host-secondary)`, `var(--host-secondary-fill)`, not lifted with white as the inks are (on light paper a step lighter falls under Lc 45) | what they wore before: `--journal-date-ink`, `--journal-field-line`, `--journal-fill` |
| `--journal-warn`, `--journal-shadow` | The Journal's own, whatever the host sets | the proof's |

Each token is declared on `.journal` with its host form, whose `var()` falls back to the right-hand column. **Contrast**: ink
and soft ink on page, field, hover and fresh meet APCA Lc 60; the date ink Lc 45 on page and fresh; links Lc 45; the second
colour Lc 45 on page, field, hover and fresh (a time stands in its entry's line, which is hovered, written in and marked);
a tick Lc 60 on its fill; and a panel's muted ink Lc 60 on its ground (`--journal-app-muted` on `--journal-app-field`), for the host values of
nclite's table (the board spec's § Theme and host styling) in light and dark, and for the Journal's own: the mixes stay small
enough that the host's own pairs carry over, and the controls' inks (`--journal-chrome-ink`, `--journal-chrome-soft`) meet Lc 60 on page,
field and hover. Proven by JR_04 `tests/view/colours.test.ts` (its own APCA-W3 0.0.98G-4g, a test
helper): "a host without the second colour sees the marks it saw before: date ink, field line, accent fill", "every pair meets its tier with the host's values and without them, light and dark", "the stylesheet reads only host
properties of the contract's list", "every rule is under .journal".

- **The pane is the page** (GM, 2026-12-15: no sheet on a desk): the scroll area is the page's ground (`.paper`,
  `--journal-page`), and the writing one centred column, `--journal-measure` (720px) at its widest, `--journal-edge`
  (28px) from the pane's sides, and at least the pane's height (`.sheet`; in Day, a press anywhere on a day with no page
  starts writing). Past the last day the page leaves only `--journal-end` (48px), and the writing bar's height while it
  is up (`--journal-bar-h`, measured by the bar), so the page never scrolls on into an empty stretch (GM's 161: a fixed
  168px once did).
- **A day** is written first with its date as a line over it, which every width has room for. **The date stands in the
  margin** where the root's `data-dates` is not `over` and the pane is 560px wide or more (`&:not([data-dates='over'])`,
  `@container journal (min-width: 560px)`, `src/view/css/sheet.css`): the day is then two columns, `--journal-rail`
  (56px) for the date and the rest for everything else, `--journal-rail-gap` (22px) apart, and the date stays in sight
  while its day scrolls by. A day with no page stays one line either way, the way to start it standing where its
  writing will.
- **Compact days** (the root's `data-days`): `--journal-day-pad` and `--journal-entry-gap` close up (a day's room is
  `--journal-day-gap` over 3.2 either side of its line, entries 0.85em apart), and an entry that is not `open` shows its
  heading and its first block cut to two lines; the rest keeps its place in the list at no height, so an entry's box
  stays true for a drag. Writing under way is never put away. The open control is a chevron at the line's end, down
  while closed and up once open (`.entry-open`).
- **The month line stays at the top** of the running journal (`.sheet[data-view='journal'] > .month-line`, sticky, on
  `--journal-page`, its ground reaching 48px either side of the column), `--journal-month-h` high; the paper keeps that
  much at its top when it brings a day there (`scroll-padding-top`), and the date in the margin stays in sight 14px under
  it. The paper is its own stacking context, so the line passes over every mark on the page. In Day it scrolls with its day.
- **The toolbar does not move as the days change**: the day is one width for every date on a wide pane (`.day-pick`).
- **The narrow layout** (the container query `journal (max-width: 559px)`; GM, 2026-11-09: 899px switched too early):
  less room at the sides (`--journal-edge`, 18px) and under the last day (`--journal-end`, 24px), the date always the line
  over its day, the handle to move an entry at the end of its title's line, and a finger's reach: Add an entry / Start
  this page, a gap's Add a page and Earlier pages are at least `--journal-tap` (44px, the Journal's own: it cannot read
  nclite's `--tap-min`) high. The writing bar and the toolbar keep one size at every width; where the pointer is coarse
  (`@media (pointer: coarse)`) each of their buttons has an unseen touch area of `--journal-tap` around it, never a
  taller box (D23, `tests/view/steady.test.ts`). The wide layout is unchanged by it.
- **Add an entry's place**: its words start where an entry's writing starts, its own padding taken back: at the page's
  left edge, and past the date's margin where a day has one, from the same two measures the day's columns use
  (`.add-zone`). Proven, as rules of the stylesheet, by `tests/view/touch.test.ts`: "Add an entry and the
  controls that load more are at least --journal-tap high", "Add an entry starts its words where an entry’s writing
  starts: at the left edge, and past the date’s margin where there is one", "the date stands in the margin only from
  560px, where the narrow layout ends: under it the date is the line over its day".

## Words

`words/words.json`: one flat object, every key `journal.<area>.<name>`, every value one sentence or label, `{name}` marking
a value filled in. Nothing the person or the bot reads is written in the code. The areas:

| Keys | What | Read by |
|---|---|---|
| `journal.plugin.name`, `journal.plugin.chips.block`, `journal.plugin.chips.entry`, `journal.plugin.chips.days` | "Journal", and what each chip kind is | nclite (the manifest) |
| `journal.tool.<tool>`, `journal.tool.<tool>.<field>`, `journal.tool.field.<name>`, `journal.tool.instructions` | Each tool's description, each input field's (one key for a field several tools share), and the instructions | The bot |
| `journal.read.*`, `journal.saved`, `journal.saved.removed` | The lines of a read (a day and its version, its entries each with its id, no page yet, where to read on) and of a saved write (the entry's id and its blocks, or that the entry is gone) | The bot |
| `journal.refusal.<code>` | Each refusal (§ Tools), e.g. `journal.refusal.stale` "This day changed since you read it. Read it again with read_days, then make your change against what is there now." | The bot |
| `journal.change.entry`, `.replace`, `.delete`, `.insert`, `.remove` | "Added an entry to {subject}", "Changed writing on {subject}", "Removed writing from {subject}", "Added writing to {subject}", "Removed an entry from {subject}" | nclite's change line |
| `journal.chip.*` | A chip's `where` ("Journal, {title}, {entry}"; "Journal, {title}"; "Journal, {from} to {to}") and each refusal's reason (`gone`, `too-long`, and `entry-too-long` for an entry) | The bot; the person, under a refused chip |
| `journal.problem.*` | Each rule a day breaks (`checkDay`), each route problem | The person, the bot |
| `journal.view.*` | The toolbar and the app's header's list (the views, the day, Add a page, Save as PDF and its panel, the Journal's own options and their panel), the line under a day (Entry, an entry timed now, Add a page) and Earlier pages, an entry's and a day's marks (a plus before an entry, a time for it, Add to chat, the control that opens and closes it, Remove this day, the handle to move it), the writing bar, Undo and its toast, a block's and the range's chip labels, the leave question, a reveal it cannot show, a page that breaks the rules | The person |

`words/words.ts` is the one home of `WORDS` and `fill`; the engine's `word()` and the view's `say()` both read it. The engine
bundles `words.json` at build, the view bundle carries the whole file, and the folder ships the same file, so they cannot
differ. Proven by JR_05
`tests/words.test.ts`: "every key the code names is in words.json, and every key in it is named", "no string literal in
src/ is a sentence" (src/vendor/ excepted), "every placeholder a sentence holds is filled where it is used"; FIX_01b "a
refusal says what the code does, and the fix that works" (an entry's title is optional; a backwards range is fixed by its
dates, not by a shorter one).

## The types

`plugin.d.ts`, made at build from the code (`bin/types.ts` `pluginTypes`), never by hand: the declarations of the vendored
contract, `src/vendor/plugin-host/plugin-host.ts`, then those of `src/seam-types.ts`, which may import from the contract copy
and from nothing else; the one import is dropped from the output, since its declarations come first. One module, no import.
`src/seam-types.ts` declares:

```ts
export declare function mount(root: HTMLElement, host: PluginHost): PluginView;
export declare function createEngine(options: PluginEngineOptions): PluginEngine;
export interface BlockRef { date: string; key: string }
export interface DaysRef { from: string; to: string }
export interface EntryChipRef { date: string; entry: string }
export interface Day { /* § Routes */ }
export interface Block { /* § Routes */ }
export type Edit = /* § Routes */;
export interface ReadResult { /* § Tools, what a read gives */ }   // days: ReadDay[]
export interface WriteResult { date: string; version: string; entry: string; blocks: string[]; key?: string }
```

and the answers' own shapes, each as its section gives it: `RangeEdit`, `DaysAnswer`, `EditAnswer`, `RouteProblem`
(§ Routes) and `ReadDay` (§ Tools).

`src/engine/engine.ts` and `src/view/view.ts` are typed by these, so the build fails when the code and the types part.
nclite compiles its host against this file (`docs/plugins.md` § The seam number): that, with the seam its row pins, is
what holds the Journal to the contract. Proven by `tests/build.test.ts`: "plugin.d.ts is one module with no import, and
compiles alone with the DOM types", "a host that gives the contract's PluginHost compiles against it".

## Not covered

- The skill and the tool descriptions as prompts: no scenario has been run on a real turn (nclite TRACKER `N220`).
- A tool's `read_days` budget and refusal sentences are held by tests for their codes and fields, not for how a model acts on
  them.
- The caret, focus, layout and typing need a real browser, which this repo's fake DOM is not; nclite's smoke rows walk them.
- A day the person and the bot change in the same second: each change is anchored, so the second is refused, never merged;
  the person sees the refusal, and the bot reads again.
- How the view's controls look and show: the two hover strengths and how they show with no hover (`--journal-faint`,
  `--journal-hint`, `@media (hover: none)`), Start this page being unseen until pointed at, quotes set upright, and the drag's
  handle, line and glide on a real screen. `tests/view/drag.test.ts` holds what drag sends and says, not how it looks.
- `> ` carrying a quote on (`convert`, `src/view/editor-keys.ts`): `tests/view/dom-tree.test.ts` holds that `> ` is a marker,
  nothing holds what it does under a quote.
- How the page measures on a real screen: the four faces reading at one size, a to-do's box on its line, a time on its
  title's baseline or centred on a first line, the date in the margin staying in sight, Add a page at the end of the line
  under a day, and a closed entry's two lines under compact days. `tests/view/type.test.ts` and `tests/view/touch.test.ts` hold
  the rules as written; no test lays them out. Checked by hand on the dev page (`npm run dev`) beside the mock-up
  (`docs/design/mockup/journal-layout.html`). FIX_07 measured there, light and dark, in each face: the month line
  stays at the top and a reopened pane shows its day's month; the toolbar and its toggle are one height in Journal and in
  Day at 848, 560, 460, 360 and 340px, one row. Whether a first block runs past two lines is measured only in a browser
  (`hidesMore`): the fake DOM lays nothing out.
- The app's header on a screen: how nclite draws and fits the list, its pop-ups and its cog are nclite's, checked there
  when it vendors the Journal. FE_05 saw the list in the dev page's stand-in (`dev/header.ts`, which fits by the rule
  § Panes states, with no More list, and with BotVolt's floor: at one width a control never gets a roomier form than the
  tightest it has had there) at 850 and 400px, light and dark: every control worked from the header, the row did
  not wrap, and the header (44px) and the toggle (30px) kept their heights between Journal and Day.
- A press that closes a pop-up of the dev page's stand-in header also does what it does on the page: in Day, on a day
  with no page, a press on the page with the day's panel open closes the panel and starts that day's page. BotVolt's own
  header takes that press whole (its `docs/plugins.md` § Panes: `swallowNextClick`, `app/src/lib/swallow-click.ts`; held
  there by `scripts/smoke-plugins/journal-header.ts`, "a press on a blank day that closes the day panel starts no page"),
  as the Journal's own panels do (Asking for a day, above). Nothing in the Journal or its tests holds it.
- In the app's header the controls stand at the row's end and the day is listed to the toggle's left (D26), so the toggle,
  Page and PDF keep their place between Journal and Day: measured on the dev page's stand-in (FIX_10, FIX_11) at 850px,
  equal to 0.1px, and at 400px after the first switch to Day, equal. One move is left, BotVolt's own stated limit: at 400px
  the first Journal, before Day has been shown, can have Page and PDF as words and the toggle wider, and the first switch
  to Day moves them once. No test holds the layout (the fake DOM lays nothing out); the floor itself is held by "at one
  width a control never gets a roomier form than the tightest it has had there, and the memory clears when the width
  changes" (`tests/view/header.test.ts`).
- Where Delete's bin, at the field's bottom right, lies over the next block's first line (its 8px above the edge and its
  30px height reach 22px below it): measured by FIX_08 on the dev page, see its notes. No test holds it.
- The id marker outside the Journal: it is an HTML comment, hidden wherever Markdown is rendered with its raw HTML, and
  shown as text by a renderer that has raw HTML turned off, and in any editor of the source. Nothing in this repo holds
  how another app shows a day file.
- A saved PDF's pages: `tests/view/pdf.test.ts` holds what is handed to `host.savePdf`; how the host lays it on pages is the
  host's (`docs/specification/plugin-patterns.md`).
- Moving the notes out of the workspace, a lock, and a journal for more than one person (nclite PLAN, Out of Scope).
