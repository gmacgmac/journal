# VERIFY_01_page-and-tools: Final Verification

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md)  
> **Plan**: [PLAN.md](./PLAN.md)

---

## Objective

Prove, as someone who did not write it, that the page matches the mock-up and GM's decisions, that a bot can work the
journal from memory, and that every doc still tells the truth.

---

## Context

Run by an agent that wrote none of this set's code. It may run once FE_01 to API_04 are done, and again after FE_05;
each run gets its own `### Run N` block. Fix nothing here: report it.

---

## Inputs

- **Files to modify**: this file's notes; `doc-audit.md` in this folder
- **Files to reference**: PLAN.md § Decisions (D1 to D16, P1 to P4); `docs/design/mockup/journal-layout.html`;
  every task's notes; `docs/specification/plugin.md`
- **Skills**: `cortex-docs`

---

## Steps

1. [x] **Decisions.** For each of D1 to D16, say where the product meets it (a file and symbol, or what you saw on the
   dev page) or how it falls short. For each of P1 to P4, say whether it was followed or changed, and whether GM was asked.
2. [x] **The page, by eye.** On the dev page beside the mock-up: light and dark, two palettes, each face, both date
   places, compact on and off, at 850px, 560px and 400px. Look for anything off its line; measure the to-do boxes
   (D7) as FE_01's step 6 says.
3. [x] **The page, by hand.** With a keyboard only, then a pointer: add an entry, a timed entry, an entry between two
   others and a page; leave each empty once and check nothing stays (D9); retime, retitle and drag an entry; tick a
   box; stage an entry and a day for chat; undo each.
4. [x] **A bot from memory.** Through the tools only, on a scratch data folder: read a week; rewrite a three-paragraph
   entry in one call; retime it; then, with the ids you already hold and no new read, change it again and delete it.
   Write an entry straight into a day file with no id, read it, save anything to that day, and check the id you were
   first told still names it (D15, D16).
5. [x] **A plain file.** Open a day file with markers in a plain Markdown preview: no id shows. Remove a marker by
   hand: the day still reads with no problems.
6. [x] **Design choices.** Did any task make a design choice its file did not make? List each.
7. [x] **The doc audit** (`cortex-docs` § The doc audit): every doc that cites what this set changed, with a verdict
   per row, in `doc-audit.md`.
8. [x] `npm test`, `npm run check`, `npm run build:plugin`: paste each result's last lines.

---

## Validation

- [x] Every decision has a verdict; every shortfall is a `REQUESTS` line, not a fix
- [x] `doc-audit.md` exists and every row has a verdict

---

## Implementation Notes

_To be completed by agent after task completion._
_Re-run? Add a `### Run N` block below the last one; never overwrite an earlier run._

**Status**: Completed (Run 1: FE_01 to API_04; FE_05 is not built, so the app's header is not verified)  
**Completed**: 2026-12-15 23:40  

### Run 1

Nothing in `src/`, `tests/`, `bin/`, `dev/` or `words/` was changed. Changed: this file, `doc-audit.md`, my row and notes
in TASK-STATUS.md, and three tracked docs for audit fixes (`docs/specification/plugin.md`,
`docs/specification/plugin-patterns.md`, `README.md`).

**How it was looked at.** The app's browser pane (Chromium), on my own dev server (`npm run dev`, 127.0.0.1:5193; the
port was free; stopped by its process id). `dev/data/` was copied first, four days with the mock-up's own words were
added for the look, and the folder was put back from the copy (`diff -r` clean). The mock-up was opened beside it
through the same server. The pane was hidden while I worked, which freezes transitions between screenshots: no hover
strength is reported as a number, what showed is said from screenshots, and a glide caught mid-way is said where it happened.
Three kinds of evidence below, kept apart: **seen** (a screenshot I looked at), **measured** (a script read it from
the real page), **held by a test** (I did not see it).

#### Step 1: the decisions

| | Verdict | Where it is met, or how it falls short |
|---|---|---|
| D1 | Met | `DEFAULT_OPTIONS` (`src/view/options.ts`): `figtree`, `margin`, `open`. Titles: `--journal-title-face` (`src/view/css/root.css`). Text: `--journal-size` is `15px` by the face's `--journal-adj`, so Figtree is drawn at 14.55px (measured), which is also what the mock-up draws at its dial's 15 (measured there: 14.55px). Days: `--journal-day-gap` 64px, measured as 32px either side of the line. Seen on a store with no options kept |
| D2 | Met | Seen in the cog's panel, in this order: Bricolage & Figtree, Bricolage, Literata, The app's font. `FACES` (`src/view/options.ts`) |
| D3 | Met | `src/view/fonts.css`: each `url()` is `fonts/…`, beside the sheet. Measured on one page load: every resource came from the page's own origin. Held by `tests/build.test.ts` "ships its own faces as nclite takes them…" |
| D4 | Met in the Journal's own cog; the app's cog is FE_05 | Seen: Font, Date and Days in the panel the cog opens (`createOptions`). Each choice showed at once |
| D5 | Met | Measured in every combination with a margin: the number and the weekday's letters are centred on the margin within 0.01px |
| D6 | Met | Seen: no sheet, shadow or desk; the pane is the page (`.paper`, `src/view/css/sheet.css`) |
| D7 | Met | Measured, each face at 14, 15 and 18px: a box's centre is within 0.03px of its line's centre, and within 0.96px of the centre of its words' own box (the worst: the app's font at 14px). Seen at one screen pixel to a CSS pixel and at two: box and words on one line |
| D8 | Met | Seen by pointer and by keys: at rest one faint plus; pointed at or focused, "+ Entry", "+ 23:19" and, where a day was skipped, "+ Page" at the line's end. Measured: the page's height is the same before and after |
| D9 | Met | Seen, each way in (Entry, the timed entry, between two entries, Add a page from the line, Add a page from the toolbar), left empty by Esc, by Done and by a press elsewhere: nothing stayed, no request was sent, and a day put there to write in went again |
| D10 | Met on the page; the header's own button is FE_05 | Seen: a mark on every entry and by every date; one `chat.add` each in the host log. `pageChip()` (`src/view/journal.ts`) still answers a chip, so nclite's header still offers Add to chat until FE_05 turns it off |
| D11 | Not built yet (FE_05) | |
| D12 | Not built yet in the app's header. The Journal's own toolbar has it | Seen: one control, "Journal, switch to Day" / "Day, switch to Journal"; in Day the date beside it opens the calendar |
| D13 | Not built yet in the app's header. **The Journal's own toolbar falls short on a narrow pane** | Measured at 848px: 32px high in Journal and in Day, one row. At 400px: 44px in Journal, **94px in Day, two rows**, which is what D13 calls not wanted. FE_05's validation names this ("The same holds for the Journal's own toolbar"); the spec says the second row is meant (§ The view, The toolbar). See Open items |
| D14 | Met for what is the Journal's: it builds no colour or mode control | Seen: the page follows the dev page's stand-in for `--host-*` in two bot colours and its own, light and dark. The app's per-pane choice is nclite's |
| D15 | Met | Step 4: one id through a rewrite, a retime, a retitle and a move, on the page and through the tools. `readId`, `writeId` (`src/format/blocks.ts`); `withIds` (`src/format/entries.ts`) |
| D16 | Met | Step 4: an entry written into the file with no id was read, named, and kept that id through the next save |
| P1 | Followed. One thing it says is not so for every viewer | The marker ends the heading line. A Markdown renderer with raw HTML turned off shows it as text (step 5). GM has not been asked: Open items |
| P2 | Followed | The id a read gave was the id the next save stored. FMT_03's undo wording is already with GM |
| P3 | Followed | A cog, with no word on it |
| P4 | Followed | Seen in the dev page's stand-in: the element for paper wears `data-face` and is set in the face chosen. A real PDF's pages were not seen |

