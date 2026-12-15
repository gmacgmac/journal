---
name: cortex-task-audit
description: "Audit completed tasks against the task files, git history and the tracker to catch unfinished, uncommitted or unaudited work, list tracker rows that look settled, and check AGENTS.md still matches the project. Use when asked to audit tasks, reconcile what was done versus what was recorded, or list what is still open."
---

# Task Audit

> **Version**: 2.1 | **Updated**: 2026-12-08

Check that completed work in `cortex-tasks/` is really finished, recorded and audited. Report gaps.

## Inputs

- `cortex-tasks/` — task files and sets (frontmatter `status`, `completed`, `base`, `tracker`).
- Git history — the record of what landed (`git log -- <path>`).
- The tracker (`AGENTS.md` § Records; `cortex-tasks/TRACKER.md` by default), if the project has one.
- `AGENTS.md` — categories and the docs map.

---

## Process

1. **Establish the audit horizon** — the `Last task audit:` date in the tracker's Status section.
   No tracker (`tracker: off`, or none yet) → the last task-audit commit
   (`git log -1 --grep 'Task audit'`). Neither → ask the user how far back to go; default to
   everything.
2. **Scan task folders** — find tasks completed since then (`completed:` in frontmatter).
3. **Recorded?** — each completed task file is committed (`git status --short` shows it clean,
   `git log -1 -- <task file>` prints a commit), and its Implementation Notes are filled in.
4. **Doc audit check** — each completed task **set** has a `doc-audit.md` in its folder with no
   empty Verdict, and every `owed` row points at a tracker row that is still open, or at the
   commit that fixed it (`cortex-docs` `references/doc-audit.md`). A set whose TASK-STATUS.md has
   no `base:` field predates the doc audit and is exempt.
5. **Planning doc check** — a completed set's TASK-STATUS.md and its tasks agree (no parent still
   `in-progress`). Where the implementation is done, ask whether its planning docs should be
   retired, or whether operational docs are now needed.
6. **Open items** — read the tracker. Re-check each row against the tree: if its task has
   completed, the work has since been done or the question answered, propose deleting the row.
7. **AGENTS.md sync** — every category path exists; every glob in the docs map matches a file (a
   seed rule for a Cortex file that does not exist yet, such as the tracker, is not dead); no
   markdown file is unmapped; a domain of work with no category is proposed to the owner as one
   (nobody to ask: a tracker row).

---

## Output

Report to user with:
- Count of tasks audited.
- Gap list: completed tasks that are uncommitted or have empty notes, and sets with no finished
  doc audit, with paths.
- Planning doc inconsistencies.
- Tracker rows that look settled, each with its ID and why.
- `AGENTS.md` sync issues.

---

## Close Loop

1. Raise each gap as a tracker row (`cortex-change-protocol` § Open items). Do **not** rewrite a
   completed task file to close a gap without user approval: that work already happened, and
   the user should confirm how it is recorded.
2. Set `Last task audit: YYYY-MM-DD` in the tracker's Status section. It is the horizon for the
   next audit. No tracker → skip this; with `tracker: off`, list the gaps in your report instead
   of step 1.
3. Commit what changed (the tracker): `Task audit: X tasks, Y gaps`.
4. Never edit `AGENTS.md` without the owner's yes: propose the exact line instead.
