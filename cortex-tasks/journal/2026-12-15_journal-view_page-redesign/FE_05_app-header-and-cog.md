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

1. [ ] The orchestrator runs `npm run sync:nclite` and commits the vendored contract. Confirm `header` is there.
2. [ ] **One list, from the place.** A pure function turns where the person is (`Place`, `src/view/place.ts`) into
   the header list, so it is tested without a host:
   - the view toggle (D12): one filled control whose word is the view on show; a press goes to the other;
   - in Day only, the day beside it: the weekday as its label and the day and month as its second part, so the app can
     stack them when room is short (D13); it opens a panel the Journal fills with its day picker
     (`src/view/day-picker.ts`), the days either side and Today;
   - Page, which opens the day picker to ask which day;
   - PDF, which opens the Save as PDF panel (`src/view/pdf.ts`), only when the host can save one.
3. [ ] **Events.** A press, a choice and an opened panel do what the toolbar's `ToolbarActions` do today; a panel's
   element is filled on `open` and forgotten on `close`. The list is set again whenever the place changes.
4. [ ] **The Journal's own options** go in the app's cog (D4): ask for the plugin's section and fill it with face,
   date place and compact days from FE_01's module.
5. [ ] **Add to chat** leaves the header (D10): turn the header's own button off, since FE_02 put it on entries and days.
6. [ ] **Both hosts.** With `host.header`, the Journal draws no toolbar row. Without it, the Journal's own toolbar
   stays exactly as FE_01 left it, cog included. One test for each.
7. [ ] **The spec.** § The view says which host member each control uses and what happens without it.

---

## Validation

- [ ] `npm test`, `npm run check`, `npm run build:plugin` clean
- [ ] On the dev page with the stand-in header, and in nclite itself: the toggle, the day, Page, PDF and the options
      all work from the app's header at 850px and at 400px, and the row never wraps
- [ ] Going from Journal to Day and back changes no height: not the header's, not the toggle's (GM, 2026-12-15). The
      same holds for the Journal's own toolbar
- [ ] On the dev page with no header given: the Journal's own toolbar, as before
- [ ] In nclite: choosing another palette and mode for the Journal's pane recolours the page with no Journal change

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
