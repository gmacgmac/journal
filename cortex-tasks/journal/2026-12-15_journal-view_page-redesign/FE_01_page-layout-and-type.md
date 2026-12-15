# FE_01_page-layout-and-type: The Page: Layout, Type And Faces

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md)  
> **Plan**: [PLAN.md](./PLAN.md)

---

## Objective

Rebuild the Journal's page to the mock-up's "Proposed" layout, with four faces to choose from and the person's three
options kept between visits.

---

## Context

The mock-up (`docs/design/mockup/journal-layout.html`) is the reference for every measure below; open it, choose
"Proposed", and read its CSS under `[data-view="new"]`. Its sample entries, dials and fake header are not the product.
This task leaves the toolbar's controls as they are (FE_05 moves them) and the add controls where they are (FE_02).

---

## Inputs

- **Files to modify**: `src/view/css/root.css`, `sheet.css`, `writing.css`, `phone.css`, `print.css`, `bar.css`;
  `src/view/days.ts`, `src/view/feed.ts`, `src/view/toolbar.ts`, `src/view/journal.ts`, `src/view/views.ts`;
  `src/view/fonts.css`, `src/view/fonts/`, `src/manifest.ts` (`FONTS`); a new options module in `src/view/`;
  `src/view/words.ts` and the words file it reads; `dev/host.ts`; `tests/view/**`, `tests/manifest.test.ts`,
  `tests/build.test.ts`; `docs/specification/plugin.md` (§ The view, § The look, § The manifest)
