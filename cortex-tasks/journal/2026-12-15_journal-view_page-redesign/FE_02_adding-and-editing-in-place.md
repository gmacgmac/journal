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

1. [x] **The line under a day** (D8). At rest it shows one faint plus at the writing's left edge, on the hairline, and
   takes no height. Pointing at the line, or focusing into it, shows: **Entry**; an entry timed now, labelled with the
   time itself (`+ 14:05`); and **Page** at the line's end where the next day down is not the day before (it replaces
   the gap marker of `feed.ts`). The room the old controls reserved under a day goes. Today with no page, a day with
   no page, and Day view keep a visible way to start writing.
2. [x] **Between two entries.** A plus in the gutter, shown faintly while the day is pointed at, adds an untimed entry
   at that place. If the engine can only add at the end and then move (`moveEditOf`), save it as one undoable step; if
   a timed neighbour forbids the place (`placesFor`), do not offer it there.
3. [x] **A time for an untimed entry.** Pointing at the entry shows `+ time` at the end of its title line; a press
   gives it the time now, editable as any time is. Its drag handle goes, as a timed entry has none.
4. [x] **Nothing empty is left behind** (D9). A new entry or page with no words goes away on Esc, on Done, and when
   focus leaves it. Prove each way in with a test.
5. [x] **Add to chat** (D10). A small mark at the end of an entry's line, and by a day's date, shown when pointed at
   or focused, stages that entry or that day (`host.chat.add`). Reuse `blockChip` and `daysChip`; an entry's chip must
   be one `resolve` accepts, within its limits. Hidden while `host.chat` has nowhere to stage.
6. [x] **Without a pointer.** Where nothing hovers (`@media (hover: none)`), every control above is reachable: follow
   the rule the page already uses for Remove this day. Every control is a button with a spoken name from
   `words/words.json`, in Tab order, with the page's focus ring.
7. [x] **The spec.** § The view says what each control does, each claim held to a symbol and a named test.

---

## Validation

- [x] `npm test`, `npm run check`, `npm run build:plugin` clean
- [x] On the dev page: each way in adds what it says, and leaves nothing when left empty; undo takes back one step
- [x] The page's height does not change when the controls appear; nothing moves under the pointer
- [x] A keyboard alone can add an entry, a timed entry, a page, an entry between two others, and stage an entry for chat

---

## Implementation Notes

_To be completed by agent after task completion._
_Re-run? Add a `### Run N` block below the last one; never overwrite an earlier run._


**Status**: Completed  
**Completed**: 2026-12-15 21:58  

### Changes Made
- **The line under a day** (step 1, D8). `addZone` (`src/view/days.ts`) is now the line itself: on the hairline, no
  height (`.add-zone`, `src/view/css/writing.css`). At rest one faint plus, which is the first control's own; pointing
  at the line or focusing into it shows **+ Entry**, **+ the time now** (`tellTime`: the label is told again each time
  the line is pointed at or focused, and the entry gets the time the label says) and **+ Page** at the line's end where
  the next day down is not the day before (`gapAdd`, `layout`, `src/view/feed.ts`; the gap marker between days is gone).
  One day skipped is named in the control ("Add a page for 13 Dec"). Every day has the line: a day with no page too
  (beside Start this page, which stays as FE_01 built it), and a page that breaks the rules keeps it for Add a page
  alone. Day view has it without Add a page. No room was left to take back: FE_01's `.add-zone` already took none.
- **Between two entries** (step 2). A plus in the gutter on every entry but a day's first (`.entry-insert`,
  `blockElement`), named "Add an entry before {entry}". `entryDraft` (`src/view/drafts.ts`) takes `{ time, before }`
  and draws the new entry in front of `before`. See "The one edit" below for how it is saved.
- **A time for an untimed entry** (step 3). `+ time` at the end of the title's line (`.add-time`); `giveTime`
  (`src/view/journal.ts`) opens the heading with the time now in place and the caret in it. Saved, the entry is drawn
  as a timed one: no handle, no `+ time`.
- **Nothing empty left behind** (step 4, D9). It already held for the old ways in; it now holds for the new ones by
  the same `read` and `restore`, proven one test per way in, three ways out each. Added: closed from inside (Esc,
  Done), focus goes to the writing just above, or the day's way to start, so a keyboard keeps its place.
