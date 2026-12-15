# Cortex System

> **Version**: 4.2 | **Updated**: 2026-12-09

A structured kernel for AI-augmented development and project management. Designed for agents
working on their own across any project, in any agent tool.

Cortex provides routing, task management, change records and documentation workflows. Its own files
are listed in `cortex/manifest.txt`: that list, not a file's name, says what is the kernel's and
what is yours.

This file is the authoritative system reference.

---

## Architecture: one project file, a universal kernel

Two parts, and nothing else:

1. **The kernel** — universal, identical in every project: the rules, the router, the skills and
   the templates. It adapts by *reading* the project file, never by being configured with
   project specifics. Copier owns it; `cortex/manifest.txt` lists every file in it.
2. **The project file** — `AGENTS.md` at the repo root. The project's rules, switches,
   categories, handlers and the docs map. Filled at install (`/cortex-setup`), owned by the
   human from then on. Copier never overwrites it.

**Always in context:** `AGENTS.md` and the kernel rules. Small and stable.
**On demand:** `router.md` and every skill body, loaded when a skill or reflex needs them.

**The principle: declare the fence, discover the flock.** `AGENTS.md` declares the vocabulary
and the paths; the files inside them are discovered at runtime.

### How each tool reaches `AGENTS.md`

| Tool | Reaches it through |
|---|---|
| Claude Code | `CLAUDE.md`, one line: `@AGENTS.md` |
| Kiro | By itself, alongside `.kiro/steering/` |
| Codex | By itself. The file's first paragraph sends it on to the Cortex rules |
| Kilo | `kilo.json` `instructions` |

Any tool that loads only the rules is sent to `AGENTS.md` by `cortex-rules` (rule 12).

---

## Content Types

| Type | Location | Behaviour |
|------|----------|-----------|
| **Project file** | `AGENTS.md` | Loaded every turn. The project's own. |
| **Rules** (always-on) | `.kiro/steering/cortex-*.md` | Loaded every turn. Small, stable, self-contained. |
| **Skills** (on-demand) | `.kiro/skills/cortex-*/` | Name + description always available; body loads on activation. |

---

## Rules (always-in-context)

The steering files in `.kiro/steering/`, mirrored to `.agent/rules/` and `.claude/rules/`:

| Steering file | Role |
|------------------|------|
| `cortex-rules.md` | Core directives, confirmation protocol, supply-chain security |
| `cortex-change-protocol.md` | The change lifecycle: what to check before an edit, the record after it (a commit; a tracker row for an open item), what verifies a change |
| `cortex-routing.md` | Keyword triggers + pointer to `router.md § Resolution` |
| `cortex-principles.md` | Taxonomy/naming tenets |

Each is self-contained. None links out to another file.

---

## Skills (on-demand)

Under `.kiro/skills/`, each a self-contained folder with a `SKILL.md`. Only the `name` +
`description` are always available; the body loads when the skill activates.

| Skill | Role |
|-------|------|
| `cortex-route` | Explicit routing: classify an item, resolve the handler per `router.md § Resolution` |
| `cortex-docs` | Place a doc and add it to the docs map; hold every claim about code to a path and a symbol; run the doc audit that ends a task set; run or build the project's doc check |
| `cortex-architecture` | How code is organized: reuse, one job per file, one source per contract (schema → code → OpenAPI → MCP), one interface per concern, registries for dependencies, conditions and jobs, one home per sentence (words files) |
| `cortex-search` | Layered search across the tracked docs and the project |
| `cortex-write-task` | Create task files (single or multi-file) from templates |
| `cortex-task-exe` | Execute tasks: single, sequential, or parallel modes; commits checked work; runs git worktrees when the plan asks; ends each set with the doc audit |
| `cortex-research` | Deep research with methodology and source tracking |
| `cortex-task-audit` | Audit completed tasks against the task files, git history and the tracker; list tracker rows that look settled; check `AGENTS.md` still matches the project |
| `cortex-chat-board` | A local board where the user answers cards (wording, decisions, things to do, notes) in any order, with a thread on each, while the agent keeps working. With a git remote on its folder, the same board on every machine, synced by itself |
| `cortex-word-review` | Deprecated: use `cortex-chat-board`, which migrates its rounds. Removed in a later release |
| `cortex-setup` | Install or upgrade Cortex: detects fresh-vs-existing, then fills `AGENTS.md` or runs the kernel upgrade + migrations |

---

## The project file: `AGENTS.md`

| Section | Holds |
|---|---|
| Where you are, Hard rules, Read first, Start/check/test, Words, Records | The project's own instructions |
| Switches | `system_mode`, the `auto_create_*` switches, and `tracker` / `decisions` (`ask`, `on` or `off`) |
| Categories | The tagging vocabulary for tasks, docs and commits: name, scope, paths |
| Handlers | Category or intent → handler, only where the default is overridden |
| Git worktrees | How task sets make and remove worktrees |
| Docs | The docs map: which docs are tracked, what each is, who may edit it |

**Conventions** derive the rest: concern = the category name's prefix; subdomain = the folder a
file sits in; a file's category = the longest path match in § Categories.

---

## How docs are kept true

Docs are held to the code at the moment of change. Nothing sweeps them afterwards.

1. **The docs map** in `AGENTS.md` § Docs says which docs are tracked (`files`), what each other
   doc is (`kind`), and who may edit it (`edit`). A markdown file in neither is unmapped, and
   must be tracked or excluded. Kernel files are never tracked.
