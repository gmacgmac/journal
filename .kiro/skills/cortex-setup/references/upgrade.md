# Upgrade (kernel version bump)

Reached from `cortex-setup` when the project is already set up. Applies a new Cortex kernel
version safely. Wraps `copier update` with verification that catches the two dangerous failure
modes: silent conflict markers in always-loaded files, and undocumented managed-file removals.

## Steps

### 0. Preflight

**Has `copier update` already been run?** If `git diff HEAD -- .copier-answers.yml` shows
`_commit` changed, it has, and the tree is dirty because of it. That is the normal way in: skip
the rest of step 0 and all of step 1, take the old version from
`git show HEAD:.copier-answers.yml` and the new one from the work-tree file, and continue at
step 2. Never report "already at latest" here, and never ask the user to commit the update
first.

Otherwise, two cheap checks before touching anything — both catch failure modes that otherwise
only surface mid-update.

**a) Is there actually a new version?** Read `_src_path` from `.copier-answers.yml` and compare
against the latest tag on that remote. Git does not understand Copier's short forms: expand
`gh:owner/repo` to `https://github.com/owner/repo.git` and `gl:owner/repo` to
`git@gitlab.com:owner/repo.git`. Unset → ask the user which remote they installed from.

```bash
git ls-remote --tags "<_src_path>" 2>&1 \
  | grep -oE 'v[0-9]+\.[0-9]+(\.[0-9]+)?' | sort -V | tail -1
```

Compare the result to the local `_commit` in `.copier-answers.yml`. Equal → report "Already at
latest (vX). No action needed" and **stop here** — do not run `copier update`. This is the
authoritative check; don't infer "already updated" from what the working tree looks like.

**b) Is the tree clean?** `git status --porcelain`. Non-empty → **stop and ask** the user to
commit, stash, or abort before proceeding — `copier update` refuses to run on a dirty tree, and
finding that out from the failure is a wasted step.

### 1. Run copier update

Record the **old** template version first, from git: `git show HEAD:.copier-answers.yml` (the
last-committed `_commit`) — never from the working-tree file, which may already reflect a
`copier update` the user ran manually before invoking this skill.

```bash
copier update --trust --defaults
```

Pin: `copier==9.16.0` minimum. If the user has a different version, warn but proceed. Safe to run
even if the user already ran it — a no-op when already current (step 0a should already have
caught that case, but this is not destructive either way).

`--defaults` is required for agent-driven runs: without it, a new or changed prompt opens an
interactive TTY read (`prompt_toolkit`) that has no terminal to read from in a non-interactive
session and crashes (`OSError: [Errno 22] Invalid argument`). Accepting defaults is safe here
because `copier.yml` only asks cosmetic questions with sane defaults — but note any newly-added
question and its accepted default in the outcome report (step 7), so a silent default doesn't
slip past the human unnoticed.

Record the **new** version from `.copier-answers.yml` after this step.

### 2. Conflict-marker sweep

Grep the managed surface for git-style conflict markers:

**Search patterns**, anchored at the start of a line so this file's own text does not match:
`^<<<<<<< `, `^=======$`, `^>>>>>>> `

**Target paths** (managed; steering/rules are always-loaded = poison if conflicted):
- every path in `cortex/manifest.txt` (the managed files), first of all `.kiro/steering/`
- `AGENTS.md` and `CLAUDE.md` (always loaded; `AGENTS.md` is yours, so keep your side there)

**If found**: a conflict marker in any always-loaded steering file is **poison** — the system will malfunction until resolved. Force resolution:
1. Present the conflict (both sides).
2. Recommend keeping the incoming (template) version for managed files (copier owns them).
3. Apply the resolution. Do NOT leave markers in place.

### 3. Deletion/rename report

List what the update removed or moved in the managed surface (`git status --short` shows a
removed file as ` D`; `git ls-files -d` lists them):

- **Deleted files**: any managed file that existed before but is gone after update. Report each with its old path.
- **Renamed files**: any managed file whose content moved to a new path. Report old → new.
- **Why this matters**: a consumer who "adopted" a managed file by adding local edits can lose work silently if copier removes it.

To see whether a removed file carried local edits: `git log --oneline -- <path>` (more than the
install or last-update commit means it was edited here). Show any such edit.

