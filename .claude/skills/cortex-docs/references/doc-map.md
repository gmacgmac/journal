# The Docs Map

The one list of which docs are tracked, what each is, and who may edit it. It is the fenced
`yaml` block that starts with `docs:` in `AGENTS.md` § Docs. Agents read it; the project's doc
check reads the same block, so there is one source.

This format is fixed. Skills, tasks and any doc check rely on it. How a project checks it is
open (`doc-check.md`).

## The keys

```yaml
docs:
  check: "<the project's doc check command>"      # empty until one is built
  known-problems: "<path of the known-problems list>"   # empty until the check is adopted
  files: ["README.md", "docs/**/*.md"]             # what is tracked
  external: "<other codebases' folders>"           # optional
  rules:                                           # the exceptions; the LAST match decides
    - { path: "<glob>", kind: <kind>, edit: <edit> }
  read-first:                                      # optional
    - { path: "<glob>", read: ["<doc>", "<doc> § <Heading>"] }
```

| Key | Meaning |
|---|---|
| `check` | The command that runs the project's doc check. Skills run "the project's doc check" by reading this, never a fixed path |
| `known-problems` | The list of references already broken when the check was adopted. It only shrinks |
| `files` | Globs. A doc that matches is `current`, so **tracked**: held to the code. This is the subscription: a doc is tested only if it is listed here, or a rule gives it a tracked kind |
| `external` | Folders of other codebases (a vendored copy, a reference repo). A path a doc **cites** under one is never resolved. It does not classify the markdown inside that folder: that still needs a rule |
| `rules` | Exceptions, each a `path` glob with `kind` and/or `edit` |
| `read-first` | "Before you change a file matching `path`, read each of `read`" |

## How a file gets its mode

Every markdown file has exactly one mode: a `kind` and an `edit`.

1. It is listed in `cortex/manifest.txt` → **kernel**. Never tracked, never edited. Stop.
2. Else the **last** rule whose `path` matches it decides both keys. A key the rule leaves out
   takes its default (`kind: current`, `edit: free`), never an earlier rule's value.
3. Else it matches `files` → `kind: current`, `edit: free`.
4. Else it is **unmapped**. That is a defect: add it to `files`, or give it a rule.

**Tracked** means the resulting kind is `current` or `status`, whichever step gave it. So a rule
can track a doc that no `files` glob names, and a rule can untrack one that `files` matches.

List the candidates with `git ls-files -co --exclude-standard '*.md'`, keeping only paths that
exist: that is every markdown file git tracks or would track.

Files git ignores are never docs. `files` may name any file type; the unmapped rule applies to
markdown only. Globs are relative to the repo root; `**` crosses folders and
`{a,b}` lists alternatives.

## `kind`: what the doc is

| `kind` | The doc… | Held to the code? | What to do with it |
|---|---|---|---|
| `current` | describes the code as it is now (the default) | Yes: every reference must resolve | Keep it true with the code |
| `status` | is a live list of open items (a tracker) | Yes, the same way | Update it when work lands |
| `generated` | is written by a program | No | Change the program, never the file |
| `history` | was true as of its date (task files, old logs, old plans) | No | Never rewrite it; write a new entry. A task file is live, and edited freely, until its task or set is `completed`; `history` applies from then |
| `not-docs` | is not documentation of this code (prompts, fixtures, content, vendored text) | No | Leave it out of every doc job |

## `edit`: who may change it

| `edit` | Rule |
|---|---|
| `free` | Anyone, with the code (the default) |
| `append-only` | New lines at the end only. No line is edited or removed (a decisions log) |
| `protected` | The owner's yes first. A problem found here is reported with the exact edit proposed |
| `upstream` | Owned by another repo. Report it there; never edit |

- **`protected` is sticky.** A later rule may not lower a protected path back to `free`. The
  rules sit in `AGENTS.md`, which is itself protected, so only the owner can loosen one.
- **A rule that only sets `edit`** leaves `kind: current`, so the doc is tracked, whether or not
  `files` names it. That is how `AGENTS.md` is both tracked and protected.

## What to track, and what to exclude

Track a doc when it describes this project's code or how to work on it, and someone would be
misled if it went stale: the README, `docs/`, a conventions file, a runbook, an API reference.
The project's own handlers, skills, and steering or rules files count: they tell an agent how to
work here and name paths that go stale. Track them, and protect the ones agents must not edit.

Exclude, with a rule, anything that is not that:

| What | Rule |
|---|---|
| Task files, old logs, old plans | `kind: history` |
| Prompts, fixtures, templates, sample data, licence text | `kind: not-docs` |
| The content itself in a prose repo (chapters, articles) | `kind: not-docs` |
| A vendored or generated tree | `kind: not-docs` or `kind: generated` (a folder `vendor/` is the glob `vendor/**`) |
| A doc another repo owns | `kind: not-docs, edit: upstream` |

The Cortex kernel needs no rule: the manifest already excludes it. A folder a person wants left
alone is one rule with `kind: not-docs`.

**In a prose or non-code repo**, track the few authoritative docs (a style guide, an outline) and
exclude the content. A chapter is content, not documentation of something.

## Keeping the map true

- **A new doc** joins the map in the change that adds it (`SKILL.md` § Place a doc).
- **A moved or deleted doc** takes its `files` line or rule with it.
- **Every glob matches something.** A glob, a rule or a `read-first` target that matches nothing
  is dead: remove or fix it. The one exception is a seed rule for a Cortex file or folder that
  does not exist yet, such as the tracker before the first open item.
- **Changing the map is the owner's call.** In learning mode, propose the exact line and wait.
  Proposal form: "`<path>` is unmapped. Track it (`files`), or exclude it (rule, `kind: <kind>`)?"
  A declined proposal becomes a `not-docs` rule, so it stops coming back. In production mode
  with no owner present, add the same line as a tracker row.