2. **The doc check**: a program in the project's own test suite that fails when a tracked doc
   names a path, symbol or heading that no longer exists. Cortex ships the brief for building it
   (`cortex-docs` `references/doc-check.md`), not the code, so each project builds it in its own
   language. A project without one still has step 3.
3. **The doc audit**: at the end of every task set, an agent that did not write the code reads
   every claim the change may have made false, and each false one ends fixed or owed. Its record
   is `doc-audit.md` in the task set's folder.

The check keeps references true. Only the audit keeps meaning true.

---

## Data Files

| Path | Purpose | Class |
|------|---------|-------|
| `../cortex-tasks/` | Plans and task files. | Data |
| `../cortex-tasks/TRACKER.md` | The project's open items. Made from the tracker template when the first item is. | Data |
| `../cortex-tasks/DECISIONS.jsonl` | The owner's decisions, one JSON line each, append-only. Made from the decisions template when the first one is recorded. | Data |
| `INBOX/` | Drop zone for inbound material. | Data |

---

## Router (on-demand)

`router.md` (managed) is loaded when something must be routed. It owns:
1. **`§ Resolution`** — the single canonical classify → override → default → fallback algorithm.
   Every consumer points here; none restate it.
2. **Safety routes** — deterministic (e.g. a change to `AGENTS.md` needs the owner's yes).
3. **Collaborative Resolution Protocol** — the unknown-item fallback.

Categories and handler links live in `AGENTS.md`. User-facing intents are matched by skill
descriptions, not enumerated in the router.

---

## Copier Distribution Model

| Class | Which files | Copier behaviour |
|-------|------|-----------------|
| **Managed** (kernel) | Every path in `cortex/manifest.txt` | Overwritten on every `copier update`. Read-only to consumers. |
| **Seed-once** (the project file) | `AGENTS.md` | Rendered once via `_skip_if_exists`. Never touched again. A project that already has one keeps it. |
| **Data** (runtime state) | `cortex/INBOX/`, `cortex-tasks/` (task files, the tracker, the decisions log) | Never touched. |

**The rule: if the manifest lists it, it is the system's (overwritten); otherwise it is yours.**
A file is never a kernel file because of its name: a project's own `cortex-…` skill is the
project's.

### macOS case-collision rule
Inside `cortex/`, no two files may share a stem differing only by case. macOS's
case-insensitive filesystem would silently collide them.

### The mirrors
`.kiro/` is the source. `.agent/` and `.claude/` are generated copies for tools that read those
folders, shipped by copier alongside it. Never edit a mirror.

---

## How It Works

1. Before a change, the agent reads what `AGENTS.md` names for it: the rules, and the docs map's
   `read-first` rows for the files it will touch.
2. Work happens, code and docs in the same change. The project's doc check, if it has one, runs
   with the tests.
3. The work is committed. The commit message is the record (`.kiro/steering/cortex-change-protocol.md`;
   category from `AGENTS.md` § Categories). There is no log file: git is the log.
4. A task set ends with the doc audit. Anything unresolved becomes a row in the tracker. The first
   open item creates the tracker. A row is a note, not an instruction.
5. Anything to route is resolved per `router.md § Resolution` to a skill or a linked handler.

---

## Cortex Modes

Configured via `system_mode` in `AGENTS.md` § Switches:
- **Learning Mode** — new projects. Proposes structure via collaborative resolution, waits for approval.
- **Production Mode** — strict enforcement. Rejects content that doesn't fit ("Structural Mismatch").

---

## Key Concepts

- **One project file** — `AGENTS.md`: every tool loads it, the human owns it.
- **Kernel vs project** — a universal engine and one file of project specifics.
- **Declare the fence, discover the flock** — declare vocabulary/paths; discover contents at runtime.
- **One resolution algorithm** — `router.md § Resolution`; consumers hold pointers, not copies.
- **Conventions derive structure** — concern = name prefix; subdomain = folder; category = longest path match.
- **Principles govern the taxonomy** — see `cortex-principles`; the model proposes, the human ratifies.
- **Git is the log** — a change's record is its commit message; there is no log file to keep.
- **First use creates it** — the tracker and the decisions log are switches (`ask`, `on`, `off`).
  The first open item or decision asks the owner once; a template gives the file its shape.
- **Verified where it is made** — a change is checked and audited when it lands, not swept later.
- **Method over code** — the doc check is a brief each project builds from, so it never goes stale.
- **Collaborative Resolution** — a tracker row is a recorded outcome, not a wall.

---

## File Layout

```
AGENTS.md                  # SEED-ONCE — the project file: rules, switches, categories, docs map
CLAUDE.md                  # managed — one line: @AGENTS.md
cortex/
├── readme.md              # managed — this file
├── changelog.md           # managed — version history, Synced/Migrations format
├── manifest.txt           # managed — every file copier manages
├── router.md              # managed — ON-DEMAND — dispatch mechanics + § Resolution
├── templates/             # managed — doc/handler/tracker/task templates, and the seed AGENTS.md
└── INBOX/                 # DATA — drop zone
cortex-tasks/              # DATA — plans and task files; TRACKER.md and DECISIONS.jsonl once switched on
```

---

## Bootstrap

The kernel is non-functional until `AGENTS.md` is filled. Run `/cortex-setup` to scan the
project and fill it (it detects a fresh install automatically).
