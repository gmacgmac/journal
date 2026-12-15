---
name: cortex-docs
description: "Write, file and keep documentation true: place a doc and add it to the docs map in AGENTS.md, hold every claim about code to a path and a symbol, run the doc audit that ends a task set, and run or build the project's doc check. Use when creating, updating or retiring a doc, when a code change may have made a doc claim untrue, for 'check for doc drift', 'verify this change' or 'audit the docs', or to build a doc check for this project."
---

# Docs

> **Version**: 3.1 | **Updated**: 2026-12-08

Three jobs: put a doc in the right place, keep what it says true, and audit the docs when work
ends. Docs are held to the code at the moment of change, never by a sweep afterwards.

**What holds a doc, honestly:**

| Layer | Catches | Done by |
|---|---|---|
| The doc check | A reference that no longer resolves: a path, a symbol, a heading, a test title | A program in the project's test suite (§ The doc check). Not every project has one yet |
| The doc audit | A sentence that still reads well but is no longer true: a count, "only X does this", "held by Y" | An agent that did not write the code, reading (§ The doc audit) |

The check keeps **references** true. Only the audit keeps **meaning** true. Never claim the
tests keep the docs true.

**Docs come from task files.** Doc work is planned in a task (`cortex-write-task`), so the
reasoning is recorded with it. A trivial doc edit (`cortex-change-protocol` § Trivial changes)
needs no task, but still follows this skill.

## The map

The docs map is the `docs:` yaml block in `AGENTS.md` § Docs. It is the one list of which docs
are tracked, what each is, and who may edit it. Full format: `references/doc-map.md`.

- **Tracked** = its kind is `current` or `status`. `files` makes a doc `current`; a rule can
  override that, or make a doc outside `files` tracked. Only tracked docs are held to the code.
- **`kind`** says what a doc is: `current` · `status` · `generated` · `history` · `not-docs`.
- **`edit`** says who may change it: `free` · `append-only` · `protected` · `upstream`.
- **Kernel files** (`cortex/manifest.txt`) are never tracked and never edited.
- **Unmapped** = a markdown file in no `files` glob, no rule and not in the manifest. It must be
  added to `files` or given a rule. Finding one is a defect to fix, not a detail to skip.

Before editing any doc, find its mode and obey it: `protected` needs the owner's yes;
`generated` means change the program; `history` means write a new entry, never rewrite;
`upstream` means report it to the owner; `append-only` means add at the end.

## Place a doc

**Classify.** Pick the category from `AGENTS.md` § Categories. No category fits → learning mode:
propose one to the owner (nobody to ask: a tracker row); production mode: refuse
it ("Structural Mismatch") and add a tracker row. Tasks are not filed here: use `cortex-write-task`.

**Locate.** Search for an existing doc first (`cortex-search`, layers 1 to 3). Prefer updating a
doc over adding one.

**Create.**
1. Template from `cortex/templates/`: `generic-document.md` (default; use its **Mechanism** block
   for a doc that says how something works), `handler.md` (a routine the router dispatches to),
   `tracker-template.md` (a list of open items).
2. Match the format of the docs beside it. Name the file kebab-case. If the docs here use
   frontmatter, fill it (category, last_updated, status, scope, keywords).
3. **Add it to the map in the same change.** Inside a tracked folder it is tracked already. In
   a new place: add the path to `files`, or add a rule that says what it is (`history`,
   `not-docs`, …). `AGENTS.md` is the owner's file: propose the line and wait for the yes; nobody
   to ask → add a tracker row. Never leave a doc unmapped.
4. Hold every claim about code per § Keep it true.

**Update: audit first.**
1. List every claim the change made untrue, in this doc and in any tracked doc that cites the
   same symbols (search for them, or ask the doc check which claims cite the changed files).
2. For each claim: fix it and cite its symbol; add the smallest test that would fail if it
   drifted; or delete it. Deleting a claim is a valid fix.
