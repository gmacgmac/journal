---
name: cortex-setup
description: "Set up or maintain a Cortex install: detect whether this is a fresh bootstrap or a version upgrade, then run the right path. Fresh (after `copier copy`) → scan the project and fill AGENTS.md (categories, docs map). Existing (after `copier update`) → verify the kernel, resolve conflict markers, report deletions, run changelog migrations, including moving an older install's PROFILE.md and REGISTRY.md into AGENTS.md. Use for 'install cortex', 'bootstrap this project', 'upgrade cortex', 'apply kernel update', 'run copier update'."
---

# Setup

> **Version**: 3.2 | **Updated**: 2026-12-08

One entry point for standing Cortex up and keeping it current. This skill **detects** which
operation applies, then loads the matching reference and follows it. It never runs both.

- **Fresh install** — the kernel exists but the project file was never filled. Discover the
  project and write its `AGENTS.md`.
- **Upgrade** — the project is already set up; a new kernel version is being pulled in.
  Verify the managed surface, resolve conflicts, report deletions, run migrations.

## Recognised triggers

- Install: "install cortex" · "bootstrap this project" · "run project discovery" · "re-scan project"
- Upgrade: "upgrade cortex" · "apply kernel update" · "run copier update" · "upgrade to version X"

## Step 1 — Detect the operation

Check in this order; the first row that matches decides. Read `AGENTS.md` **from disk**
(`grep -c 'INSTALL:' AGENTS.md`), never from the copy in your context: some tools strip HTML
comments when they load it.

| Signal | Operation |
|--------|-----------|
| A `cortex/PROFILE.md` whose **Project** table has a real row (not a comment), in the work tree **or in git**, and `AGENTS.md` § Categories does not yet hold the project's rows. `copier update` to 5.0 removes the file from the work tree, so read it from git: `git show HEAD:cortex/PROFILE.md`, or the last version before it was removed (`references/migrate-v5.md` step 1) | **upgrade**, from a version before 5.0: the migration in `references/migrate-v5.md` applies |
| `AGENTS.md` § Categories has project rows and no `INSTALL:` comment remains | **upgrade** |
| `AGENTS.md` is missing, still has `INSTALL:` comments, or is the project's own file with no `## Categories` section | **fresh install** |

An unfilled `cortex/PROFILE.md` (no project categories) is a fresh install that was never set
up: run the fresh path, and `git rm` the two old files if they are still in the work tree.

**Honour explicit intent over detection.** If the user clearly said "upgrade" but the project
looks unfilled (or the reverse), surface the mismatch and ask — do not silently pick. This guards
the footgun of re-running discovery over a curated `AGENTS.md`.

## Step 2 — Dispatch

- **Fresh install** → load and follow `references/install.md`.
- **Upgrade** → load and follow `references/upgrade.md`.

Load only the reference for the detected path. Report which path you took before proceeding.