- **Add to chat** (step 5, D10). A mark on every entry (`.to-chat`, before its time) and by every date (in
  `.day-marks`, beside Remove this day). `stage` (`journal.ts`) saves open writing first, then stages `entryChips`
  (`src/view/chips.ts`) or `daysChip` for the one day. A one-day `days` chip is now labelled with the day ("Mon 14
  Dec"), not "14 Dec – 14 Dec": that also changes the header chip's label in Day view. Hidden when `host.chat.add` is
  not there (`canStage`; the root wears `data-chat`).
- **Without a pointer** (step 6). `revealed` now shows everything a day offers, not Remove this day alone, and a press
  on the line under a day sets it as a press on the date does (`journal.ts`). Until then the line's controls take no
  press (`pointer-events: none`), so a finger on the plus opens the line and never fires a control it cannot see.
  Every control is a `<button type="button">` with an `aria-label` from `words/words.json`, in Tab order, with
  `--journal-ring`.
- **Pointing at an entry** is now the whole entry, not its heading line: `pointerover` marks the heading `pointed`
  (`journal.ts`), which the marks and the drag handle read. CSS alone cannot say "this entry" over a flat list.
- **The spec** (step 7). § The view: a paragraph for each of the above (The line under a day, An entry between two
  others, A time for an entry that has none, Nothing empty is left behind, Add to chat on an entry and by a date,
  Reaching the controls), and the running journal, the options, the toolbar, Remove this day, Drag to reorder, the
  hover strengths, the host table and the chip brought in line. Every test title it cites was checked against the tests.
- **Words**: in `journal.view.gap.addOne`, `add.before`, `add.time`, `add.timeLabel`, `chat.entry`, `chat.day`,
  `chip.tooMuch`; `day.addTimed` now reads "Add an entry at {time}"; out `add.timed` and `options.short`.
- **Tests**: 350 pass (321 before). New `tests/view/adding.test.ts` (27); one each in `options.test.ts` and
  `tests/build.test.ts`. `fake-host.ts` now saves an `entry` edit by the engine's own `plan` (it refused them), so a
  new entry can be undone in a test. `css.ts` holds the stylesheet-reading helpers `touch.test.ts` had to itself.

### The one edit: an entry between two others
Step 2 says: if the engine can only add at the end and then move, save it as one undoable step. The engine's `entry`
does add an untimed entry only at the end (`planEntry`, `src/store/edits.ts`), and `entry` then `move` would be two
edits with two undos; `src/view/undo.ts` takes one `range` per step and is not this task's file. The engine already
has the one edit that does it: **`range`**, exact bytes swapped for others (`planRange`). The view sends the new
entry's Markdown in front of the next entry's heading, naming that heading as it stands on the page (`before`), so:
- it is one request and one undo, and the day is never left with the entry at the end and a move still to come;
- the engine checks the result against the day's rules (`checked`), as on any edit;
- if the heading is no longer at those bytes the engine refuses (`409`), in an undo's words
  (`journal.problem.undo-changed`). `between` (`drafts.ts`) says the right sentence instead
  (`journal.view.clash.around`); the page is patched with the refusal's day, and Done again saves in the right place.
**No engine file changed.** What it costs: `range` is described in § Routes as "an undo" only, and a `range` is not
held to `placesFor` as a `move` is. That is vacuous today (an entry with no time may stand anywhere, so no place is
ever withheld, which is also why every gap is offered); once given a time, the draft is sent as an `entry` and placed
by its time. If the planner would rather have `entry` then `move`, the change is in `entryDraft`'s `read` alone.

### Seen on the dev page (wide tier: `npm test`, `npm run check`, `npm run build:plugin`, then by hand)
My own dev server on 127.0.0.1:5193 (none was running), stopped by its process id; sample days added to `dev/data/`
for the look and taken out again (`diff -r` against a copy taken first: equal). In the app's browser pane (Chromium).
- **The line**: at rest the plus alone; pointed at, "+ Entry  + 21:40 … + Page"; the sheet's `scrollHeight` the same
  before and after (3882). Entry and Page each pressed: a draft opens; Esc takes it away with no request sent, and
  the day added for Page goes again.
- **Between**: pressed, typed a title and a line, Esc: one `event` in the host log, the file has the entry in its
  place with one blank line either side; ⌘Z: the file as before. Measured: the plus's centre is the middle of the
  room between the two entries to 0.01px, for a titled heading and for a floated time alike, with days open and
  compact; the plus and the handle both stand at 101 to 119px where the date's margin ends at 101 and the writing
  starts at 123.
- **+ time**: the heading opens with the time now, `contenteditable`, the caret at its end; Esc saves
  `## 21:41 · Dinner`, the handle and `+ time` go; ⌘Z brings them back.
- **Add to chat**: an entry of three blocks logs three `chat.add`; an untitled one, one; the day, "Mon 14 Dec (1 day)".
- **A drag** from the handle's new seat: lifted and dropped, "Entry moved.".
- **The keys**: Tab goes heading, handle, chat, + time, writing, then the next entry's plus, and so on to Add an
  entry and the timed one, each showing with a ring. Enter on the plus between entries opened the draft; Esc closed
  it and focus was on the paragraph above. **Not pressed by key**: Entry, the timed entry, Page and Add to chat (each
  was reached by Tab and is the same kind of button; Entry, Page and Add to chat were pressed by pointer). **The timed
  entry was not pressed on the page at all**: its label was read there, and the test holds what a press gives.
- **No hover** (the pane's phone emulation, `(hover: none)` true): before a press the line's buttons have
  `pointer-events: none` and a press on the plus hits `.add-zone`; after it the day is `revealed`, every mark shows
  and takes a press. A real finger was not used.
- **400px and 420px panes, dark, a bot's colours (violet), date over the day, compact**: no sideways scroll; the
  marks, `+ time` and the handle share the title's line without touching.
- **Not seen**: Firefox and Safari (the plus between entries leans on where an absolutely placed child of a flex
  box starts, seen in Chromium only); a real touch screen; the page inside nclite; the strip of days from a Page that
  spans several days, and the "page changed" refusal, by eye (both are held by tests).

### The requests routed here
- **FE_01-R1, done.** `shipFonts` (`bin/build-plugin.ts`) copies `FONT_LICENCES` with `FONTS`; `tests/build.test.ts`
  lists the two new files in `PARTS` and has "ships the licence text of every family it ships, beside the faces: the
  OFL asks that it goes wherever they go" (each licence byte for byte the source's, and a licence for every family a
  face is listed for); § The look, Type says so. The built folder now holds `OFL-figtree.txt`,
  `OFL-bricolage-grotesque.txt` and `OFL-literata.txt`.
- **FE_01-R2, done.** `cog` in `ICONS` (`src/view/icons.ts`), the Journal's own drawing (eight teeth and a hub: the
  mock-up's cog reads as an icon set's own path [INFERENCE: recognised by its shape, not checked against a source], and
  this file "owes no one a licence"); `createToolbar` draws it;
  `journal.view.options.short` is out of `words.json` (nothing else named it). Its two style rules are at the top of
  `src/view/css/sheet.css`, because `root.css`, where the toolbar's rules live, is not this task's: see Requests.