#### Step 2: the page, by eye

- **Beside the mock-up** (dark, the bot's violet, 848px, the mock-up's own words): the lines break at the same words,
  and the day, the margin, the to-dos, the quote and the times stand where the mock-up has them. **One difference seen
  and measured: a time beside a title.** The product sets it on the title's baseline (the two boxes end within 1px of
  each other). The mock-up draws it higher: its centre is 5.4px over the title's. FE_01's file asks for "the end of its
  title's line"; the mock-up's own row is a flex box holding a hidden button, which may be why it sits high
  [INFERENCE: read from the mock-up's computed styles, not from its author]. For GM to glance at; nothing is asked.
- **Measured in every combination** (a script on the real page, each option chosen through the panel): light and dark;
  the Journal's own colours, violet and orange; the four faces; both date places; days open and compact. 80 at 848px,
  64 at a 558px root, 32 at 560px, 32 at 398px (dark in the Journal's own colours was not run). In each: no sideways scroll; the margin only where it is chosen and the
  root is 560px or more (shown at 560, not at 558); every time ends on the writing's right edge; no title runs into its
  time; the date centred on its margin; every box on its line. No failure.
- **Seen, one screenshot each**: Figtree and Bricolage titles, dark violet, margin, open, 848px; Literata, light, the
  Journal's own colours, date over the day; Bricolage throughout, dark orange, compact; the app's font, light violet,
  date over the day, compact; 560px, light, margin; 400px, dark violet; a 450px pane with no hover, light. Nothing was
  off its line in any of them.
- **Not seen by eye**: most of the 208 combinations (measured only); Firefox and Safari; a real phone; nclite's pane.
- **What a person keeping a journal would notice** (none is a fault against a decision):
  - **The month goes out of sight.** In the margin the date is a number and a weekday; the month and the year are on
    the month line alone, which scrolls away. Reading back three weeks, nothing on screen says which month it is. And
    the pane reopens with the day it was left on at the very top, its month line above the fold (`find`,
    `src/view/views.ts`: `scrollIntoView` of the day's section): seen each time I reloaded, "15 TODAY" with no month.
  - **Compact days hide writing without a sign.** An entry whose first block fits in two lines shows no ellipsis and
    no mark, so "Morning plan" read as one line with nothing under it while three to-dos were put away. This is new
    evidence for FE_01's open item on compact days, not a new question.

#### Step 3: the page, by hand

**By the keyboard alone** (Tab, Shift+Tab, Enter, Space, Esc, the arrows, Cmd+Z; where focus was is read from the page):
- Entry, the timed entry, an entry between two others (the plus before "The long walk"), a page from the line ("Add a
  page for 12 Dec") and a page from the toolbar (the calendar, five days back by the arrows): each opened a draft with
  the caret in it; each left empty by Esc went away with no request sent. Written in, each saved, with its id.
- Retitle: Enter on a heading, type, Esc. Retime: the time is reached by **Shift+Tab** from the title (it comes before
  the title in the page's order though it is drawn after it), typed over, Esc: the entry moved into time order and
  kept focus. A time that is not one was refused in place ("A time looks like 21:30.") and the editor stayed open.
- `+ time` on an entry with none: the heading opened with the time now and the caret at its end; saved, the handle and
  `+ time` went. Drag: Space on the handle, Down, Space: "Place 2 of 2." was said, then "Entry moved."; the handle kept
  focus. A box ticked by Space. An entry and a day staged by Enter on their marks: one `chat.add` each
  ("Mon 14 Dec · 21:05 · The long walk", "Mon 14 Dec (1 day)").
- Undo took back one step each time: the new entry, the entry between two others, the retime, the retitle, `+ time`,
  the move, the tick, the page's first entry. Staging is the host's: the page has nothing to undo for it.
- **Where the keyboard falls short** (each a request below):
  1. **After an undo, and after a tick by Space, focus is on nothing** (`document.activeElement` was `body`), and
     Cmd+Z is heard only while focus is inside the page (`createUndo`'s `scope`, `src/view/undo.ts`). So a second
     Cmd+Z did nothing until I pressed Tab, and a tick could not be undone by keys until I did. Seen after seven of
     the eight undos and after the tick; the eighth undid a heading other than the one focus was on.
  2. After Esc on an empty new page, whose day then goes, focus is on nothing too.
  3. The page has 199 Tab stops for fourteen days: FE_02 said so already; counted here.

**By the pointer**: the line under a day shown by pointing at it; Entry left empty by a press elsewhere; an entry
between two others written and saved by Done, taken back by the toast's Undo; the timed entry and a page each left
empty by Done; a box ticked and unticked by the toast; a time pressed, retyped, a title added from the bar, saved
(the entry went to the end of its day and kept its id, `503c915d-0`), undone; an untimed entry dragged by its handle
under the next one ("Entry moved."), undone; an entry and a day staged. All as the spec says.
**With no hover** (the pane's touch emulation, `(hover: none)` true): before a press a day's controls took none
(measured: `pointer-events: none`); a press on the line's plus revealed the day's controls and started nothing. A
real finger was not used.

#### Step 4: a bot from memory

Through `createEngine(...).tools.call`, as nclite's bot calls it, on a copy of the sample days in a scratch folder
outside the repo; each call made by hand from what the tool list and `skill/SKILL.md` say, holding only what the call
before answered.
1. `read_days` 28 September to 4 October: seven days, each with its version and, beside each heading, its id; no marker.
2. `replace_entry` on "21:30 · Evening walk" (a paragraph, a quote, a paragraph) with two paragraphs: saved in one
   call. The answer named the new version, the entry's id `83816f3d-0` and "blocks under its heading: 2".
3. With that version and no read: `replace_block` of the heading to `## 12:05 · River walk`. The entry moved above
   13:15; **its id stayed `83816f3d-0`**; the file's marker was unchanged.
4. With the ids held: `insert_after` a to-do; then `replace_entry` with a new heading and one line (`## 22:00 · Late
   walk`): moved to the end, same id; then `delete_entry`: "Entry 83816f3d-0 is gone, heading and writing." The file
   held the two other entries, one blank line between, nothing left behind. Five writes, each on the version the
   one before answered. (My script read the day once after the third write, to print its version: it was the one the
   write had answered, and the calls used the write's.)
5. Refusals met on the way, each saying what to do next: a typo in `block` (`no-block`, quoting "Home for tea and an
   early night."); two paragraphs sent as one (`no-block`, naming `replace_entry`); `delete_block` of a heading over
   writing (`not-empty`, naming `delete_entry` and its three fields); an id passed with another day's date
   (`no-entry`, "or the id is another day's"); an old version (`stale`).
6. **D16.** `## Reading list` and two blocks appended to 2 October's file by hand, no id. `read_days` named it
   `cf60f2c1-0` and wrote nothing (the file still had no marker). `add_entry` at 09:00 on that day: the file now held
   three markers, the hand-written entry's `cf60f2c1-0`. `replace_block` naming `cf60f2c1-0` ticked its box.
7. Beyond the step: a second `## Reading list` written by hand was named `cf60f2c1-1`; a heading written with a copied
   marker was read as storing none and given its own id.
Nothing fell short. A bot working from the tool list alone would have got each of these right on its first call.

#### Step 5: a plain file

- The day from step 4, four markers in it, through pandoc's CommonMark, GFM and Markdown readers: no id in the plain
  text. Its GFM HTML opened in the browser pane: **seen, no id on the page**, headings as headings, the to-do a box.
- **Where an id does show**: a renderer with raw HTML turned off. markdown-it-py with `html` off, and its `js-default`
  preset (markdown-it's own default), write `&lt;!-- id:f5a0d004-0 --&gt;` into the heading, which a reader sees as
  text. P1 says every Markdown viewer hides it. Open items, 1.
- A marker deleted by hand (17:55's): `read_days` answered the same id for it, `problems: []`.
- Not opened: a windowed previewer (VS Code, Obsidian, GitHub).

#### Step 6: design choices a task made that its file did not

Each is in its task's own notes; listed here in one place. "Asked" means the task's file told it to choose.

| Task | The choice | Its file | Status |
|---|---|---|---|
| FE_01 | A press on a closed entry only opens it; nothing closes it again | Asked (step 7) | Written down; closing is its open item |
| FE_01 | The month line stands over a day alone in Day (the mock-up hides it) | Not asked | Its open item |
| FE_01 | A time beside a title on the title's baseline (the mock-up draws it 5.4px higher) | "at the end of its title's line" | Not raised before: step 2 |
| FE_01 | Delete's bin beside the corner from 808px, on the time below that | Not asked | Its open item |
| FE_01 | The writing prompt upright; list items tight; paragraphs in a quote 0.55em apart | Not asked | In its notes; not ruled |
| FE_02 | The marks wear `send`, not the mock-up's speech bubble; the cog is the Journal's own drawing | Not asked | In its notes; not ruled |
| FE_02 | An entry between two others is one `range`, not `entry` then `move` | Left open (step 2) | In its notes; the planner did not object |
| FE_02 | A one-day chip is labelled with the day ("Mon 14 Dec"), which also renames the header's chip in Day | Not asked | In its notes; not ruled |
| FE_02 | The line's plus on a day with no page, beside Start this page: two ways to start | Not asked | Its open item |
| FE_02 | Pointing at any block of an entry shows the entry's marks | Not asked | In its notes; not ruled |
| FMT_03 | The id's shape is a block key's; the marker is cut off where blocks are read | Asked for the shape; the cut is its own | The planner's ruling, 2026-12-15 |
| FMT_03 | An undo on a day that held no ids leaves them stored | Not asked | The planner's ruling; the wording is with GM |
| API_04 | The names `replace_entry`, `delete_entry`; a heading that opens `text` is the entry's | Asked (step 2) | Written down |
| API_04 | `delete_block` refuses a heading over writing; `read_days` shows no marker | Asked for the second | The planner's ruling; both with GM |
| API_04 | A fifth change word; the `entry` chip's ref and its own too-long sentence; the block-by-block path kept | Not asked | Its notes and open items |

#### Step 7: the doc audit

`doc-audit.md`, 55 rows, every one with a verdict: 28 fixed, 21 still true, 6 changed files that need no doc. The five
routed requests are closed by it: FE_01-R5 (row 40), FE_01-R6 (rows 1, 33), FE_02-R2 (rows 15, 20, 22, 35, 37),
FMT_03-R7 (rows 16, 17, 19, 30), API_04-R3 (rows 3, 9, 14, 22, 23, 28, 31, 35, 36). Found beyond them: the cited symbol
`landedHeading` is gone (row 12); § Routes said the bot's tools send no `remove` (row 18); README's two lines on the
build and the dev page (rows 44, 45); and, in a sampled section, a `vendored.json` sample short of four files
(row 38, older than this set). Nothing is owed: every doc that held a false claim is `edit: free`.

#### Step 8: the gates (wide tier; each under a time limit, `perl -e 'alarm N; exec @ARGV'`)

Run before the doc fixes and again after them, the same both times.
```
npm test
ℹ tests 401
ℹ suites 69
ℹ pass 401
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0

npm run check
> tsc --noEmit
exit 0

npm run build:plugin -- --out <a scratch folder>
plugin folder: <the scratch folder>
exit 0
```
The build was written to a scratch folder, not to `dist/`: its files are byte for byte those in `dist/plugin/journal`
(`diff -r` clean), so `dist/` is the build of this commit.

#### Requests (files this task may not change)

1. `src/view/reveal.ts` (`readReveal`), `src/view/journal.ts` (`reveal`), `tests/view/reveal.test.ts`: read an `entry`
   chip's ref, `{ date, entry }`, and mark that entry. Today `readReveal` answers null for it (run), so a sent entry
   chip the person presses says "The journal can't show that." where the block chips it replaced were shown. The
   contract gives `reveal` "what a change line or a sent chip names"; `reveal.ts`'s header and the test's title both
   say every shape the Journal makes is read. **Blocking for FE_02-O1 in nclite; not for the tree** (the gates are green).
2. `src/view/journal.ts` (`tick`), `src/view/undo.ts` (`undoLast`, its `focusAt`): keep focus inside the page after a
   tick and after an undo, so the next Cmd+Z is heard. Step 3, 1. Non-blocking. `tick` is as it was at the base
   commit [INFERENCE: so the tick's half is older than this set; whether the undo's half is was not established].
3. `src/view/drafts.ts` (`entryDraft`'s `restore`): after Esc on an empty new page, put focus on a neighbouring day's
   way to start, as it does for an entry. Non-blocking.
4. `src/engine/tools/write.ts` (`storeRefusal`): two comments say the bot's tools never send `move`, `remove`, `clear`
   or `join`; `deleteEntry` plans a `remove`. And `src/format/blocks.ts`, its header: "A Markdown viewer shows none of
   it" (step 5). Comments only. Non-blocking.
5. For FE_05, already its own (its validation line on the Journal's own toolbar): at 400px the toolbar is 44px high in
   Journal and 94px in Day. Nothing new is asked; the measure is here for it.

#### Open items (new; none repeats a question already listed)

1. **P1's "every Markdown viewer hides it" is not so where raw HTML is turned off** (step 5): the id shows as text at
   the end of each heading. Blocks nothing here. Options: accept it and say so (the spec now does, under Not covered);
   or ask nclite and any other reader of the files what they render with before the files travel.
2. **D13 and the Journal's own toolbar on a narrow pane.** The spec says Day's second row is meant; D13 says a header
   that grows in Day is not wanted, and FE_05's validation applies that to this toolbar. One of the two has to give
   before FE_05 is built. Options: the row scrolls sideways; Today and the steps fold into the day's own panel; keep
   two rows where the app gives no header.
3. **The month out of sight** (step 2). Options: the month line stays in sight while its month scrolls (as the date
   does for its day); the margin's weekday carries the month; reopen with the month line in view; leave it.
4. **The project has no doc check, and `tracker` is still `ask`** (`AGENTS.md` § Switches, § Docs): `cortex-docs` asks
   that a check be offered to the owner once, and this set's open items need a tracker or a "no". The orchestrator's
   to raise.

#### Caught beyond the brief

- An undo of a day's first entry leaves the file holding its date line alone; the page shows the day as one with no
  page. Seen twice. `dev/data` already held such a file before I started, so it is not new [INFERENCE].
- `.claude/rules/cortex-*.md` still speak of `cortex/LOG.md` and `cortex/PROFILE.md`, which are not in the repo
  (API_04 said so too). I followed `AGENTS.md`: no log line was written.
- The browser pane's own store keeps the dev page's place and options between sessions (it is one origin): I took out
  the two keys my run added and left the place.

#### Deviations from plan

- None in what was verified. Three things done a little differently from the brief, none touching the repo: the build
  gate was run with `--out` to a scratch folder and compared with `dist/`; the mock-up and one rendered preview were
  served from my own two local servers (the dev server's `/@fs/` path, and a static server on 127.0.0.1:5197, both
  stopped by process id); the dev server was started from the shell, not through the pane's launcher, which would
  have needed a new file in `.claude/`.

#### Not seen

Firefox and Safari; a real touch screen; the page inside nclite; a chip resolved or revealed in a real chat; a real
saved PDF's pages; dark mode in the Journal's own colours by measure (seen light, and dark in two bot colours); the
strip of days from a gap of several days; a clash refusal on the page. The app's header and cog (D11 to D14): not built.

### Run 2

**Status**: Completed (FIX_06 and FIX_07; FE_05 still not built)  
**Completed**: 2026-12-16  
**Judged**: `git diff a7e2391..9bf4328` (FIX_06 `7e66192`, FIX_07 `9bf4328`).

Nothing in `src/`, `tests/`, `bin/`, `dev/` or `words/` was changed. Changed: this file, `doc-audit.md`, my row and notes in
TASK-STATUS.md, and one tracked doc for audit fixes (`docs/specification/plugin.md`).

**How it was looked at.** The app's browser pane (Chromium), on my own dev server (`npm run dev`, 127.0.0.1:5193; the port
was free; stopped by its process id). The pane's width was set by giving the dev page's pane element a width, so the root
measured exactly 848, 560, 460, 400, 360 or 340px. `dev/data/` was copied first and put back after (`diff -r` clean).
Three days were written through the page; one day file was edited by hand to hold to-dos with no id marker (28 Oct had
none; 27 Oct's list was made `- [ ]`). To compare with the code before the fixes, the tree at `a7e2391` was exported
(`git archive`) to a scratch folder and run on port 5198 (stopped by its process id; it shared `node_modules` by a link,
so Vite rewrote its dependency cache there, which is not in the repo). The pane was hidden while I worked, so smooth
scrolls and timers ran slowly; every measure was read after the page settled. Three kinds of evidence below, kept apart:
**seen** (a screenshot I looked at, at 1x or magnified by a CSS scale on the pane), **measured** (a script read it from
the real page), **held by a test** (not seen).

#### Step 1: FIX_06 and FIX_07, step by step

| Step | Verdict | How I know |
|---|---|---|
| FIX_06 1 `readReveal` reads `{ date, entry }` | Met | Run: `journal.reveal({ date, entry: 'not-an-id' })` was said through `notify` ("The journal can’t show that."); held by `tests/view/reveal.test.ts` |
| FIX_06 2 `reveal` of an entry | Met | Seen: an `entry` chip staged by pointer on Evening walk (one `chat.add` in the host log), then `journal.reveal({ date: '2026-10-28', entry: '83816f3d-0' })` from the top of the journal, compact on: the entry opened, was marked and stood in view. A gone id marked the day |
| FIX_06 3 a checkbox is not writing | Met | By keys: Cmd+Z with focus on a to-do's box undid the tick (file checked) |
| FIX_06 4 focus after a tick | Met | By keys: Space on the second box of a day with **no id marker**: focus stayed on that box, with the ring; the file then held its markers. Again on the third box, ids stored: same |
| FIX_06 5 `focusAt` never leaves focus on nothing | Met | Four Cmd+Z in a row (a move, a retime, a retitle, a new entry) were each heard; focus was inside the page after each. After the undo of a tick focus is on the block, not the box; after the undo of the first tick on a day that held no ids, on the entry's heading (its block's old offset is gone, so the last block before it). The step asks for no more |
| FIX_06 6 `restore` | Met | By keys: Add a page from the toolbar, 13 Dec, Esc empty: the day went, nothing was written, focus on 16 Dec's Start with the ring. Esc on an empty timed entry and on an empty entry between two others: focus on the writing above |
| FIX_06 7 comments | Met | Read: `storeRefusal` (`src/engine/tools/write.ts`), the header of `src/format/blocks.ts` |
| FIX_06 8 `+ Time` | Met | Seen on untimed entries; `journal.view.add.time` is "Time" after a plus |
| FIX_07 1 the bin covers no time | Met as measured | Measured at 848, 560 and 400px, days open and compact: no overlap of the bin's box with the time, `+ Time` or the chevron for a timed title, an untitled timed entry, a long two-line title, an untimed title, each with its heading and its first block written in, and a new timed entry. **But see step 3 and below: the bin still lies over writing, and the month line now covers the bin** |
| FIX_07 2 compact days open and close | Met | By keys alone at 560px: Tab from the heading reached Add to chat, then the chevron ("All of Midweek", `aria-expanded` false, the ring); Enter opened it (true); Tab into the writing, Esc closed it and put focus back on the chevron (false); Enter twice opened and closed. By pointer: the chevron opened and closed; a press on the closed entry's words opened it and started no editor. Chevrons only on entries with more (13 of 25 on the dev page) |
| FIX_07 3 the month stays in sight | Met | Measured: sticky, 38.8px high, on the page's ground (light `rgb(251, 246, 236)`, dark `rgb(28, 25, 22)`); a margin date's number 14px under it; in a scroll through the whole journal at 760px a month line was at the top at every stop past the first. Seen: reopened on 28 Oct, "OCTOBER 2026" over that day; in Day it stands over the day as before |
| FIX_07 4 one toolbar, one height | Met | Measured, Journal against Day: bar and toggle 32/32px at 848 and 560, 44/44px at 460, 400, 360 and 340; one row, no overflow, also on "Wed 30 Sep" (the widest day) and in dark Literata. Seen at 360px in Day: the day stacked "Wed" over "30 Sep", centred, icons alone for Page, PDF and the cog |
| FIX_07 5 keyboard and phone | Met for what I tried | The toggle, the day, the panel's steps, Page, PDF, the cog and the chevron are named buttons in the Tab order with the ring. A real touch screen was not used |
| FIX_07 6 the spec | Met, with three fixes | `doc-audit.md` Run 2 |

PLAN.md: **D13** met by the Journal's own toolbar (measured above; the app's header is FE_05's). **D17** covers these
fixes; met but for what step 3 and "What falls short" say. **D18** unchanged by these commits (`readId`, `writeId`,
`withoutIds` as they were). **P5** followed for what ends an entry's line; **P6** and **P7** followed; **P8**: nothing
kept as built was changed (the month line in Day, the slant, two ways to start, an undo leaving ids, `SEAM` 2, the marker).

#### Step 2: Run 1's look and hand checks, where the fixes reach

- **Measured in 96 combinations** (light and dark, the Journal's own colours; the four faces; both date places; days open
  and compact; 848, 560 and 400px), Journal view: the toolbar 49px over a 32px toggle from 560px, 61px over 44px below,
  one row, no overflow; no sideways scroll on the page; the month line sticky on an opaque ground; no chevron over its
  entry's time, title or Add to chat, and none past the writing's edge. No failure.
- **Seen**: Figtree light at 560 and 848 (margin, open and compact); Literata dark at 848 (margin, compact); Literata dark
  at 360 in Day (over the day); the day panel at 848. Nothing off its line that the fixes made.
- **By keys**: a new entry from the line under 28 Oct, written and saved by Esc; retitled; retimed by Shift+Tab to the
  time (Cmd+A there selected nothing, so my first typing went in front and was refused in place; with the time selected
  by script, typed over, it moved into time order and kept focus); moved by Space, Up, Space ("Entry moved."); a box ticked by
  Space; four undos in a row, each heard. The toggle swapped views by Enter; the day panel walked three days back.
- **By pointer**: the toggle pressed twice in one place (it narrows from 93 to 70px in Day, but stays under the pointer);
  the day panel and the cog's panel each closed by a press outside; a box ticked and taken back by the toast's Undo; an
  entry staged for chat; the chevron and the closed entry's words.
- **Lost controls, panels that do not close**: none found. Every panel closed by Esc and by a press outside.
- **Covered while scrolling**: the month line covers Delete's bin (below). And, as a day's last lines pass under the month
  line, its margin date is pushed up under the line with it, so for a moment the weekday ("FRI") shows alone under
  "OCTOBER 2026" beside the day's last line: a sticky date leaving with its day, seen, not a fault.
- **Not repeated**: a drag by pointer, Page from the line, a gap's strip, the two bot colours, nclite colours, Save as PDF.

#### Step 3: the bin over the paragraph above (FIX_07's open item), and what else it lies over

Measured under 808px (it is in the side margin from 808), on every block that follows another block in its entry
(12 on the dev page) at 800, 700, 560, 460, 400 and 360px, and seen magnified at 400px:
- **The paragraph above.** The bin's top reaches into the glyph box of the last line of the block above by 4.2px in
  Figtree (3.9 Bricolage, 4.3 the app's font, 6.0 Literata), at every width, wherever that line's last letters lie within
  24.5px of the right edge. That depth is under the baseline: it nicks descenders (g, j, p, q, y) and commas, nothing
  else, and the circle is narrow there. Seen at 3.5x: the tail of the "g" in "long" cut by the bin's rim. At 1x it is a
  one or two pixel nick. None of the dev page's 12 cases met it at any width: it needs a line that ends at the edge with
  a descender. A list above is clear by 17.6px. **Barely visible; leave it unless the next item is fixed the same way.**
- **New, and more visible: the block's own first line.** The bin reaches 16.5px into the block written in, from its top
  right corner. When the first line's words run within about 15px of the right edge, the bin lies over its last letter:
  measured on 3 of 40 blocks at 400px, 6 of 40 at 560, 3 of 35 at 700 (paragraphs only); seen at 3x, the top half of the
  "k" of "o'clock" under the bin. Wrapped paragraphs end their first line near the edge often, so a person writing a
  long paragraph on a narrow pane will meet it. FIX_07 moved what ends an entry's line; ordinary words are not moved.
  The bin's place is unchanged since FE_01 (`.block-bin`, `src/view/css/bar.css`; only its size became a token), so
  this is older than FIX_07 [INFERENCE from the diff].
- **New, made by FIX_07: the month line covers the bin.** The line is over every mark on the page (its `z-index` 4 over
  the bin's 3, one stacking context). When the block written in stands just under the line, the bin's top 13.4px of 30
  are hidden (measured at 560px; `elementFromPoint` at the bin's top is the month line). That is exactly where a press on
  a block the line half hides puts it: the editor brings it to `scroll-padding-top`. Seen: half a bin, and the field's
  top edge, under "NOVEMBER 2026". The bin's lower half still takes a press.

#### Step 4: the doc audit

`doc-audit.md`, Run 2, rows 56 to 82, each with a verdict: 4 fixed, 19 still true, 1 deleted, 3 changed files that need
no doc (the two sampled sections among them: § Resolve fixed, § Routes still true). Fixed in `plugin.md`: § The view's bin
sentence ("covers nothing" was broader than what was measured), a parenthesis in the test list still saying `readReveal`
does not read an entry chip's ref, a new § Not covered bullet for where the bin still lies over writing, and § Resolve's
`block` row, short of its `too-long` refusal since before this set. Nothing owed.

#### Step 5: the gates (wide tier; each under `perl -e 'alarm 300; exec @ARGV'`)

Run before the doc fixes and again after them, the same both times.
```
npm test
ℹ tests 420
ℹ suites 72
ℹ pass 420
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0

npm run check
> tsc --noEmit
exit 0

npm run build:plugin -- --out <a scratch folder>
plugin folder: <the scratch folder>
exit 0
```
The build went to a scratch folder: byte for byte what is in `dist/plugin/journal` (`diff -r` clean).

#### What falls short, and what a person keeping a journal would notice

1. **The month line covers Delete's bin** (step 3), made by FIX_07. Half the bin is hidden when the block written in sits
   at the top, which a press on a half-hidden block causes. The fix is the view's: the bin over the month line, or the
   editor keeping the bin's 13.5px under the line as well (`scroll-padding-top`). Request 1.
2. **The bin lies over the end of the written block's own first line** (step 3), older than FIX_07, more common than the
   item FIX_07 left open. Request 2, with the paragraph above as the same fix's second case.
3. **An untitled entry after another untitled entry sets its time a line low.** 7 Nov's 22:00 ("This is the way."):
   the time's centre is 16.9px under its line's in Figtree (10.4px under compact days), where every other untitled
   entry measures 0. The same, 17.1px, on the tree before the fixes, with and without id markers in the file, so it
   is older than this run's range; Run 1 measured times against the edge, not their line [INFERENCE: its cause was not
   found; the paragraph's 16.9px top margin, `--journal-entry-gap`, is the same length]. Request 3.
4. **A press outside Day's panel, on a blank day, starts that day's page.** Pressing the page to close the panel both
   closed it and opened a new page draft on today (which then went on Esc, nothing written). The blank day in Day is a
   page to press anywhere on (§ The view), so both are as built; a person dismissing a menu would not expect to start
   writing. Not asked of the fixes; for GM to glance at.
5. **Under compact days every time stands 26px in from the writing's edge**, the chevron's room being kept on every
   entry so nothing moves when it shows. All times stay in one column; noted as a measured change from Run 1's "every
   time ends on the writing's right edge", which still holds with days open.
6. **Small**: the toggle is 93px as "Journal" and 70px as "Day", so Page, PDF and the cog stay put but the day control
   starts in a different place than the toggle's right edge was; a chevron's spoken name for an untitled entry is
   "All of 07:10". Neither is asked about.

#### Requests (files this task may not change)

1. `src/view/css/sheet.css` (`.month-line`), `src/view/css/bar.css` (`.block-bin`) or the editor's scroll into view: the
   month line must not cover Delete's bin. Non-blocking.
2. `src/view/css/writing.css`, `src/view/css/bar.css`: under 808px the bin lies over the last letter of the written
   block's first line when it runs to the edge (3 to 6 of 40 blocks), and over descenders of the line above. E.g. keep
   the bin's room at the end of the first line while a block is written in (`padding-right` on the field's first line,
   as P5 does for the time). Non-blocking.
3. `src/view/css/writing.css` (`.entry-head:not(.has-title)`): the time of an untitled entry that follows another
   untitled entry sits a line low (16.9px). Non-blocking; older than this run's range.

#### Open items (new)

None for GM beyond what the notes above name (4, a press outside Day's panel, is for a glance, not a ruling).

#### Caught beyond the brief

- During my scripted bin sweep, 7 Nov's file gained its id markers with no change to its writing: one of the scripted
  open-and-Esc passes saved. Opening and closing a block by hand without a change did not save, in four tries on days
  with no marker (a paragraph, an untitled heading, a titled heading under compact days, an untimed title). Most likely
  my script sent Enter into an editor that was already open [INFERENCE]; the cause was not established. `dev/data/` was
  put back.
- `npm test` reads nothing of `plugin.md`: the doc fixes did not move the count.

#### Deviations from plan

- None in what was verified. As in Run 1, the build gate ran with `--out` to a scratch folder and was compared with
  `dist/`. The base tree was run from a `git archive` export, which changes no git state.

#### Not seen

Firefox and Safari; a real touch screen; nclite's pane; a real chat's reveal (the dev page's `journal.reveal` stood in);
a drag by pointer, Save as PDF and the gap's strip in this run; nclite and bot colours in this run; the app's header (FE_05).

### Run 3

**Status**: Completed (FE_05, with FIX_08 and FIX_09 re-checked; the lines "in nclite itself" are owed to nclite's re-vendor)  
**Completed**: 2026-12-17  
**Judged**: `git diff 1725ed8 2fe480a` (FIX_08 `22238ca`, FIX_09 `9351e46`, the contract sync `1d45f33`, FE_05 `2fe480a`).

Nothing in `src/`, `tests/`, `bin/`, `dev/` or `words/` was changed. Changed: this file, `doc-audit.md`, my row and notes in
TASK-STATUS.md, and three tracked docs for audit fixes (`docs/specification/plugin.md`,
`docs/specification/plugin-patterns.md`, `src/ui/date-pick/README.md`).

**How it was looked at.** The app's browser pane (Chromium, a 1024px window), on my own dev server: the tree at `2fe480a`
exported by `git archive` to `temp/v3-tree` (no git state changed), `node_modules` linked, its `dev/server.ts` port set to
5194, over a copy of `dev/data/`; stopped by its process id. The user's server on 5193 was not touched. `dev/data/` was
copied to `temp/v3-snapshot` first and diffed after: unchanged (the copy my server wrote to was unchanged too: every draft
I opened was left empty). Both hosts were used through the dev page's Header switch: the app's header stood in for
(`dev/header.ts`) and none. Widths by the dev page's own 850px and 400px switches (root 848 and 398px), light and dark,
the Journal's own colours and the bot's violet. Evidence kept apart as before: **seen** (a screenshot I looked at, or a
real press whose result I read from the page and the host log), **measured** (a script read it from the real page),
**held by a test** (not seen). The clock passed midnight during the run, so "today" is 16 Dec in the first checks and
17 Dec after.

#### Step 1: D10 to D14, and FE_05's Validation lines

| | Verdict | Where it is met, or how it falls short |
|---|---|---|
| D10 | Met | `headerSpecOf` gives `addToChat: false` (`src/view/header.ts`); the stand-in hid its Add to chat. Seen with the header on: an entry's mark staged one `entry` chip and a day's mark one `days` chip (host log). Not seen in nclite |
| D11 | Met on the dev page | With `host.header`: no `.journal-tools` row (`drawView` given no toolbar, `src/view/draw.ts`); the list set at mount and on each change of place (host log `header.set`). Without it: the Journal's own toolbar. nclite's drawing of the list is owed to its re-vendor |
| D12 | Met | One `view` button, `primary`, its word the view shown ("Journal" / "Day"); in Day the day joins it (group `view`) on its right and opens Day's panel: Day before, Today, Day after over the calendar. Seen by pointer and by keys. But see What falls short 2: the toggle moves when the day joins it |
| D13 | Met on the dev page | Measured, stand-in header: 44px, every control 30px, one row, no overflow, in Journal and in Day, at 848 and 398px, light and dark. Own toolbar: row 49px, controls 32px, the same in both views at both widths and modes. Widths are not D13's; they are FE_05's open item 2 |
| D14 | Met for what is the Journal's | The header's panels are filled inside `.journal.journal-panel` and wore the pane's `--host-*` colours (seen: the cog's part in the bot's violet, dark). The app's per-pane palette and mode are nclite's: owed |

| FE_05 Validation line | Verdict | How I know |
|---|---|---|
| Gates clean | Met | Step 5 |
| Toggle, day, Page, PDF and the options from the app's header at 850px and 400px; the row never wraps | Met on the dev page; nclite's half owed | Seen at 848px: the toggle both ways; the day panel (a step kept it open and moved it under the narrower day; a pick by pointer and by keys went there and closed it; Esc closed it, focus back on the day); Page (a pick by keys opened a new page on 13 Dec with focus in its title; Esc left nothing); PDF (This day said "Nothing to save" on a blank day; Days from… to… asked both days in one pop-up, labelled "Save from which day?" then "…to which day?"; Everything opened the save dialog with PDF disabled, enabled again after Close); the cog's Journal part (each choice shown at once, the pop-up kept). At 398px each of the four pop-ups measured inside the pane (7px from its right edge), none scrolling sideways. One row, no overflow, at both widths |
| Journal to Day and back changes no height | Met | Measured above (D13), header and the Journal's own toolbar |
| No header: the Journal's own toolbar as before | Met | Measured (D13); its cog, Page and Day's panel open in its own popover; the toggle stays at the row's start, so it stays under the pointer |
| In nclite: palette and mode recolour the page | Owed to nclite's re-vendor | Not attempted (the planner's note) |

#### Step 2: what FIX_06 to FIX_09 and run 2 settled, re-checked

- **The bin** (FIX_09, D24, D25): measured with the header on, 848px, a paragraph written in: opacity 0.8, its centre
  1.5px inside the field's right edge, its top 8px above the field's bottom; seen hanging below the ring at the bottom
  right, the time above untouched. Held.
- **Heights between Journal and Day** (FIX_07, FIX_08, D13, D23): measured in step 1, both hosts, both widths, both modes. Held.
- **The closing press** (FIX_08, D22): **held in the Journal's own toolbar** (Day, a blank day, day panel open, a press
  on the page: the panel closed and nothing else happened). **Not held from the app's header**: the same press with the
  header's day panel open closed it and started that day's page (left by Esc, nothing written). What falls short 1.
- **Untitled entries in a row** (FIX_08, D21): measured on every untitled timed entry (11), with the header on: each time's
  centre stands 0.9px from the centre of its first line's first letter, 7 Nov's 22:00 (the second in a row) the same as
  the rest. Held.
- **Focus after Esc** (FIX_06): Esc on an empty page added from the header's Page put focus on that day's Start this
  page. Held.

#### Step 3: owed to nclite's re-vendor (not attempted here)

The FE_05 lines "in nclite itself": the toggle, the day, Page, PDF and the options from nclite's header at 850px and
400px with the row never wrapping; the header and toggle heights between Journal and Day; a palette and a mode chosen in
nclite's cog recolouring the page. Also worth nclite's eye there, from what I saw on the stand-in: What falls short 1 and
2 below, and where focus lands after a day is picked in a header pop-up (Caught beyond the brief).

#### Step 4: the doc audit

`doc-audit.md`, Run 3, rows 83 to 109, each with a verdict: 4 fixed, 16 still true, 1 deleted, 4 changed files that need
no doc (plus the two sampled sections, § References and § Resolve, both still true). Fixed: `plugin.md` § The view's
Asking for a day (a press outside a header pop-up is the app's and reaches the page) and two § Not covered bullets (that
press; the toggle moving from under the pointer); `src/ui/date-pick/README.md` and `plugin-patterns.md` § The date picker,
which FIX_08 made short (the package now takes the closing press's click; neither file was in FIX_08's list). Nothing owed.

#### Step 5: the gates (wide tier; each under `perl -e 'alarm N; exec @ARGV'`)

```
npm test                      (before the doc fixes, and again after: the same)
ℹ tests 444
ℹ suites 81
ℹ pass 444
ℹ fail 0

npm run check
> tsc --noEmit
exit 0

npm run build:plugin -- --out temp/v3-build
plugin folder: temp/v3-build
```
The build went to a scratch folder: byte for byte what is in `dist/plugin/journal` (`diff -r` clean).

#### What falls short, and what a person keeping a journal would notice

1. **A press that closes a header pop-up also acts on the page** (D22 not met from the app's header). Seen: Day, today
   with no page, the header's day panel open, a press on the page to dismiss it: the panel closed and a new page draft
   opened with focus in its title. The same press in the Journal's own toolbar only closes. The Journal's own popover
   swallows that click (`swallowClick`, `src/ui/date-pick/popover.ts`); a header pop-up is the host's, and nclite's
   closes on `pointerdown` and lets the press go on (`onpointerdown`, nclite
   `app/src/lib/components/PluginPane/HeaderPopup.svelte`; its header comment says it "closes it where the press went"), so
   the same is expected in nclite [INFERENCE: read from nclite's source, not seen there]. In Journal view the same press on
   an entry would open it for writing. Request 1 and Open item 3.
2. **The toggle moves from under the pointer when the day joins it.** nclite puts a plugin's controls at the row's end
   (nclite `docs/plugins.md` § Panes: "All of a plugin's controls sit at the row's end"), and the stand-in does the same,
   so when the day appears the toggle is pushed left. Measured at 848px: the toggle spans x 571–659 in Journal, x 488–554
   in Day, where the day spans 553–659. Seen: press the toggle in Journal, then press the same spot again, and the day's
   calendar opens instead of going back to Journal. In the Journal's own toolbar the toggle starts the row and stays put
   (run 2 saw the same). This is FE_05's open item 2 seen from the hand, and it is the larger half of it (below).
3. **At 400px Page and PDF change form between the views** in the app's header: words in Journal, icons alone in Day (the
   day takes their room; the fitting drops words "the last first"). The Journal's own toolbar shows icons alone in both.
   Nothing shifts in height; a person sees the right end of the row change each time they switch. Follows from the
   fitting rule, which is nclite's; noted, nothing asked.

**FE_05's two open items, as a person keeping a journal would feel them:**
- **(1) One name for eyes and ears.** For sighted use the header reads well: "Journal" or "Day", filled, with the swap
  arrows, says where you are and that it switches. For a screen reader it is wrong-footing: in Day it is heard "Day,
  button", and pressing it goes to Journal. A filled `primary` look carries "this is on" only to the eye. Page and PDF
  heard "Page" and "PDF" are fine in context. My view: worth fixing, not blocking; the fix is nclite's (an optional spoken
  name on `HeaderItemBase`), as FE_05 proposed. Until then, nothing the Journal can do inside the contract without
  changing the visible word, which D12 fixed.
- **(2) The toggle's width follows its word.** On its own a 22px change is small, and Page, PDF and the cog do not move
  (they are at the row's end). But the controls stand right-aligned, so the change lands on the toggle itself: it jumps
  from under the pointer (2 above). The toggle is the control a person presses most and presses twice to look and come
  back; landing in a calendar instead is the kind of thing a person notices on the first day. My view: worth fixing
  before nclite ships the header. Open item 2 has the options.

#### Requests (files this task may not change)

1. `src/view/header.ts` (`createHeader`), or nclite's header pop-up: a press that closes a header pop-up must do nothing
   else (D22). In the Journal: on a `close`, swallow the click that ends the same press inside the view's root, gone with
   the next press, as `swallowClick` does; in nclite: its pop-up takes the closing press for every plugin. Non-blocking;
   which side is Open item 3.
2. `dev/header.ts` (the stand-in, dev only): a list set again draws each control anew, so focus given back to the day
   control after a pick (by keys or pointer) is lost to the page body a moment later (traced: focus went to the day
   control, then out with no target as the list was set). nclite keys a group's block by its members' ids
   (§ Panes), so it may keep the element [INFERENCE]. Keep the control when its id is unchanged. Non-blocking.

#### Open items (new)

1. FE_05's open item 1 (one name for eyes and ears): for GM and nclite. Options: (a) nclite adds an optional spoken name
   to `HeaderItemBase` and the Journal sends "Journal, switch to Day" (`journal.view.views.switch`); (b) leave it. My view
   above: (a), not blocking.
2. FE_05's open item 2 (the toggle's width), with what falls short 2: for GM. Options: (a) leave it; (b) nclite keeps a
   group's first member where it stood when the group gains or loses a member (a fitting rule for every plugin); (c) the
   contract lets an item ask for the width of its widest label (for example an optional list of the labels it may take),
   so the toggle is one width in both views; (d) the Journal puts the day before the toggle in Day, against D12 as built
   (D12: "day on the left with a drop down on the right for which day", read as the Day toggle first, then the day's
   drop-down), so only with GM's yes. My view: (c), before nclite ships the header; (d) only if GM prefers it.
3. Who takes the closing press of a header pop-up (Request 1): the Journal for itself, or nclite for every plugin. My
   view: nclite, since every plugin's page lies under its pop-ups; the Journal's own fix is the fallback.

#### Caught beyond the brief

- **nclite has no note naming the commit to vendor.** The handover note in this repo (`7a67bfc`,
  `docs/handover/journal-revendor-page-redesign.md`) predates FE_05, and nclite's agent asked for "the Journal commit id
  once FE_05 is done". FE_05 is `2fe480a`; this run's doc fixes will be the next commit. For the orchestrator to pass on.
- Two quick presses on the header's toggle (about 100ms apart) land in Day, not back in Journal: the second press is
  read against the place before the first has been shown. Harmless, arguably kind; noted.
- After a day is picked in the header's day panel, focus ends on the page body on the stand-in (Request 2). Esc gives it
  back to the day control as it should.
- Save as PDF's range asks "from" and "to" in the same calendar with nothing on screen saying which (the words are its
  `aria-label` only). The same in the Journal's own toolbar, older than this set; small.
- `temp/` is not in `.gitignore`; my scratch folders there are removed at the end of this run.

#### Deviations from plan

- None in what was verified. My server ran from a `git archive` export with its port changed to 5194 (the dev server's
  port is fixed in `dev/server.ts`), as run 2 did for its base tree. The build gate wrote to a scratch folder and was
  compared with `dist/`.

#### Not seen

nclite's own header, pop-ups and cog (owed above); Firefox and Safari; a real touch screen or a coarse pointer; a screen
reader (spoken names read from `aria-label`); the stand-in's narrowest forms (330px, 270px: FE_05 saw them); the bot's
other colours; Save as PDF's own pages.
