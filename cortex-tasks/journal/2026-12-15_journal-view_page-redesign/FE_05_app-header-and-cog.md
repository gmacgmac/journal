# FE_05_app-header-and-cog: The App's Header And Cog

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md)  
> **Plan**: [PLAN.md](./PLAN.md)

---

## Objective

Hand the Journal's controls and its own options to the app's header where the host offers one, and keep the Journal's
own toolbar where it does not.

---

## Context

**Blocked until** nclite's task `cortex-tasks/botvolt/2026-12-15_botvolt-app_plugin-pane-header-and-appearance.md`
(in nclite's repo) has landed and `npm run sync:nclite` has brought its contract here. The names below are that task's
sketch (`PluginHost.header`, `HeaderSpec`, `HeaderEvent`, `HEADER_OPTIONS_ID`); build to the names that landed, read
from `src/vendor/plugin-host/plugin-host.ts` and that task's notes, never from this file.

Colours and light or dark per pane are the app's (D14): the Journal already follows `--host-*` and
`--host-color-scheme`, so it builds nothing for them.

**Read FE_01's and FE_02's notes in TASK-STATUS.md before starting.**

**Unblocked (planner, 2026-12-16).** nclite's header landed on its `main`; the contract is synced here at nclite
`087dec8c7` (commit `1d45f33`), and step 1 is done. Before building, read in nclite's checkout (`/Users/dev/AI/nclite`,
read only, never edited): `docs/plugins.md` § Panes (how the header behaves) and the `/patterns` entries "Pane header
controls" and "Pane settings" (how it looks: `app/src/routes/patterns/pattern-index-plugins.ts`, `PluginHeaderDemos.svelte`). What nclite told us:
- The app's themed dropdown is not offered to plugins yet: the Journal draws its own options menus inside the cog's
  section (the `HEADER_OPTIONS_ID` panel), in the pane's `--host-*` colours. FE_01's cog pop-up is the model.
- The stand-in header on the dev page follows nclite's behaviour as § Panes describes it: one row, one height, icons
  alone when room is short. It is a stand-in, not a copy of nclite's component.
- **In nclite itself** is checked by nclite's agent after it vendors the Journal again, not here: this task proves every
  Validation line on the dev page, and leaves the nclite lines to that re-vendor.

---

## Inputs

