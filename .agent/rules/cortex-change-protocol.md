> **Version**: 2.1 | **Updated**: 2026-12-08

One change lifecycle: gates **before** you edit, a record **after** you edit.

## Before editing

| Path | Do this first |
|------|---------------|
| A file listed in `cortex/manifest.txt` (managed: copier-owned) | **Don't.** Overwritten or conflict-marked on the next update. Wrong or missing something? Report upstream, don't patch. One exception: `cortex-setup` may put `CLAUDE.md` back to its one shipped line. (Template-repo context only: edit → bump `Version`.) |
| `AGENTS.md` | The owner's yes first: ask. Nobody to ask → a tracker row. After the edit, confirm no section now contradicts another |
| Any other doc | Find its mode in `AGENTS.md` § Docs and obey `edit`. Then `/cortex-docs`: its template and naming (kebab-case, 3–4 words), and the claims the change made untrue |
| A code file | Read what the map's `read-first` names for it |
| Anything else | Edit freely |

- **A kernel file is one the manifest lists**, never one that merely has a `cortex-` name: a
  project's own skill or rule is the project's. The `.agent/` and `.claude/` copies of kernel
  files are mirrors: never edit them.
- **No snapshots, no archive folder.** Git is the history. Retiring a file means deleting it;
  the commit says what was retired and why.

## Trivial changes

Decide before you start: does the change need a task file?

**Trivial** = one area (one category, one surface) · no contract change (API, schema, shared
type, public interface) · no decision for the user. All three hold → **no task file**. Any one
fails → plan it in a task (`cortex-write-task`).

Trivial still needs:
- the docs settled before the commit: run the project's doc check if `AGENTS.md` § Docs names
  one, and read the tracked docs that cite what you changed (`cortex-docs` § Small work);
- a commit, once the change is verified. Stage the changed files by name. Several trivial
  changes may share one commit; its message names each.

## After editing — the record

There is no log file. **Git is the log, and the task file is the detail.**

| What landed | Its record |
|---|---|
| A task, or a task set | The task file: its status and notes. Plus the commits `cortex-task-exe` § Commits makes |
| Any other change | Its commit: `[category] What changed, and why` |
| Something left open | A tracker row (§ Open items) |
| A decision the owner made | A line in the decisions log (§ Decisions) |
| Exploratory work with no outcome | Nothing |

- **Category**: from `AGENTS.md` § Categories; the most impactful if several apply. Files that
  match no category (`AGENTS.md`, the tracker) → no tag, just the message.
- **Anchors**: name `file.ext` and the **symbol** (`functionName`, a heading), never a line
  number. **Say why**: the diff already shows what.
- **Not committing yet** (the user said so, or the plan says `Commits: none`): the change has no
  record yet. Say so in your report, and list what is uncommitted.
- **Sub-agents never commit.** Their record is their task notes and their return block.

```
[be-express-api] Fix polling timeout in startPoll (src/api/polling.js): 5s was too short for cold starts
```

## Open items — the tracker

The tracker is the project's list of open items: a problem found in passing, a deferred item, a
question nobody was there to answer. With the owner present, ask first: a question answered on
the spot needs no row.

- **Add a row** to the tracker `AGENTS.md` § Records names, shaped like the rows already there,
  with enough in it to be understood without this conversation. Tell the user you added it.
  No tracker yet → make it from `cortex/templates/tracker-template.md`.
- **Remove a row** when it is done or dropped. The commit that closes it names the row's ID.
  An answer that is a decision is recorded as § Decisions says.
- **The `tracker` switch** (`AGENTS.md` § Switches): `ask` → ask the owner once and write their
  answer into the switch; nobody to ask → act as `on`. `off` → wherever a rule says "a tracker
  row", put the item in the task notes (the commit message if there is no task) and in your report.
- **A sub-agent** reports the item in its return block; the orchestrator adds the row.

## Decisions — the decisions log

The log keeps the owner's decisions, so a later agent does not re-open them. A **decision** is a
choice between real alternatives that the owner made or approved. Not one: a routine edit, or a
choice you made alone inside a task (that goes in the task's notes).

- **Add one line** per decision, in the change that acts on it, to the log `AGENTS.md`
  § Records names: a JSON object with the same fields as the line above it, and the next id.
  No log yet → make it as `cortex/templates/decisions-template.md` says.
- **Never edit or remove a line**, and never reuse an id. A decision that changes is a new line
  that names the one it replaces. Anywhere else, cite a decision by its id.
- **Search the log before proposing a change of direction**: the question may be settled.
- **The `decisions` switch**: `ask` → ask the owner once and write their answer into the switch;
  nobody to ask → act as `off`. `off` → the decision lives in the commit message.
- **A sub-agent** never writes the log. It reports the question.

## What verifies a change

Nothing sweeps the history afterwards. A change is verified where it is made:

- **References** (a path, a symbol, a heading a doc names): the project's doc check, when
  `AGENTS.md` § Docs names one, at every commit.
- **Meaning** (whether the sentence is still true): the doc audit at the close of each task set,
  by an agent that did not write the code (`cortex-docs` § The doc audit). Smaller work gets the
  smaller read in `cortex-docs` § Small work.
- **A category's own handler**, if `AGENTS.md` § Handlers links one (`router.md` § Resolution).

> **Source of truth**: `router.md` (resolution) · `AGENTS.md` (switches, categories, handlers,
> docs map) · `cortex/manifest.txt` (kernel files).