- **Files to reference**: `docs/design/mockup/journal-layout.html`; `fonts/PROVENANCE.md` in this folder;
  `src/view/place.ts` and `src/view/pdf.ts` (how a choice is kept through `host.store`); `src/view/fonts.css`'s header
  (what nclite's font check asks of a face)
- **Skills**: `cortex-architecture`, `cortex-docs`

---

## Steps

1. [x] **Faces.** Move the two staged files and their licence texts from this folder's `fonts/` into `src/view/fonts/`
   (check each sha256 against `fonts/PROVENANCE.md` first). Declare them in `src/view/fonts.css` as Literata is
   declared, and list them in `FONTS` (`src/manifest.ts`). Bricolage's file is its weight axis, so it serves titles
   (600) and body (400) alike. The four faces (D2): **Bricolage & Figtree** (body and labels Figtree, titles Bricolage
   600; the default, D1); **Bricolage** (everything); **Literata** (labels in the host's font); **the app's font**
   (`--host-font`). Each face carries its own small size adjustment so the four read the same size (the mock-up's `--adj`).
2. [x] **Options.** One module reads and keeps three options through `host.store`: face, where the date sits (margin
   or over the day), compact days. Unknown or missing values answer the defaults (D1). Per P3, a cog in the Journal's
   own toolbar opens them, drawn as the PDF panel is. A change shows at once.
3. [x] **The pane is the page** (D6). No sheet, shadow or desk: the scroll area is the page's ground, the writing a
   centred column at most 720px wide. Remove the tokens and rules that only the sheet used.
4. [x] **Days.** A month line where the month changes (small capitals, the year only there). Each day: the date in a
   56px margin (the number 26px semibold in the date ink, the weekday small capitals centred under it, D5; today's
   weekday reads Today in the second colour), sticky while its day scrolls; a hairline under the day; 64px between
   days by default (D1). Over the day: one line (`Mon 14 Dec`, and Today), no margin. A pane under 560px always uses
   the line. A day with no page, and a broken day, keep their meaning in the new layout.
5. [x] **Entries.** One left edge: the title, then its writing. Writing 15px by `--host-text-scale` (D1), leading 1.5
   (1.55 for Literata). A time sits at the end of its title's line, small, in the second colour; an entry with no title
   has its time at the end of its first line, centred on that line. The 62px time column goes.
6. [x] **To-dos** (D7). The box is centred on its first line by the line's own height (the mock-up uses
   `margin-top: calc((1lh - 1em) / 2)`), never a fixed nudge. Prove it: in each face at 14, 15 and 18px the box's
   centre is within 1px of its text line's centre.
7. [x] **Compact days.** An entry shows its title and the first two lines of its first block; a press opens it. Decide
   how a press to open differs from a press to write, and write the choice down.
8. [x] **Phone and paper.** `phone.css` follows the new layout. A saved PDF uses the chosen face (P4); nothing else in
   `print.css` changes its look.
9. [x] **Colours.** `tests/view/colours.test.ts` still holds every pair; add the date number on the page and anything
   new that carries text.
10. [x] **The spec.** Bring `docs/specification/plugin.md` § The view and § The look in line, each claim held to a
    symbol and a named test (`cortex-docs`).

---

## Validation

- [x] `npm test`, `npm run check`, `npm run build:plugin` clean; the built folder lists exactly the fonts it ships
- [x] On the dev page (`npm run dev`), light and dark, in two palettes: each face, both date places, compact on and off,
      a pane at 850px and at 400px, side by side with the mock-up
- [x] No request leaves the page for a font; the three options survive a reload

---

## Implementation Notes

_To be completed by agent after task completion._
_Re-run? Add a `### Run N` block below the last one; never overwrite an earlier run._

**Status**: Completed  
**Completed**: 2026-12-15 21:15  

### Changes Made
- **Faces** (step 1). The two staged files and their licence texts moved to `src/view/fonts/`; each sha256 checked against
  `fonts/PROVENANCE.md` first (both matched). Declared in `src/view/fonts.css` (`journal-figtree`, weights 300 to 900, the
  whole face so no `unicode-range`; `journal-bricolage`, 200 to 800, the Latin range its source declares), listed in
  `FONTS`; the licences are `FONT_LICENCES` (`src/manifest.ts`). Read from the files' own tables: the Bricolage file is
  cut at its 14pt optical size and full width, and both files are byte for byte the ones the mock-up embeds.
- **Options** (step 2). `src/view/options.ts`: `FACES` (`figtree`, `bricolage`, `literata`, `app`), `DATE_PLACES`
  (`margin`, `over`), `DENSITIES` (`open`, `compact`), `DEFAULT_OPTIONS`, `readOptions` / `keepOptions` (the store's
  `options` key; a value missing or not on offer answers its default, each by itself), `wearOptions` (the root's
  `data-face`, `data-dates`, `data-days`, which is all the stylesheet reads), and `createOptions` (this mount's options
  and their panel, three radio groups in the panel Save as PDF uses). The toolbar's control is `[data-options]`.
- **The pane is the page** (step 3). `root.css`: the desk, sheet, time column, date size and phone divider tokens are
  gone; the page's measures are tokens (`--journal-measure`, `--journal-edge`, `--journal-rail`, `--journal-rail-gap`,
  `--journal-day-gap`, `--journal-day-pad`, `--journal-entry-gap`). `sheet.css` is written anew.
- **Days** (step 4). `dayHeading` (`days.ts`) draws a day's date both ways and names the heading with the whole date;
  `monthLine` and `layout` (`feed.ts`) lay the month lines; `drawDay` (`views.ts`) puts a day alone under its month.
  The stylesheet is written line-first; the margin is one block, `&:not([data-dates='over'])` inside
  `@container journal (min-width: 560px)`, so nothing is said twice for "chosen" and "too narrow".
- **Entries** (step 5). Blocks stay one flat list (the editor, the drafts, the drag and `patchDay` all walk it): a titled
  heading is a flex row, the time last on the title's baseline; an untitled heading floats right at the height of one
  line (`1lh`) so the writing runs round it.
- **To-dos** (step 6). `input.todo` takes its item's font and floats from the line's top by `calc((1lh - 1em) / 2)`.
- **Compact days** (step 7). `openEntry`, `markOpen` and `place` (`days.ts`); the press and Enter in `journal.ts`.
- **Phone and paper** (step 8). `phone.css` rewritten (no dividers). `print.css` changes families only; `inFace`
  (`journal.ts`) gives the element for paper the root's `data-face` and the host's font.
- **Colours** (step 9). The desk is out of `PAIRS`; added: the date ink on fresh, the second colour on field, hover and
  fresh (a time now stands inside its entry's line), and a panel's muted ink on its ground. All pass, both hosts, both modes.
- **The spec** (step 10). `docs/specification/plugin.md` § The manifest, § The view, § The look, and two entries in
  § Not covered (the place `cortex-docs` gives a claim no test holds).
- **Tests**: 321 pass (299 before). New: `tests/view/options.test.ts`, `compact.test.ts`, `type.test.ts`; added to
  `days.test.ts`, `mount.test.ts`, `pdf.test.ts`, `manifest.test.ts`; rewritten for the new layout: `touch.test.ts`,
  `colours.test.ts`, `build.test.ts` (`PARTS`). Two titles renamed because their words named the old layout.

### The choice step 7 asks for: a press to open, a press to write
On a closed entry a press, or Enter, **only opens it and writes nothing**; once it is open, a press writes there, as it
does everywhere else. So reading never starts an editor by accident, and there is one rule to learn. A box in the two
lines shown still ticks (and leaves the entry closed), and a link still opens. An entry the person's own change puts on
the page is open (they have just written it); one the bot adds is closed. A `reveal` opens the entry it points into. A
page that breaks the rules is shown whole. **Nothing closes an entry again** short of the journal being drawn again:
see Open items. Written down in `openEntry` (`src/view/days.ts`) and the spec's § The view, Compact days.

### Seen on the dev page (wide tier: `npm test`, `npm run check`, `npm run build:plugin`, then by hand)
My own dev server on 127.0.0.1:5193 (none was running; stopped by its process id after), in the app's browser pane,
with three sample days added to `dev/data/` for the look and taken out again (`dev/data/` compared equal to a copy
taken before).
- **Beside the mock-up**, same pane (848px), same words, dark violet and light warm: the lines break at the same words,
  and every measure read from both pages agrees to 0.01px: page top to month line 30, month line 24.8, day's room 32
  either side of a 1px line (65 from one day's writing to the next), number 24.69 high, 5 to the weekday, weekday 15.94,
  margin 56 and 22 to the writing, title 24.44, title to writing 2.91, block to block 8, entry to entry 18.91, a box
  14.55 square at the writing's left edge with its words 21.81 in.
- **The to-do proof** (D7): in each of the four faces at 14, 15 and 18px, the box's centre is within 0.03px of its line's
  centre (the line box). Measured against the glyphs' own box instead it is within 0.97px (worst: the app's font at
  14px): that is the browser rounding the font's ascent and descent to whole pixels, which moves the words, not the box.
- **Every combination, by script, on the real page**: light and dark, two bot colours (violet, orange), panes of 850px
  and 400px, four faces, both date places, days open and compact: 128 in all, each chosen through the panel. In each: no
  sideways scroll; the margin shown only when chosen and the pane is 560px or more; the number and the weekday's letters
  centred on the margin within 0.5px; every time ending on the writing's right edge; every box on its line; the day's
  room and the writing's size what the face and density say. No failure.
- **By eye**: each face; the date over the day; compact (two lines and an ellipsis; first press opens, second writes);
  400px and a phone-sized pane with no hover; a day with no page (both date places, in Journal and in Day); a new entry
  with and without a time; a heading and an untitled entry's time open for writing; a page that breaks the rules; the
  date staying in sight while its day scrolls; the gap marker on the line; Save as PDF's element in the chosen face.
- **Fonts**: every request stayed on the page's own origin (85 requests, none elsewhere); Literata is fetched only once
  it is chosen. **The three options survive a reload** (set in the panel, read back after a reload).
- **Not seen**: Firefox and Safari (the pane is Chromium); a real saved PDF's pages (the dev page's stand-in only); the
  page inside nclite. A drag was not performed by hand; its boxes under compact days were measured.

### Issues & Resolutions
- **The task's file list is short of what its steps need.** Four files it does not name: `src/view/icons.ts` (a cog),
  `bin/build-plugin.ts` (the two new licences), `src/view/css/drag.css` (the handle's seat) and `dev/index.html` (the
  Serif switch). None was touched; each is a request below. Two have a visible cost until they are met: the options'
  control reads **"Settings"**, a word, where P3 says a cog; and the built folder carries Figtree and Bricolage Grotesque
  **without their licence texts**.
- **A to-do's box could not be a flex item**, as the mock-up's is: a flex item per run would break words that hold bold
  or a link apart. It floats into the item's left room instead, centred by the same sum (`(1lh - 1em) / 2`).
- **The box was not tied to the words' size**: the old rule gave `input.todo` no font, so its `1em` was the browser's own
  size for an input, not the item's [INFERENCE: read from the old rule, not measured on the old page]. `font: inherit`
  makes `1em` and `1lh` the item's. This may be what D7 saw.
- **Paragraphs inside a quote kept the browser's 1em margins** (before this task too): now none, 0.55em between two.
- **A float's room pushed the next heading down 2px** (the entry gap under an untitled entry read 20.91, not 18.91):
  the room under the floated time is now the gap less the blocks' 2px, measured 18.91.
- **`--journal-serif` stays** as Literata's own stack: `drag.css`, not mine, reads it for the lifted copy's font (the
  copy's `.entries` sets its own, so the copy is in the chosen face).
- **Delete's bin sat on the time.** The corner it stands on (`placeBin`, `src/view/bar.ts`) is now where an entry's time
  ends. In a pane 808px or wider it now stands beside the corner, in the page's side margin (`.block-bin`, `bar.css`);
  narrower there is no room and it still covers the time: see Open items.
- **An entry heading's hover and focus field** hugged its words while a paragraph's reaches 8px past them. The heading's
  is now drawn behind it at the paragraph's width, its own box left as it was so the drag handle keeps its seat.

### Caught Beyond the Brief
- **Figtree ships upright only, and Bricolage Grotesque has no italic at all**: emphasis in the two first faces is the
  browser's own slant. The writing prompt ("Write…", "Title") was italic and is now upright, so the default page shows
  no slanted Figtree until someone writes emphasis.
- **Compact days has no way to close an entry**, and tells a reader of the page nothing (no word says an entry is
  closed or that Enter opens it).
- **The month line also stands over a day alone in Day**, which the mock-up hides: in Day the date in the margin names
  neither month nor year, and the toolbar's day reads "Today" on today, so the year would be nowhere on the page.
- **List items sit tight**, as the mock-up's do: the page's 0.15em between items is gone.
- **A black and white PDF now carries the host's font** (`inFace`), so its times, and the whole page under "the app's
  font", are in the app's face and not the system's.
- **Docs outside my three sections that the change touches**: `docs/specification/plugin-patterns.md` § Fonts names
  Literata alone; `plugin.md` § The folder lists no `view/fonts/` row and § The look's opening says the built sheet has
  "no `@font-face`" while `shipFonts` puts the faces' rules at its top (both older than this task). Comments in files not
  mine still speak of a sheet of paper and of times in the margin (`src/view/draw.ts`, `specs.ts`, `drag.ts`, `drag.css`).
- **The mock-up's titles use a static Bricolage SemiBold file; the product uses the weight axis at 600** (as step 1
  says). Both are the 14pt cut; side by side at 848px they wrap and measure the same.

### Deviations from Plan
- None in what was built. One thing P3 names is not yet as written: the options' control is the word "Settings", not a
  cog, until `src/view/icons.ts` has one (request below).

### Requests (files this task does not own)
1. `bin/build-plugin.ts` (`shipFonts`): copy every family's licence, `[...FONTS, ...FONT_LICENCES]` from
   `src/manifest.ts`, not `OFL-literata.txt` alone. Then `tests/build.test.ts`: add `view/fonts/OFL-bricolage-grotesque.txt`
   and `view/fonts/OFL-figtree.txt` to `PARTS` and check each `FONT_LICENCES` file in "ships its own faces…"; and
   `docs/specification/plugin.md` § The look, Type: "with `OFL-literata.txt`" becomes "with each family's licence".
   **Blocking** for shipping the folder: the OFL asks that its text goes wherever the fonts go.
2. `src/view/icons.ts`: a `cog` in `ICONS` (the mock-up's cog button holds a drawing). Then `createToolbar`
   (`src/view/toolbar.ts`) draws `icon('cog')` in place of `journal.view.options.short`, which leaves `words.json`.
   **Blocking** for P3's cog.
3. `src/view/css/drag.css` (`.drag-handle`): seat it inside the 22px between date and writing (`left: -24px; width:
   18px`; it is `-30px` and `22px`, so its hover field reaches 8px into the date's margin), and set `.drag-ghost`'s font
   from `--journal-face`. Non-blocking.
4. `dev/index.html`: the Serif switch reads "Literata (now)" and shows only while Literata is the font chosen: relabel
   it or take it out with its lines in `dress()` (`dev/host.ts`); a 400px width beside 420px would serve VERIFY_01.
   Non-blocking.
5. `docs/specification/plugin-patterns.md` § Fonts and `docs/specification/plugin.md` § The folder: the doc claims
   listed under Caught Beyond the Brief. Non-blocking: the set's doc audit.

### Open items (for GM)
- **Delete's bin under 808px** covers a time while its heading, a new timed entry, or the first paragraph under a timed
  title is written. Options: a smaller bin on the ring's corner; Delete in the writing bar; leave it.
- **Closing an entry under compact days**, and saying its state to a reader of the page. Options: a small open/close
  button at the end of the entry's line, where FE_02 adds its marks; Esc closes; leave it.
- **An italic for Figtree**: stage Figtree's italic file (OFL, about 30 KB, with its provenance) or accept the slant.
- **The month line in Day**: kept for the year's sake; the mock-up hides it.