**Updating to 5.0 from an earlier version**, these removals are expected: `cortex/PROFILE.md`,
`cortex/REGISTRY.md` and their seed copies, `cortex/LOG.md`, `cortex/AUDITED.md`, the
`cortex-garden` and `cortex-archive` skills and the `cortex-profile` rule. Files you archived
under `cortex/.archive/` stay where they are. PROFILE and REGISTRY held the project's own values: step 4 reads them back from git and
moves every value into `AGENTS.md`. Say so in the report.

Present the report. If any other deletion occurred, ask the user to confirm it is acceptable.

### 4. Coming from a version before 5.0? Migrate first

The update to 5.0 **removes `cortex/PROFILE.md` and `cortex/REGISTRY.md` from the work tree**,
with the Gardener skill and the profile rule. That is expected, and nothing is lost: step 0b made
sure they were committed, so git holds them. If git has a `cortex/PROFILE.md`
(`git log --oneline -1 -- cortex/PROFILE.md`) and `AGENTS.md` § Categories does not yet hold the
project's rows, load and follow `references/migrate-v5.md` now. It moves their content into
`AGENTS.md`. Then continue at step 5. Do not commit the update before this step is done: until
it is, the project has no categories and no docs map.

### 5. Reconcile `AGENTS.md` against the current seed

`cortex/templates/seed/AGENTS.md` is **Managed** — step 1's `copier update` just refreshed it to
the kernel's current shape. It is never the live file; it exists only as an upgrade-diff
reference. Diff it against the project's own `AGENTS.md`, **structurally** (sections, yaml keys,
the map's comment legend) — never by overwriting values:

- Section or key present in the seed but missing from the live file → propose adding it in
  place, with the seed's default.
- Renamed key → rename in place, **preserving the project's value**.
- Kernel-authored wording changed (a switch's description, the map's legend) → propose the new
  wording for that block only.
- Never touch project content: rules, categories, paths, map entries, or anything the owner
  added or edited. This is a schema sync, not a template overwrite.

`AGENTS.md` is the owner's file: present the proposed edits and apply them on their yes.

This does not depend on which version the project is upgrading from — it's a diff against one
target, not a replay of version history.

### 6. Execute Migrations (structural/data actions only)

Read `cortex/changelog.md`. Find entries between the old version and the new version. This step
covers only what a schema diff can't express — renaming/moving/deleting a **data** file or
folder (`cortex-tasks/`, `cortex/INBOX/`, etc.), or purging a stale generated artifact.

For each entry with a `Migrations` section (the v5.0.0 entry is step 4 above: skip it here if
step 4 ran):
1. Parse the migration steps.
2. Migrations touch **data**, **seed-once** and the project's own files. They never edit managed files.
3. Execute each step or present it for confirmation if destructive (renames, deletions).

### 7. Report outcome

Structured summary:

| Area | Result |
|------|--------|
| Copier update | ✓ from vX → vY |
| Conflicts found | N (resolved: N) |
| Managed deletions | list or "none" |
| Managed renames | list or "none" |
| v5 migration | done / not needed |
| Schema reconciled | N sections or keys (`AGENTS.md`) |
| Migrations executed | N steps |
| Defaults accepted | list any newly-added answers, or "none" |
| Action required | list or "none" |

If everything is clean: "Upgrade complete — kernel at vY, no action required."

If issues remain: list each with clear next steps.

## Failure modes this path guards against

1. **Phantom conflicts** — copier merges leave `<<<<<<<` markers in steering files. The IDE loads them raw → broken rules/routing. This path catches and resolves them.
2. **Silent deletions** — copier removes a managed file the consumer edited locally. Without a diff report, the consumer doesn't notice until something breaks.
3. **Skipped schema updates** — `AGENTS.md` is seed-once: copier never touches it (by design). Diffing against `cortex/templates/seed/AGENTS.md` catches schema drift regardless of which version the consumer started from, without replaying changelog history. Structural/data actions a diff can't express still come from the changelog's `Migrations` sections.
4. **Wasted or crashed runs** — a dirty tree or a non-interactive TTY prompt only surfaced as a failure *during* `copier update`, after other steps had already run. Step 0 checks both upfront, and `--defaults` removes the TTY dependency entirely.