3. Apply the edit. No pre-edit snapshot: git is the history. If the file uses frontmatter,
   update `last_updated`.

**Retire.** Delete the doc. The commit says what was retired and why, and git keeps it. Repoint
or remove every reference to the old path, and its line in `files` if it had one of its own.

## Keep it true

Full method: `references/doc-truth.md`. The non-negotiables:

- **A doc cites a path and a symbol, never a line number**: `` `symbolName` (`path/to/file.ext`) ``.
  A line number moves on the next edit.
- **A value sits beside its constant**, in the code's own unit: `` `MAX_RETRIES` (5) ``. Never a
  bare number.
- **A number comes from a named test or result, or is not written.** No counts, pass totals,
  progress or "what has landed" in a durable doc: state lives in the tracker and the git history.
- **Decisions and tracker rows are cited by id**, never quoted: their text changes.
- **An example uses a placeholder** (`<file>`, `ADR-xxxx`) or a fenced block. Anything else reads
  as a real reference and must resolve.
- **A file outside this repo is written with where it lives** (`~/…`, `$HOME/…`, a web address).
  A bare file name means a file of this repo.
- **One sentence per line** in a doc several agents edit, so two edits do not collide and a
  one-word fix shows as one line.
- **Generated beats written.** Where a doc can be produced from code or a spec, generate it and
  test it (`cortex-architecture`).

## The doc audit

Full procedure and the audit file's format: `references/doc-audit.md`.

- **When**: at the close of every task set: in its VERIFY task if it has one, else per
  `cortex-task-exe` § The doc audit at close. Also on request ("check for doc drift", "verify
  this change", "audit the docs since <commit>").
- **Who**: an agent that **did not write the code**, on the most capable model available, at high
  reasoning effort or above. This is the reading that catches meaning, so model quality matters
  here more than anywhere else.
- **From where**: the set's `base:` commit (the `base:` line of its TASK-STATUS.md), to now.
- **What**: every claim in a tracked doc that the change may have made false, every changed file
  no doc cites, two sections the change did not point at, and any unmapped doc.
- **Ends with**: every false claim **fixed**, or **owed** to an open tracker row when the
  auditor may not edit the doc. An audit that only reports
  is not finished.
- **Record**: `doc-audit.md` in the task set's folder. That file is the record of what was
  verified.

### Small work

For a trivial change, and for a standalone task that belongs to no task set. Before you commit:
run the doc check if there is one, then search the tracked docs for the names and files you
changed, read each sentence that cites them, and fix what is no longer true. No audit file;
say what you read in the task's notes or the commit message. If `AGENTS.md` § Handlers links a
handler for the change's category, run it (`router.md` § Resolution).

## The doc check

`AGENTS.md` § Docs `check` names the project's doc check command.

- **It names one** → run it before every commit, and in VERIFY. A failure names the doc and what
  it cites: fix the doc, or the code with its test. Never silence it by deleting the reference
  when the claim is still meant.
- **It is empty** → the project has no check yet. The audit still runs in full; the search for
  affected claims is done by hand. If the tracker has no row about building a doc check, offer it
  to the owner; if they defer, add the row, so the offer is made once
  (with `tracker: off`, offer once per session). Never build it unasked.

**Building it**: `references/doc-check.md` is the brief. It gives the method, what each check
must catch with pass and fail cases, the traps, and how to adopt it without failing on day one.
It ships no code on purpose: build the check in this project's own language, inside its own test
suite, so it runs wherever the tests run. Use the most capable model available, at high
reasoning effort or above, and plan the build as a task set (`cortex-write-task`).

## Validate

- The doc is in the map: tracked, or under a rule. No unmapped doc remains.
- Its mode was obeyed.
- Every claim about code names a path and a symbol, or sits under **Not covered**.
- The doc check passes, if the project has one. The project's tests pass.

Record the change per the change protocol: its commit. Inside a task, the task's commit covers it.
