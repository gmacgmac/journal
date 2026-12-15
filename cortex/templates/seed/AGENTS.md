# Project instructions

<!-- INSTALL: run /cortex-setup to fill this file. Delete each INSTALL comment as its section is filled. -->

This is the project's one root file: its rules, where each source of truth lives, what to read
first, and the docs map. Every agent tool loads it. If it is the only file your tool loads, read
every file in `.agent/rules/` at the start of a session.

**Code is the source of truth.** A doc that disagrees with the code is wrong: fix the doc, or
change the code with its test. If this file and a doc disagree on a **rule**, stop and ask.

## Where you are

<!-- INSTALL: one line per top-level folder: what it is -->

## Hard rules

<!-- INSTALL: the project's own rules (dependencies, code, tests, protected files). Leave empty if none. -->

## Before you do these, read this first

For work no file path names. Path-based reading lives in the docs map (`read-first`).

| If you are about to… | Read first |
|---|---|

## Start, check and test

<!-- INSTALL: how to run the project and how to test it -->

## Words

Each word means one thing.

<!-- INSTALL: - **term**: its one meaning, and the code name that holds it -->

## Records

- Git history: what landed. The commit message is the record of a change.
- `cortex-tasks/`: plans and task files. Live while the work runs; once a task or set is
  completed it is history, true as of its date, and never rewritten.
- `cortex-tasks/TRACKER.md`: the project's open items. Made from
  `cortex/templates/tracker-template.md` the first time one is needed (switch: `tracker`).
- `cortex-tasks/DECISIONS.jsonl`: the owner's decisions, one line each, append-only. Made as
  `cortex/templates/decisions-template.md` says, the first time one is recorded (switch:
  `decisions`).

<!-- INSTALL: if the project already keeps its own tracker or decisions log, point these lines at them -->

## Switches

```yaml
system_mode: learning        # learning | production
auto_create_folders: true    # learning mode only (requires approval)
auto_create_categories: true # learning mode only (requires approval)
tracker: ask                 # ask | on | off — open items go to the tracker
decisions: ask               # ask | on | off — the owner's decisions go to the decisions log
```

`learning`: a new folder or category is proposed to the owner and waits for their yes; nobody
to ask → a tracker row. `production`: content that does not fit is refused
("Structural Mismatch") and raised the same way.

`tracker`, `decisions`: `ask` → the first time one is needed, ask the owner once and write
their answer here as `on` or `off`. `on` → use it; make the file from its template if it is
missing. `off` → never write one.

## Categories

Every task and every doc is tagged with one category; so is a commit made outside a task, when
its files match one. A file's category is the longest path match below. Its concern (the task folder) is the name before the first `-`; its subdomain is the
folder it sits in. Name a category for the durable domain, never today's implementation.

| Category | Scope | Paths |
|---|---|---|

<!-- INSTALL: one row per project domain: `{project}-{domain}` | 3 to 5 words | `path/` -->

## Handlers

The default for every category is the doc check and the doc audit (`cortex-docs`). Add a row
only to override it.

| Intent or category | Handler |
|---|---|

## Git worktrees

Used only when a task set gives a task its own worktree. Empty values mean the defaults of the
`cortex-task-exe` skill.

```yaml
git_worktrees:
  create_command:        # called with the worktree name and the start commit; prints the path
  remove_command:        # called with the worktree name
  per_task_resources:    # what parallel tasks must not share, e.g. a test port per task
```

## Docs

- Before you edit a doc, find its mode in the map below and obey `edit`.
- Before you change a file, read what `read-first` names for it.
- A new doc joins the map in the same change: under `files`, or under a rule that excludes it.
- A tracked doc cites code by path and symbol, never a line number (`cortex-docs`).
- If `check` names a command, run it before you commit. If it is empty, the project has no doc
  check yet: the `cortex-docs` skill covers offering one. Never build it unasked.
- Every task set closes with the doc audit, run by an agent that did not write the code
  (`cortex-docs`). A standalone task or a trivial change gets its smaller read.

```yaml
docs:
  # A doc is TRACKED (held to the code) when its kind is `current` or `status`.
  # `files` makes a doc current. A rule overrides `files`: the LAST matching rule decides, and a
  # key it leaves out takes its default (kind: current, edit: free).
  #   kind: current (describes the code now) · status (a live list of open items) · generated (a program writes it)
  #         · history (true as of its date: never checked or rewritten) · not-docs (not documentation of this code)
  #   edit: free · append-only (new lines at the end only) · protected (the owner's yes first)
  #         · upstream (owned elsewhere: report it, never edit)
  # A markdown file that matches neither `files` nor a rule is UNMAPPED: add it to `files` or give it a rule.
  # Files listed in cortex/manifest.txt are the Cortex kernel: never tracked, never edited. No rule needed.
  # Optional key `external`: other codebases' folders; a path a doc cites under one is never resolved.
  check:             # the project's doc check command, once built. Empty: none yet.
  known-problems:    # the path of the known-problems list, once the check is adopted. Empty: none.
  files: ["README.md"]   # INSTALL: the files and folders whose docs are tracked, e.g. "docs/**/*.md"
  rules:
    # History: true as of its date
    - { path: "cortex-tasks/**", kind: history }
    # The list of open items, and the decisions log (each file is made on first use)
    - { path: "cortex-tasks/TRACKER.md", kind: status }
    - { path: "cortex-tasks/DECISIONS.jsonl", kind: history, edit: append-only }
    # Not documentation of this code
    - { path: "cortex/INBOX/**", kind: not-docs }
    # The owner's yes first
    - { path: "AGENTS.md", edit: protected }
    # INSTALL: the project's own exceptions, e.g. - { path: "vendor/**", kind: not-docs }
  # Before changing a file that matches `path`, read each of `read` (a file, or a file § heading).
  read-first: []
```
