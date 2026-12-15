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

1. [ ] **Faces.** Move the two staged files and their licence texts from this folder's `fonts/` into `src/view/fonts/`
   (check each sha256 against `fonts/PROVENANCE.md` first). Declare them in `src/view/fonts.css` as Literata is
   declared, and list them in `FONTS` (`src/manifest.ts`). Bricolage's file is its weight axis, so it serves titles
   (600) and body (400) alike. The four faces (D2): **Bricolage & Figtree** (body and labels Figtree, titles Bricolage
   600; the default, D1); **Bricolage** (everything); **Literata** (labels in the host's font); **the app's font**
   (`--host-font`). Each face carries its own small size adjustment so the four read the same size (the mock-up's `--adj`).
2. [ ] **Options.** One module reads and keeps three options through `host.store`: face, where the date sits (margin
   or over the day), compact days. Unknown or missing values answer the defaults (D1). Per P3, a cog in the Journal's
   own toolbar opens them, drawn as the PDF panel is. A change shows at once.
3. [ ] **The pane is the page** (D6). No sheet, shadow or desk: the scroll area is the page's ground, the writing a
   centred column at most 720px wide. Remove the tokens and rules that only the sheet used.
4. [ ] **Days.** A month line where the month changes (small capitals, the year only there). Each day: the date in a
   56px margin (the number 26px semibold in the date ink, the weekday small capitals centred under it, D5; today's
   weekday reads Today in the second colour), sticky while its day scrolls; a hairline under the day; 64px between
   days by default (D1). Over the day: one line (`Mon 14 Dec`, and Today), no margin. A pane under 560px always uses
   the line. A day with no page, and a broken day, keep their meaning in the new layout.
5. [ ] **Entries.** One left edge: the title, then its writing. Writing 15px by `--host-text-scale` (D1), leading 1.5
   (1.55 for Literata). A time sits at the end of its title's line, small, in the second colour; an entry with no title
   has its time at the end of its first line, centred on that line. The 62px time column goes.
6. [ ] **To-dos** (D7). The box is centred on its first line by the line's own height (the mock-up uses
   `margin-top: calc((1lh - 1em) / 2)`), never a fixed nudge. Prove it: in each face at 14, 15 and 18px the box's
   centre is within 1px of its text line's centre.
7. [ ] **Compact days.** An entry shows its title and the first two lines of its first block; a press opens it. Decide
   how a press to open differs from a press to write, and write the choice down.
8. [ ] **Phone and paper.** `phone.css` follows the new layout. A saved PDF uses the chosen face (P4); nothing else in
   `print.css` changes its look.
9. [ ] **Colours.** `tests/view/colours.test.ts` still holds every pair; add the date number on the page and anything
   new that carries text.
10. [ ] **The spec.** Bring `docs/specification/plugin.md` § The view and § The look in line, each claim held to a
    symbol and a named test (`cortex-docs`).

---

## Validation

- [ ] `npm test`, `npm run check`, `npm run build:plugin` clean; the built folder lists exactly the fonts it ships
- [ ] On the dev page (`npm run dev`), light and dark, in two palettes: each face, both date places, compact on and off,
      a pane at 850px and at 400px, side by side with the mock-up
- [ ] No request leaves the page for a font; the three options survive a reload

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
