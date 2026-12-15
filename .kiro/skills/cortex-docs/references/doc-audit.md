# The Doc Audit

A doc check proves a reference still resolves. It cannot prove the sentence around it is still
true. "Five tests hold this", "only X refuses", "held by the lock" all stay well-formed after the
code changes. Reading is the only thing that catches them, so the audit is reading, done with
discipline.

## Who and when

- **When**: at the close of every task set: in its VERIFY task if it has one, else per
  `cortex-task-exe` § The doc audit at close. Also on request, over any range of commits.
- **Who**: an agent that **did not write the code**. The writer reads what they meant; a fresh
  reader reads what is there. In an orchestrated set VERIFY is its own sub-agent.
- **Model**: the most capable one available, at high reasoning effort or above.
- **Base**: the commit the set started from, the `base:` line of its TASK-STATUS.md. On request
  with no base given: where the branch left the default branch, or the commit the user names.
- **Scope when several task sets run at once** in one checkout: a set audits its own commits
  only (the ones its tasks, waves and close made). A row that another set's commits raised
  belongs to that set's audit.
- **What the auditor may edit**: for audit fixes only, any tracked doc whose mode is
  `edit: free`, whichever task owned it. Anything else is owed.

## Steps

1. **Gates.** The project's tests pass. If the project has a doc check, it passes; and the
   known-problems list, compared with the base, shows only removed lines, or added lines that
   each name an open tracker row.
2. **List what the change touched.** `git diff --name-only <base>` gives the changed files. From
   the diff, list what changed in meaning: names added, removed or renamed; a value changed;
   behaviour changed; a file moved.
3. **Find the claims.** For each tracked doc (`current` or `status` in the map), find every
   sentence that cites a changed file or a changed name. With a doc check, ask it for the
   claims that cite the changed files. Without one, search the tracked docs for each path and
   each name. Order them: a claim about a changed symbol's **behaviour** first, a claim that
   only mentions the file last.
4. **Add three more kinds of row.**
   - Each changed code file that **no tracked doc cites**: does it need one?
   - **Two sections** of the affected docs that step 3 did not list, read in full. Pick them by a
     fixed rule (the first two headings, alphabetically, of the most-changed doc's unlisted
     sections), so the choice is not the auditor's taste.
   - Each **unmapped doc** the change added, and each change that makes the map see less (a
     glob narrowed, a rule turned to `not-docs`, a line added to the known-problems list).
5. **Give every row a verdict** (below), reading the sentence against the code as it is now.
6. **Fix or owe.** Every false claim ends fixed in this change, or owed. Nothing is left as
   "reported".
7. **Write the audit file** and note surprises: a doc the plan did not name that the set made
   false goes in the VERIFY notes, so the next plan names it.

## Verdicts

| Row | Verdict | Evidence it needs |
|---|---|---|
| A claim | **still true** | The code or test you read, written as a doc cites it: `` `name` (`path`) `` |
| | **fixed** | The doc edit is in this change |
| | **deleted** | The claim is gone; nothing else relied on it |
| | **test added** | The test that now holds it |
| | **moved to code** | The fact now lives in the code file's header comment |
| | **owed** | The claim is false and you may not edit its doc (`protected`, `upstream`, `generated`). An open tracker row that owes the fix and carries the exact edit |
| A changed file no doc cites | **no doc needed** or **doc added** | The doc and heading, if one was added |
| A sampled section | **still true**, **fixed** or **owed** | What was false, under Notes |
| A weakening of the map | **accepted** | Why seeing less is right, under Notes |
| An unmapped doc | **tracked** or **excluded** | The map line (the owner's yes, or the open item asking for it) |

**Owed, as a sub-agent**: you do not add the tracker row. Write `owed` with the exact edit under
Notes, and name it under `OPEN_ITEMS` in your return block. The orchestrator adds the row and
writes its ID into Evidence before the close commit.

"Still true" is a claim you checked, not a default. If you did not read the code, the row has
no verdict.

## The audit file

`doc-audit.md` in the task set's folder. The format is fixed, so a program can check it.

```markdown
# Doc audit: <task set>

- Base: <commit>
- Read at: <commit the verdicts were read at>
- Auditor: <role>; did not write the code   (or: wrote the code, when no second agent exists)

| # | Doc § Section | Cites | Verdict | Evidence | Notes |
|---|---|---|---|---|---|
| 1 | <doc> § <Heading> | `name` (`path`) | still true | `name` (`path`) | |
| 2 | <doc> § <Heading> | `path` | fixed | | said "<old>", now "<new>" |
| 3 | (no doc) | `path` | no doc needed | | internal helper |
| 4 | <doc> § <Heading> | (sampled) | still true | | read in full |
```

- One row per item from steps 3 and 4. A row with an empty Verdict means the audit is unfinished.
- Write it with the work committed, so `Read at` names a real commit. Where the plan says
  `Commits: none`, write `Read at: uncommitted work tree, <date and time>`. If the code changes after
  that, re-read the rows whose cited code changed and update `Read at`.
- A project's doc check may write the rows for you and check the finished file
  (`doc-check.md` § The audit helpers). Without one, write the rows by hand from steps 3 and 4.

## What the audit commonly finds

These are the claims no reference check can see. Look for them on purpose:

- **Counts**: "five tests", "three steps", "all 12 routes".
- **Completeness**: "only X does this", "every route checks", "the full list is".
- **"Held by Y"** after Y changed or moved.
- **Order and timing**: "runs before", "then", "at startup".
- **Defaults and limits** written without their constant.
- **Negatives**: "never logged", "not supported".

## On request

"Check for doc drift" or "verify this change" runs the same steps over the range asked for.
Report in chat instead of writing `doc-audit.md`, unless asked to keep it. Fixes still follow
each doc's `edit` mode, and each fix is committed like any other change.