- **Files to modify**: `src/view/toolbar.ts`, `src/view/journal.ts`, `src/view/views.ts`, `src/view/pdf.ts`,
  `src/view/day-picker.ts`, a new module for the header list in `src/view/`; `src/view/css/bar.css`, `root.css`;
  `words/words.json`; `dev/host.ts` (a stand-in header, so the dev page shows both cases); `tests/view/**`;
  `docs/specification/plugin.md` (§ The view, § The copies of nclite's files)
- **Files to reference**: `src/vendor/plugin-host/plugin-host.ts` (after the sync); the mock-up's header row and cog
- **Shared artifacts to reuse**: FE_01's options module. Import; do not re-create.
- **Skills**: `cortex-architecture`, `cortex-docs`

---

## Steps

1. [x] The orchestrator runs `npm run sync:nclite` and commits the vendored contract. Confirm `header` is there.
2. [x] **One list, from the place.** A pure function turns where the person is (`Place`, `src/view/place.ts`) into
   the header list, so it is tested without a host:
   - the view toggle (D12): one filled control whose word is the view on show; a press goes to the other;
   - in Day only, the day beside it: the weekday as its label and the day and month as its second part, so the app can
     stack them when room is short (D13); it opens a panel the Journal fills with its day picker
     (`src/view/day-picker.ts`), the days either side and Today;
   - Page, which opens the day picker to ask which day;
   - PDF, which opens the Save as PDF panel (`src/view/pdf.ts`), only when the host can save one.
3. [x] **Events.** A press, a choice and an opened panel do what the toolbar's `ToolbarActions` do today; a panel's
   element is filled on `open` and forgotten on `close`. The list is set again whenever the place changes.
4. [x] **The Journal's own options** go in the app's cog (D4): ask for the plugin's section and fill it with face,
   date place and compact days from FE_01's module.
5. [x] **Add to chat** leaves the header (D10): turn the header's own button off, since FE_02 put it on entries and days.
6. [x] **Both hosts.** With `host.header`, the Journal draws no toolbar row. Without it, the Journal's own toolbar
   stays exactly as FE_01 left it, cog included. One test for each.
7. [x] **The spec.** § The view says which host member each control uses and what happens without it.

---

## Validation

- [x] `npm test`, `npm run check`, `npm run build:plugin` clean
- [x] (dev page; nclite's at its re-vendor) On the dev page with the stand-in header, and in nclite itself: the toggle, the day, Page, PDF and the options
      all work from the app's header at 850px and at 400px, and the row never wraps
- [x] (dev page) Going from Journal to Day and back changes no height: not the header's, not the toggle's (GM, 2026-12-15). The
      same holds for the Journal's own toolbar
- [x] On the dev page with no header given: the Journal's own toolbar, as before
- [ ] (nclite's, at its re-vendor) In nclite: choosing another palette and mode for the Journal's pane recolours the page with no Journal change

---

## Implementation Notes

_To be completed by agent after task completion._
_Re-run? Add a `### Run N` block below the last one; never overwrite an earlier run._

**Status**: Completed  
**Completed**: 2026-12-16 23:59  

Built against nclite's contract as synced at `087dec8c7` (commit `1d45f33`); nclite's `main` (`91a997b5a`) has no change
to `shared/plugin-host.ts` or `docs/plugins.md` since. Steps 2 to 7 done; step 1 was the orchestrator's.

### Changes Made
- **`src/view/header.ts`** (new): `headerSpecOf(place, today, { pdf, saving })`, pure, made from the toolbar's
  `controlsOf`, so both hosts offer one list: `view` (button, `primary`, group `view`, label the view shown), `day` (Day
  only; panel, group `view`, label the weekday or Today, `detail` the day and month), `page` (panel), `pdf` (panel, only
  with `savePdf`, `disabled` while saving); `addToChat: false` (D10); `options: true`. Icons are the Journal's own as
  path data (`iconPath`). `createHeader(header, actions, live)` sets the list at once and on every `show`/`saving`, never
  once `live.on` is false; maps `press view` to the toggle and `open` of `day`, `page`, `pdf`, `:options` to the
  toolbar's own `ToolbarActions`, with a `Slot` (`{ root, close }`) in place of an anchor; on `close` it empties and
  forgets the element; `dispose` removes its listener (called by `unmount`).
- **`src/view/day-picker.ts`**: every panel opens `at` an anchor (the Journal's own popover, as before) or a `Slot`
  (`At`, `isSlot`). `fill` puts the content in `div.journal.journal-panel > div.journal-inset` in the slot, so the sheet
  (all under `.journal`) reaches it in the app's pop-up. A slot is never toggled; a close the view asks for waits a
  microtask and shuts the pop-up only if nothing filled the slot meanwhile, so Day's steps and a PDF range's two days
  stay in one pop-up (proved by a mutation: closing at once fails two header tests).
- **`src/view/journal.ts`**: one `ToolbarActions`; `createHeader` where `host.header` is given, else `createToolbar`;
  `views` and Save as PDF's `busy` talk to `Controls` (`show`, `saving`). **`src/view/draw.ts`**: no `.journal-tools`
  row when there is no toolbar. **`src/view/views.ts`**: `controls` in place of `toolbar`. **`src/view/toolbar.ts`**:
  `Controls`, `other`, `pageAsk` exported; actions take `At`. **`src/view/pdf.ts`**, **`src/view/options.ts`**: `open(at)`.
- **`src/view/css/root.css`**: `&.journal-panel` (no height, no size container, the panel's font and ink) and
  `.journal-inset` button resets and ring, the Journal's own copy of what `.dp-popover` gives; Day's steps rule reaches
  `.journal-inset` too.
- **`src/view/icons.ts`**: `iconPath` (an icon drawn by paths alone, as one string), typed so an icon with a `rect` cannot
  be asked for.
- **API_04-R2** (`src/view/move.ts`): `moveEditOf` names the entry and `before` by each heading's key; a new test in
  `tests/view/move.test.ts` uses stored ids that differ from the keys (fails with the old code).
- **FE_02-R4, API_04-R4** (`dev/host.ts`, `dev/dev.css`, `dev/index.html`): the Serif switch and its code gone; the 400px
  width (and a new 850px one) in `dev.css`; a chip is logged with its kind. A Header switch (the Journal's toolbar, or the
  app's, stood in for) reloads the page, since the view reads `host.header` as it mounts.
- **`dev/header.ts`** (new): the stand-in header, by § Panes' behaviour: one row, 44px, controls 30px; name, items
  (groups joined, `primary` tinted), a divider, Add to chat unless `addToChat: false`, the cog (a stand-in for the pane's
  settings, then the plugin's part when `options`); short of room, icons drop their words last first, then a detail
  stacks; pop-ups under their control, one at a time, Esc / outside / second press / the view's `close`; `set` coalesced
  per microtask; every event logged.
- **Tests**: `tests/view/header.test.ts` (12: the list in each place and within `HEADER_LIMITS`; with a header: no toolbar
  row, the toggle, Day's panel stepping and picking, Page, PDF with a range, the options in the cog, nothing after
  unmount; with none: the toolbar as before). `tests/view/fake-host.ts`: `fakeHeader()`. `tests/view/build.test.ts`: the
  fixed-id check now looks for element ids only (the header's item ids are the plugin's keys for the app).
- **Docs**: `docs/specification/plugin.md` § The view (The app's header, with its item table and test titles; the
  toolbar, Day, options and Asking for a day paragraphs; the host table's `header` row; `pageChip`), § The copies of
  nclite's files (optional members are looked for as the view mounts), § Words, § Not covered; `README.md`'s dev line.
- **Not changed**: `skill/SKILL.md`, the tools, the manifest and `words/words.json`. Nothing the bot sees changed, so
  nclite's Haiku scenarios need no rerun for this task. `src/view/css/bar.css` needed nothing.

### Issues & Resolutions
- `npm test` failed once on `tests/view/build.test.ts` "names no fixed id": its regex read the header items' `id: 'view'`
  as element ids. Narrowed to element ids, with the header's ids named as the exception (see Deviations).

### Validation
- `npm test` 444 of 444 (was 431), `npm run check`, `npm run build:plugin`: clean.
- **Dev page, stand-in header** (my own server on port 5194 over a copy of `dev/data/`; the user's 5193 untouched; `dev/data/`
  diffed before and after: unchanged): at 850px and 400px, light and dark, the toggle, Day's panel (a step kept it open
  and moved it under the new day; a pick closed it), Page (a pick opened a new entry; Esc left it unsaved), PDF (its
  panel; Days from… to… asked in the same pop-up) and the cog's Journal part (Literata worn at once; Esc closed it, focus
  back on the cog) all worked from the header. The row never wrapped. Header 44px and toggle 30px in Journal and in Day at
  850 and 400 (also 330 and 270px: words went, then Day's detail stacked, same heights).
- **Dev page, no header**: the Journal's own toolbar as before: 49px row, 32px toggle in Journal and Day at 400px; cog,
  Page and Day's panel by its own popover.
- **In nclite**: not checked here (the planner's note): nclite's re-vendor proves the lines "in nclite itself" and the
  palette and mode line.

### Caught Beyond the Brief
1. **A header control has one name for eyes and ears.** `HeaderItemBase.label` is its words, its spoken name and its
   tooltip. So in the app's header the toggle is heard "Journal" or "Day", where the Journal's own toolbar says "Journal,
   switch to Day" (`journal.view.views.switch`); Page and PDF are heard "Page" and "PDF", not "Add a page" and "Save as
   PDF…". Not blocking. For nclite: an optional spoken name on `HeaderItemBase` would close it.
2. **The toggle's width follows its word** ("Journal" about 88px, "Day" about 66px in the stand-in), so in the app's header
   the controls after it move a little between Journal and Day; heights do not. The Journal's own toolbar has the same
   trait. Not asked by D13 (heights); for GM if it matters.
3. nclite's `/patterns` demo draws the day as a `menu` of days; this task builds it as a `panel` with Day's panel (steps
   and the calendar), as step 2 and D12 say.

### Deviations from Plan
- **Files beyond the task's list**, each needed by a step: `src/view/icons.ts` (`iconPath`, the header's icons from the one
  icon set), `src/view/draw.ts` (no toolbar row with a header), `src/view/options.ts` (its `open` takes a slot; FE_01's
  module reused, not re-created), `dev/index.html` (the Header and 850px switches; FE_02-R4's Serif switch lived there),
  `dev/header.ts` (the stand-in, its own module rather than in `host.ts`), `README.md` (its dev line named the Serif
  switch), `tests/view/build.test.ts` (in `tests/view/**`). No words added.
- **`tests/view/build.test.ts` "names no fixed id"** is now "names no fixed element id (a build rule, read from the
  output)": the header items' ids are allowed by name, any other `id: '…'` still fails. A source check, as rule 18
  allows for a build rule, and now says so in its name.
- The stand-in header has no More list (nclite's last step when icons and stacking are not enough): it overflows hidden
  at that point. It is a stand-in, as the planner's note says.