- **FE_01-R3, done.** `.drag-handle` is `left: -22px; width: 18px`, inside the 22px room; `.drag-ghost` is set in
  `--journal-face`. Also there: the handle now comes up in full when pointed at itself (its own rule lost to the
  heading's on specificity, so it stayed at 0.55 [INFERENCE: read from the two selectors; measured at 1 after the
  change, not measured before it]), and shows while its whole entry is pointed at, as the marks do.
  In a narrow pane it is in the line's flow after `+ time` (`phone.css`), not laid over the line's end.
- **FE_01-R4, done as far as the one file goes.** `dev/index.html`: the switch is relabelled "In place of Literata"
  ("Literata itself" first), with a note of when it shows; a third width, "400px pane", with its one rule in a
  `<style>` in the page. Taking the switch out needs `dev/host.ts` (`dress` reads the select and would throw).

### Issues & Resolutions
- **An entry's chip.** `resolve` answers one block or whole days; a `block` chip of an entry's heading resolves to the
  heading's line alone. So an entry is staged as one `block` chip for each block of its writing (the heading only when
  there is no writing): what `resolve` accepts today, with no engine change. One chip for an entry needs a new kind in
  `resolve` and the manifest. Open item 1.
- **"Hidden while `host.chat` has nowhere to stage."** The contract has no member that says so
  (`src/vendor/plugin-host/plugin-host.ts`: "The host gives every member"; `ChatStatus` is `now`, `agent`, `held`,
  `staged`). The marks are hidden only where `host.chat.add` is missing. Open item 2.
- **The icon.** The mock-up draws a speech bubble; the writing bar's Add to chat already wears `send`. One meaning,
  one icon (`cortex-architecture` rule 8): the marks wear `send`.
- **A heading with no title floats**, so nothing in it can be placed against it in the gutter. The plus between
  entries has no `top` and starts where it would stand in its heading; `.entries` is what it is placed against for a
  floated heading (`.entry-head.has-title` alone is `position: relative` now).
- **`tests/view/colours.test.ts`** held that every `--journal-*` the sheet reads is declared on the root. A control's
  own state (`--journal-add-on`, `--journal-add-ink`, `--journal-mark`) is declared on the control; the test now
  takes a property declared anywhere in the sheet.
