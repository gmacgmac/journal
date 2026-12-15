# Migrate to 5.0: PROFILE and REGISTRY into AGENTS.md

Reached from `upgrade.md` step 4 when an install from before 5.0 has just been updated. In 5.0:

- `AGENTS.md` at the repo root is the one project file. `cortex/PROFILE.md` and
  `cortex/REGISTRY.md` retire into it.
- The Gardener (`cortex-garden`) is gone. Docs are held by the doc audit that ends each task set
  and by the project's own doc check (`cortex-docs`).
- `cortex/LOG.md` and `cortex/AUDITED.md` are gone. Git is the log: a change's record is its
  commit message. Open items live in a tracker.

Nothing the project wrote is lost: every value moves, and git keeps the old files. The update
itself removes them from the work tree; this procedure reads them back from git.

**This procedure is run with the owner present.** Propose and ask at each step that says so,
whatever `system_mode` says. One commit at the end records the whole migration, including the
project files it repoints.

## 1. Read the old files

`copier update` removed both files from the work tree. Read them from git:

```bash
git show HEAD:cortex/PROFILE.md
git show HEAD:cortex/REGISTRY.md
```

If the update was already committed, HEAD no longer has them. Read each from the commit before
the one that removed it:

```bash
git show "$(git log --diff-filter=D --format=%H -1 -- cortex/PROFILE.md)^:cortex/PROFILE.md"
```

If a file is still in the work tree (the update has not run, or it was restored), read it there.

**Find what the owner wrote.** Both files are mostly kernel text. Where the old install has the
seed copies, diff against them to isolate the project's own lines:

```bash
diff <(git show HEAD:cortex/templates/seed/PROFILE.md) <(git show HEAD:cortex/PROFILE.md)
diff <(git show HEAD:cortex/templates/seed/REGISTRY.md) <(git show HEAD:cortex/REGISTRY.md)
```

No seed copies (an older install) → read both files in full and take every value that is not a
commented example. Keep the texts to hand until step 7.

## 2. Pick the target

Check `AGENTS.md` on disk (`grep -c 'INSTALL:' AGENTS.md`), not the copy in your context.

| `AGENTS.md` is… | Do |
|---|---|
| The shipped seed (it has `INSTALL:` comments) | Fill it |
| The project's own file, from before | Keep every line; add the Cortex sections it lacks from `cortex/templates/seed/AGENTS.md` |

## 3. Move every value

| From | To, in `AGENTS.md` |
|---|---|
| PROFILE §1 `system_mode`, `auto_create_folders`, `auto_create_categories` | § Switches, same values |
| PROFILE §1 `deep_ripple_scan` | Dropped. The doc audit's sample read and the unmapped-doc rule replace it |
| PROFILE §2 category names and scopes | § Categories: the Category and Scope columns |
| PROFILE §2 rows `cortex-infra` and `needs-human-input` | Dropped. Neither is a category any more |
| REGISTRY `categories` paths | § Categories: the Paths column of the same row |
| REGISTRY `concern:` overrides | One line under the Categories table: `` `category` → concern `name` `` |
| PROFILE conventions the project changed, and any vocabulary | § Categories (the lines above the table), § Words |
| REGISTRY `handlers` | § Handlers table. An entry that pointed at `cortex-garden` is dropped: the default is now `cortex-docs` |
| REGISTRY `git_worktrees` | § Git worktrees, same keys and values |
| REGISTRY `docs.include` | The map's `files`. A folder `docs/` becomes the glob `docs/**/*.md`; a file stays a path, without a leading `/` (`/README.md` → `README.md`). If that folder held docs that are not markdown, name them in `files` too |
| REGISTRY `docs.flag` | One rule each: `{ path: "<path>", edit: protected }`. A rule that sets only `edit` keeps the doc tracked, so it needs no `files` entry. A folder `rules/` becomes the glob `rules/**` |
| REGISTRY `docs.exclude`, the project's own entries | One rule each, with the kind that fits: `not-docs`, `history` or `generated`. A folder `vendor/` becomes the glob `vendor/**` |
| REGISTRY `docs.exclude`, the kernel defaults (`cortex/`, `cortex-tasks/`, `**/cortex-*`) | Dropped. The seed's rules and `cortex/manifest.txt` already cover them |
| REGISTRY `docs.hint` | Dropped |
| Anything else the owner wrote in either file | The nearest section. Never drop it; if nothing fits, ask. Broken markup with no content (a stray table line) may be dropped once shown to the owner |

## 4. Fill the rest of `AGENTS.md`

Follow `install.md` step 5 for every section step 3 did not fill: Where you are, Hard rules,
Start, check and test, Words, Records. Every `INSTALL:` comment goes, including the two inside
the docs map. Then complete the map:

- List every markdown file git tracks or would track, keeping only paths that still exist:
  `git ls-files -co --exclude-standard '*.md'`. (With the update uncommitted, plain
  `git ls-files` still lists the removed files and misses the new `AGENTS.md`.)
- Each must be tracked, under a rule, or in `cortex/manifest.txt`.
- For each one left over, propose tracked or excluded (`cortex-docs` `references/doc-map.md`
  § What to track, and what to exclude). The old fence listed only what was tracked; the new map
  leaves nothing unmapped.
- Keep the seed's rules as shipped, including the one for the tracker (`kind: status`).

## 5. Fix what still points the old way

Search the project's **own** files for the old names. The command skips kernel files
(`cortex/manifest.txt`), history, and `AGENTS.md`, which is rewritten in step 7:

```bash
git grep -n --untracked -E 'PROFILE\.md|REGISTRY\.md|PROFILE §|docs\.(include|flag|exclude|hint)|deep_ripple_scan|cortex-garden|cortex-profile|Gardener' \
  -- . ':!cortex/changelog.md' ':!cortex-tasks' ':!cortex/.archive' ':!AGENTS.md' \
  | awk -F: 'NR==FNR { if ($0 !~ /^#/) kernel[$0] = 1; next } !($1 in kernel)' cortex/manifest.txt -
```

| Found in | Do |
|---|---|
| A project steering file, rule, handler or doc | Repoint it: `AGENTS.md` § the matching section; `cortex-docs` for doc drift. A file that was in `docs.flag` is protected: show the owner the exact edit first |
| A leftover `cortex-garden` skill folder, or `cortex-profile` rule, in `.kiro/`, `.agent/` or `.claude/` | The update should have removed it. If it stayed because it was edited locally, show the local edit, then remove it on the owner's yes |
| Task files; files you archived under `cortex/.archive/` | Leave them. They are history. If `cortex/.archive/` holds files, add the rule `{ path: "cortex/.archive/**", kind: history }` to the map |

**`CLAUDE.md` and `kilo.json` are kernel files.** The update has already merged them.

- `CLAUDE.md`: if the project had added its own lines (compare `git show HEAD:CLAUDE.md` with the
  work tree), move those lines into `AGENTS.md` § Hard rules, then make `CLAUDE.md` the one line
  `@AGENTS.md` again, which is the template's content.
- `kilo.json`: if the project had added its own entries, tell the owner. They live on only as a
  local merge that the next update will merge again.

## 6. The old log

The update removed `cortex/LOG.md` and `cortex/AUDITED.md` from the work tree. Git keeps both,
and nothing replaces them: from now on the record of a change is its commit.

If either file is still in the work tree, `git rm` it on the owner's yes.

One thing carries over. Read the old log once (`git show HEAD:cortex/LOG.md`, or from the commit
before the update, as in step 1) and show the owner
each `[needs-human-input]` line. Each one that still stands becomes a row in the tracker
(`cortex-change-protocol` § Open items), which creates the tracker if
the project has none; set the `tracker` switch to `on`. The new `tracker` and `decisions`
switches otherwise start at `ask`, unless the project already keeps a tracker or a decisions
log: then set that switch to `on` and point § Records and the map rule at the project's file. If there are none, there is nothing to do here.

## 7. Confirm and write

1. Present the whole proposed `AGENTS.md`, and beside it a two-column list: each old value, and
   where it went (or "dropped", per step 3). The owner confirms.
2. Write `AGENTS.md`.
3. **The old files stay gone.** The update already removed them. If either is still in the
   work tree, `git rm` it on the owner's yes. Git keeps every version.

## 8. Verify

- [ ] Every category, path, handler, worktree value and doc entry from the old files is in
      `AGENTS.md`, or on the dropped list in step 3.
- [ ] No `INSTALL:` comment remains (`grep -c 'INSTALL:' AGENTS.md` prints 0).
- [ ] Every map glob matches a file. (The seed's rule for the tracker matches nothing until the
      first open item makes the file.)
- [ ] No markdown file is unmapped (the list from step 4).
- [ ] The search in step 5 prints nothing.
- [ ] `cortex/PROFILE.md`, `cortex/REGISTRY.md`, `cortex/LOG.md` and `cortex/AUDITED.md` are gone;
      `CLAUDE.md` is `@AGENTS.md`.
- [ ] Ask the owner to open a new session in each tool they use and ask it to name one category:
      that proves the tool loads `AGENTS.md`.

Commit the result: `Migrated to Cortex 5.0: PROFILE and REGISTRY moved into AGENTS.md`. Then tell the user, once, that the project has no doc check yet and
`cortex-docs` § The doc check can build one.
