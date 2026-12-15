# Building the Doc Check: the brief

This is a brief for building a doc check in this project. It ships no code on purpose. Code
written for one project goes stale in another; a method does not. Build the check in this
project's language, inside its test suite, and build it better than this brief if you can.

**What stays fixed** is the data other skills read: the docs map (`doc-map.md`), the way a doc
cites code (`doc-truth.md`), and the audit file (`doc-audit.md`). **What is open** is everything
about how the check is written.

## What you are building

A program that reads the docs map in `AGENTS.md`, reads every tracked doc, and fails when a doc
names something that no longer exists. It runs in the project's test suite, so the commit that
breaks a doc fails its own tests.

It checks **references**, not meaning. It cannot tell that a true-looking sentence went false;
the doc audit does that. Never describe it as "the tests keep the docs true".

## Before you start

- **Use the most capable model available, at high reasoning effort or above.** The hard part is
  judgement: what counts as a reference, and how to avoid false alarms.
- **Plan it as a task set** (`cortex-write-task`), smallest useful check first.
- **Find out**: the project's language and test runner; how its tests are named; whether it has
  a tracker or a decisions log with ids; who owns `AGENTS.md`.
- **Read** `doc-map.md`, `doc-truth.md` and `doc-audit.md` first. They are the contract.
- **Ask the owner** before adding a dependency or switching on a git hook.

## Design rules

1. **One command, named in the map.** Put it in `AGENTS.md` § Docs `check`. Everything else
   finds the check through that line.
2. **It runs in the test suite.** A test calls the check and fails on a problem. No separate
   step to remember.
3. **It reads the map from `AGENTS.md`.** No second list of docs anywhere, in code or config.
4. **No new dependency if you can avoid one.** Use the language's standard library and what the
   project already has. Any dependency you add is pinned exactly (the supply-chain rule).
