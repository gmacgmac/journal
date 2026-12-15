---
task_name: Page Redesign, Header Controls And Stored Entry Ids
created: 2026-12-15
completed:           # Set when ALL tasks reach Completed
status: in-progress  # planned | in-progress | completed | deferred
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
| 2 | FE_02 | 2 | strong | no | Interaction designer for writing tools — a control appears where the hand already is, takes no room when idle, and works the same from the keyboard and on a phone. | [Adding and editing in place](./FE_02_adding-and-editing-in-place.md) | Pending | |
| 3 | FMT_03 | 3 | strong | no | File-format engineer — a person's file stays theirs: readable anywhere, valid without the app, and never rewritten behind their back. | [Stored entry ids](./FMT_03_stored-entry-ids.md) | Pending | |
| 4 | API_04 | 4 | strong | no | Tool designer for AI agents — an agent working from memory must succeed on the first call, and a refusal must say what to do next. | [Entry-level tools](./API_04_entry-level-tools.md) | Pending | |
| 5 | FE_05 | 5 | strong | no | Plugin engineer on a host contract — use what the host gives, exactly as documented, and keep working on a host that gives less. | [The app's header and cog](./FE_05_app-header-and-cog.md) | Blocked | Waits on nclite's `2026-12-15_botvolt-app_plugin-pane-header-and-appearance` and a re-vendor |
| 6 | VERIFY_01 | 6 | strong | no | A person who keeps a daily journal in the best writing apps — expects to open it, read back a week, add a line and tick a box without thinking about the tool. | [Final verification](./VERIFY_01_page-and-tools.md) | Pending | |

**Status Values**: `Pending` | `In Progress` | `Completed` | `Blocked` | `Deferred`

**Wave**: execution order, assigned by the planner. Same number = safe to run in parallel.
Waves run in ascending order; a wave completes before the next starts. All-distinct numbers
= fully sequential. The orchestrator reads waves from this column only — it does not read task
files to schedule. FMT_03 and API_04 do not depend on FE_01 or FE_02; the order only keeps one writer in the tree.
VERIFY_01 may run once FE_01 to API_04 are done, and again after FE_05.

**Own worktree**: `no` for every task: the set is sequential.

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
| FE_01-R1 | FE_01 | `bin/build-plugin.ts` (`shipFonts`), `tests/build.test.ts`, `docs/specification/plugin.md` § The look — ship the two new faces' OFL texts in the built folder; blocking | FE_02 (files granted by the planner) | Open |
| FE_01-R2 | FE_01 | `src/view/icons.ts`, `src/view/toolbar.ts`, `words/words.json` — a cog icon for the options control in place of the word; blocking | FE_02 | Open |
| FE_01-R3 | FE_01 | `src/view/css/drag.css` — seat the drag handle in the 22px gutter; the lifted copy in the chosen face | FE_02 | Open |
| FE_01-R4 | FE_01 | `dev/index.html` — the Serif switch no longer fits; add a 400px width | FE_02 (file granted by the planner) | Open |
| FE_01-R5 | FE_01 | `docs/specification/plugin-patterns.md` § Fonts names Literata alone | VERIFY_01 (doc audit) | Open |
| FE_01-R6 | FE_01 | `docs/specification/plugin.md` § The folder has no `view/fonts/` row; § The look's opening says the sheet has no `@font-face` | VERIFY_01 (doc audit) | Open |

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
_Status:_ Pending  
_Notes:_ 

---

### FMT_03: Stored entry ids
_Status:_ Pending  
_Notes:_ 

---

### API_04: Entry-level tools
_Status:_ Pending  
_Notes:_ 

---

### FE_05: The app's header and cog
_Status:_ Blocked  
_Notes:_ 

---

### VERIFY_01: Final Verification
_Status:_ Pending  
_Notes:_ 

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