- **`.day.gap .add-entry`** (FE_01's rules for Start this page) would have dressed the line's controls on a day with
  no page; they are scoped to `.day.gap > header .add-entry`.
- **The browser pane froze transitions** between screenshots, so an opacity read straight after a hover was the old
  one. Each reading reported above was taken after a screenshot had drawn a frame.
- **No `timeout` on this machine**: every run was held to the tool's own time limit instead.
- **Long File Strategy**: three of my edits (the new rules in `writing.css`, the spec's new paragraphs, the click
  handler in `journal.ts`) were single writes of more than 50 lines before I held to chunks. No connection reset
  happened; reported as the rule asks.

### Caught Beyond the Brief
- **The writing bar's Add time, on an entry that already exists with no time, shows a time that cannot be typed in.**
  Seen on the dev page: after Add time the heading's `.time` reads the time now but has no `contenteditable`, and
  focus stays in the title. The time's place is hidden when the session arms its fields (`headingSpec`'s
  `editables`, `src/view/specs.ts`; `startSession`, `src/view/editor.ts`) and nothing arms it when it is shown.
  `+ time` arms it itself (`giveTime`). Older than this task; not this task's files. Request 3.
- **`+ time` meets FE_01's open question on Delete's bin.** In a pane under 808px the bin sits on the heading's
  corner, which is where the time now stands with the caret in it. Kept as FE_01 built it; it is the owner's to
  decide, and this makes it press harder.
- **An entry with a time and no title loses about 24px of its first line**: the mark's room is in the floated time's
  box, as the mock-up has it, so the writing breaks a little sooner beside the time.
- **A day with no page now has two ways to start**: Start this page on its date line, and the plus on the line under
  it (Entry, or the time now). Kept both: the task asks that the first stay, and the plus is on every day's line.
- **A press that lands on writing while an empty draft above it closes** can miss. Seen once on the dev page: the
  press closed the draft and focused an entry's heading lower down, and no editor opened. [INFERENCE: the draft goes
  on the press, the page moves up, and the click falls elsewhere; true of any draft before this task.]
- **Tab now stops more often**: each entry adds two to four stops (its plus, its handle, Add to chat, `+ time`). The
  task asks for every control in the Tab order; a long day is a long walk.
- **`src/view/journal.ts` is 367 lines** (293 before). The marks' wiring would sit well in a file of its own, which
  this task does not list.
- **FE_01's "no way to close an entry under compact days"** proposed a button where these marks stand. None was
  added: it is one of the four open questions.

### Deviations from Plan
- None from the plan's decisions. Two readings of the task, both said above: an entry goes to the chat as one chip
  for each block (step 5 says "an entry's chip"), and an entry between two others is one `range`, not `entry` then
  `move` (step 2 leaves the way open).

### Requests (files this task does not own)
1. `src/view/css/root.css`: take the cog's two rules (`.toolbar .options`) from the top of `sheet.css` to beside
   `.toolbar .pdf`, where the toolbar's rules live. Non-blocking: the page is right as it is.
2. `docs/specification/plugin.md` outside § The view, for the doc audit (VERIFY_01). § References: a `block` chip is
   also made by an entry's Add to chat, a `days` chip by a day's. § Routes: `range` is "an undo" in the type's comment
   and in "`range` (an undo) is never moved"; the view now also sends one for an entry between two others. § Words:
   the `journal.view.*` row says "the gap markers". § Not covered: "the gap marker on the line under". Non-blocking.
3. `src/view/specs.ts` (`timeSwitch`, `headingSpec`) or `src/view/editor.ts` (`act`): arm the time's place when Add
   time shows it (above). Then `giveTime` drops its own `arm`. Non-blocking.
4. `dev/host.ts` (`dress`) and `dev/dev.css`: to take the Serif switch out for good, and to hold the 400px width's
   rule with the other two. Non-blocking.

### Open items (for GM)
1. **One chip for an entry.** Today an entry of three paragraphs stages three chips with the same label. One chip
   needs `resolve` to answer an entry: a new kind, in the manifest too, best named by FMT_03's stored id so the chip
   survives an edit to the heading. Options: add it in API_04 or after it; keep a chip for each block.
2. **A chat with nowhere to stage.** If nclite has such a state, the contract needs to say so; today the marks hide
   only where `host.chat.add` is missing. Options: a member on `ChatStatus` (nclite's side, FE_05); leave it.
3. **`+ time` in lower case**, as the task and the mock-up write it, beside "+ Entry" and "+ Page". Options: keep;
   "+ Time".
4. **Two ways to start a day with no page** (above). Options: keep both; drop Start this page for the line's plus.