5. **A failure names both sides**: the doc and line of text, and what it cites. It offers a fix
   only when there is exactly one candidate (a moved name's one new home). A near miss gets no
   guess.
6. **Deterministic.** The same tree gives the same output, in the same order.
7. **Fast.** Measure it. Set a time budget with the owner and keep to it as the docs grow.
8. **Its own tests prove behaviour by running it** on a small tree of docs and code built for
   the test. Never by matching the check's own source text.

## The checks

Build them in this order. Each one is useful alone. For each: what it must hold, one case that
must pass, one that must fail, and the trap.

### 1. The map check

The map describes the tree truthfully.

- **Holds**: every markdown file git tracks or would track
  (`git ls-files -co --exclude-standard '*.md'`, existing paths only) has exactly one mode; no file is
  unmapped; every glob, rule and `{a,b}` alternative matches at least one file; no rule lowers a
  `protected` path; every `read-first` target exists (the file, or exactly one heading in it).
- **Pass**: a new file `docs/setup.md` under a `files` glob `docs/**/*.md`.
- **Fail**: a new file `notes/ideas.md` that no `files` glob and no rule matches. The message
  says: unmapped, add it to `files` or give it a rule.
- **Fail**: a rule whose glob matches nothing, because the folder was renamed.
- **Print, do not fail**: an unmapped file that an open tracker row names. An agent may not edit `AGENTS.md` without the owner's yes, so the
  open item is how a new doc lands while the answer is pending.
- **Trap**: files in `cortex/manifest.txt` are kernel. Skip them before anything else, or the
  check will demand rules for files the project does not own.
- **Trap**: a seed rule for a Cortex file or folder that does not exist yet (the tracker, before
  the first open item) matches nothing. Do not fail it as dead.

### 2. The reference check

Every reference in a `current` or `status` doc resolves.

| Reference | Written as | Must |
|---|---|---|
| Path | A code span with a slash or a file extension | Exist, from the doc's folder, then from the root. Case exact |
| Symbol | `` `name` (`path`) `` | Be **declared** in that file: a function, class, constant, type or member. Not merely appear in its text |
| Heading | `` `doc.md` § Heading ``, or `§ Heading` for the same doc | Match exactly one heading |
| Test | `` `path` · *test title* `` | Be a test title the runner would read in that file |
| Command | A project script or a file run by an interpreter | Exist: the script in the package manifest (`package.json`, `pyproject.toml`), the file on disk |
| Value | `` `NAME` (5) `` and the forms in `doc-truth.md` | Equal the constant's value in the code. Digits compare with separators removed; no unit conversion |
| Line number | A path followed by `:12`, `#L12` or "line 12" | **Always fail.** Cite the symbol at that line |
| Id | A tracker row or decision id, in the project's own form | Exist in the tracker or the decisions log, if the project has them |

- **Pass**: `` `loadConfig` (`src/config.py`) `` when `def loadConfig` is in that file.
- **Fail**: the same sentence after the function is renamed `load_settings`. The message names
  the doc, the sentence, the file, and that `load_settings` was added in the same file.
- **Fail**: `` `MAX_RETRIES` (5) `` when the code says `MAX_RETRIES = 3`.
- **Trap, symbols**: "declared" needs to understand the language. Use the language's own parser
  where the project has one (the standard `ast` module in Python, the compiler API in
  TypeScript). Fall back to whole-word matching outside comments, and say so in the output.
- **Trap, numbers**: check a number only when its constant sits beside it. Matching a bare number
  by value finds a false match almost every time.
- **Trap, bare file names**: `config.py` with no folder can match several files. Resolve it
  beside the last full path on the same line; if it is still ambiguous, say so and offer no fix.

### 3. The removed-name check

A name the change deleted is not still named in a doc.

- **Holds**: when a change removes a declaration and nothing declares that name any more, no
  tracked doc still names it in backticks, unless the change also edited that line of the doc.
- **Pass**: a function is renamed, and the doc line that named it is edited in the same change.
- **Fail**: a constant is deleted, and `docs/limits.md` still says `` `OLD_LIMIT` ``. If the diff
  shows one replacement, name it.
- **Trap**: hold only code-shaped names. A plain lowercase word in backticks (`` `user` ``) is a
  word, not a symbol. If more than about 1 alarm in 20 is false, print these instead of failing.
- **Needs a base** to compare with (see § The base).

### 4. The append-only check

A file the map marks `edit: append-only` only grows.

- **Holds**: every line the file held at the base is still there, unchanged. Order is free, so a
  merge passes.
- **Pass**: three new lines at the end of a decisions log.
- **Fail**: an old line reworded, or removed.
- **Trap**: compare line sets, not positions, or every merge fails.

### 5. The known-problems list

Adopting the check on an existing project finds references that are already broken. They go on
a list instead of failing the suite, and the list only shrinks.

- **Holds**: a problem on the list does not fail. A new problem fails. A listed problem that is
  now fixed also fails, until its line is removed, so the list cannot go stale. Each line names
  the doc, the kind of problem, what it cites, a count, and the open item that owns it. Never a
  line number.
- **Pass**: a doc with one listed broken path, untouched.
- **Fail**: a second broken path in that doc. Fail: the listed one was fixed and its line remains.
- **Trap**: only reference problems (check 2) may be listed. The map, removed-name and
  append-only checks judge the change itself, so the change fixes them.
- The list's path goes in the map's `known-problems` key.

### 6. Optional: the always-loaded budget

Each agent tool loads some files on every turn (`AGENTS.md`, its rules folder). A byte ceiling
per tool, which only goes down, stops that set growing unnoticed. Build it if the project's
always-loaded text has become large. It also checks each tool's entry file still reaches
`AGENTS.md`.

## What is never read as a reference

- Anything in a fenced code block (a shell fence's commands excepted, if you check commands).
- A double-backtick span: that is how a doc writes an example of the notation itself.
- Any token with a placeholder: `<file>`, `{name}`, `xxxx`, `…`.
- Docs whose kind is `history`, `generated` or `not-docs`, and kernel files.
- A path under an `external` folder.

## The base

The removed-name and append-only checks compare with the past. Take the base from, in order: the
one the caller gives (a task set's `base:` commit); else where the branch last met its upstream;
else the merge-base with the default branch. The change runs from the base to the **work tree**,
so unstaged work counts. With no base (no git, a shallow clone), skip those two checks, print one
line saying why, and run the rest.

## The commands

The first is the minimum. Add the others as they earn their place.

| Command | What it does |
|---|---|
| **check** `<doc…>` (or all) | Runs the checks. Prints each problem; marks a listed one as known. Non-zero exit on any other. The test suite calls this |
| **affected** `<file…>` | Before editing: the `read-first` targets for those files, and the claims in tracked docs that cite them |
| **changed** `[--base <commit>]` | After editing: what the change broke (with the fix, when there is one), then the claims it may have made false, strongest signal first |
| **audit** `[--base <commit>]` | Writes the rows of `doc-audit.md` for a verifier to fill in |
| **verify** `<audit file>` | Fails a row with no verdict, evidence that does not exist, an `owed` with no open item, or a changed claim the audit has no row for. It checks coverage, never whether the auditor read well |

### The audit helpers

`changed`, `audit` and `verify` exist to make the doc audit cheaper. Two lessons from a month
of use:

- **Rank, do not dump.** About 14 of every 15 flagged claims were still true. Put a claim about
  a changed symbol's behaviour above one that only mentions the file, and cap the list.
- **Scope to the task set.** When several task sets run at once in one checkout, list only the
  claims this set's own commits touched. Otherwise every set's audit is red on work it does not
  own.

## Adopting it on an existing project

1. Build check 1 and check 2. Run them. Expect many problems.
2. Do not fix them all first, and do not fail the suite on day one. Open one tracker row named for the adoption, write today's problems into the
   known-problems list under it, and set `known-problems` in the map.
3. Set `check` in the map. The suite is green, and every **new** broken reference now fails.
4. Burn the list down as work touches each doc. It only shrinks.
5. Repeat the same step whenever you add a new kind of check.

## Git hooks: optional, and off until the owner says

Hooks give the failure earlier than the test run. Commit them switched off; a clone turns them
on with one command (`git config core.hooksPath <folder>`). Never switch them on for the owner.
Shape, to adapt:

```sh
#!/bin/sh
# pre-commit: the doc check on what is STAGED, never the work tree.
<the project's doc check> --staged || {
	echo "docs: the commit stopped here. To commit anyway: git commit --no-verify" >&2
	exit 1
}
```

```sh
#!/bin/sh
# pre-push: every check on the pushed commits, then verify on each doc-audit.md the push brings.
<the project's doc check> --pushed "$@" || exit 1
```

- **pre-commit judges the staged tree**, so another session's unfinished file cannot block your
  commit, and a fix you have not staged does not count.
- **It blocks only on a problem this change can have caused.** One that was already there is not
  yours to be stopped by.
- Skipping a hook defers the failure; the test suite still runs the check.

## Traps, collected

- **False alarms kill it.** One wrong failure and people stop trusting the check. When a rule
  cannot be made precise, print it instead of failing.
- **Do not read prose as code.** Only code spans and the written forms above are references.
- **Declared is not "contains".** A file that mentions a name in a comment does not declare it.
- **Case matters** even on a file system that ignores it: a path that resolves on one machine
  must resolve on all of them.
- **One sentence, one line** in docs makes every message and every diff point at one claim.
- **The check has state to keep out of docs**: no counts or pass totals written into a doc by
  hand. A number comes from a named test or result.
- **A stale exception is a hole.** Every entry on the known-problems list and every `not-docs`
  rule has an owner or a reason.

## Done when

- `check` runs in the project's test suite, and `AGENTS.md` § Docs names it.
- Each check you built has tests that run it on a small built tree: at least the pass case and
  the fail cases above.
- **A drift drill passes.** In a scratch branch, plant one of each: rename a cited symbol, move
  a cited file, change a cited constant, delete a cited heading, add an unmapped doc, reword an
  old line of an append-only file. Each one fails the suite and names both sides. Then discard the branch.
- A clean tree passes with no output worth reading.
- The run time is measured and within the budget agreed with the owner.
- The project's docs say how to run it, in a tracked doc that the check itself holds.

## After it is built

- It is the project's code now: the project's category, the project's tests, the project's docs.
- Improve it when a false alarm or a miss shows up. A miss the audit found that a check could
  have caught is a reason to extend the check.
- When Cortex updates this brief, read what changed and decide whether the check should follow.
