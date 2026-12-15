# Install (fresh bootstrap)

Reached from `cortex-setup` when `AGENTS.md` is unfilled. Turns the generic Cortex kernel into a
project-specific install. The kernel is universal; this path discovers the project and fills the
one file the project owns: `AGENTS.md`.

It writes **only** `AGENTS.md`. It never edits a managed file (`cortex/manifest.txt` lists them),
with one exception: it may put `CLAUDE.md` back to its one shipped line, `@AGENTS.md`.

## Steps

### 1. Target

Confirm the project root (`$PROJECT_ROOT`). Default: cwd.

### 2. Which `AGENTS.md` is this?

| Found | Do |
|---|---|
| The shipped seed (it has `<!-- INSTALL:` comments) | Fill it in place |
| The project's own `AGENTS.md`, from before Cortex (copier left it alone) | Keep every line. Add the Cortex sections it lacks from `cortex/templates/seed/AGENTS.md`: Switches, Categories, Handlers, Git worktrees, Docs. Its existing rules stay where they are |
| None | Copy `cortex/templates/seed/AGENTS.md` to `AGENTS.md`, then fill it |

### 3. Deep scan

Scan depth 2–3 from `$PROJECT_ROOT`:

| What to find | Feeds |
|--------------|-------|
| Top-level folders | § Where you are |
| Functional domains (source dirs, top-level areas) | § Categories (name, scope, paths) |
| Manifests (`package.json`, `pyproject.toml`, `Cargo.toml`) | Category scopes; § Start, check and test |
| **Every markdown file git tracks or would track**, grouped by folder (`git ls-files -co --exclude-standard '*.md'`, existing paths only) | The docs map: tracked, or excluded |
| Existing project rules (a `CLAUDE.md` with content, steering files, a contributing guide) | § Hard rules, or a `read-first` row |
| Auth/RBAC/credentials/egress code | Recommend a `{project}-security` category |
| A tracker, a decisions log | § Records; `status` and `append-only` rules in the map |
| A worktree script; ports or databases tests share | § Git worktrees |

Report findings before writing.

### 4. Conflict check

Check for pre-existing `cortex-`-named files that `cortex/manifest.txt` does not list. They are
the project's own. Leave them, and tell the user they exist.

### 5. Fill `AGENTS.md`

Section by section. Every `INSTALL:` comment goes, whether its section is filled or left empty:
the HTML ones, and the two `# INSTALL:` comments inside the docs map.

- **Where you are** — one line per top-level folder.
- **Hard rules** — only rules the project already has, in its own words. Invent none. This is
  the file every tool loads, so copy in a rule that some tool would otherwise never see (one that
  lives only in a tool's own folder, such as `.kiro/steering/`), and leave the original where it
  is. A `CLAUDE.md` the project had before Cortex: copier has replaced or merged it, so read the
  earlier text with `git show HEAD:CLAUDE.md`, move its rules here, and leave `CLAUDE.md` as
  the one line `@AGENTS.md`.
- **Start, check and test** — the real commands: from the project's package manifest
  (`package.json`, `pyproject.toml`, …), else its README
  or setup doc. Write only a command you have confirmed exists. None found → ask the user.
- **Words** — leave empty unless the project already defines its terms.
- **Records** — keep the shipped lines. If the project already keeps its own tracker or a
  decisions log, name them here, point the tracker line and the map's tracker rule at the
  project's file, and give a decisions log an `append-only` rule.
- **Switches** — `system_mode: learning` for a new project. Keep the `auto_create_*` defaults
  unless the user asks otherwise. Leave `tracker` and `decisions` on `ask`, unless the project
  already keeps one: then `on`, with § Records and the map rule pointing at the project's file.
- **Categories** — one row per discovered domain:
  `{project}-{domain}`, a **terse 3–5 word scope**, its paths. Name for the durable domain, not
  the implementation (`.kiro/steering/cortex-principles.md`). If
  a category's task folder is not its name's prefix, say so in one line under the table.
- **Handlers** — leave the table empty unless a real handler exists.
- **Git worktrees** — fill only if the project has its own worktree script or parallel tasks
  would clash. Otherwise leave the values empty.
- **Docs map** — `cortex-docs` `references/doc-map.md` is the format. For every folder of
  markdown found in the scan, decide with the user:
  - **tracked** → a glob in `files` (the README, `docs/`, a runbook, an API reference);
  - **excluded** → a rule: `history` (old plans, logs), `not-docs` (prompts, fixtures, content,
    vendored text), `generated`, or `edit: upstream`;
  - a file agents must not edit without a yes → a rule with `edit: protected`.
  Leave **no markdown file unmapped**. A folder becomes a glob (`docs/` → `docs/**/*.md` in
  `files`, `vendor/` → `vendor/**` in a rule); a path has no leading `/`. The project's own
  handlers, skills and steering files are tracked. Keep the seed's rules for `cortex-tasks/`,
  the tracker and `AGENTS.md`. Add `read-first` rows only where the project already has a doc that must be read
  before touching a path. Leave `check` and `known-problems` empty.

Present the whole proposed `AGENTS.md` for confirmation, then write it.

### 6. Wire the tools

| Tool | Loads `AGENTS.md` through | Do |
|---|---|---|
| Claude Code | `CLAUDE.md`, one line: `@AGENTS.md` (shipped) | Nothing |
| Kiro | By itself, with `.kiro/steering/` | Nothing |
| Codex | By itself | Nothing: the file's first paragraph sends it to the Cortex rules |
| Kilo | `kilo.json` `instructions` (shipped) | Nothing |

### 7. Verify

- [ ] No `INSTALL:` comment remains in `AGENTS.md` (`grep -c 'INSTALL:' AGENTS.md` prints 0).
- [ ] § Categories has one row per project domain; every path exists on disk.
- [ ] Every glob in `files`, `rules` and `read-first` matches at least one file. (The seed's rule
      for the tracker matches nothing until the first open item makes the file.)
- [ ] Every markdown file git tracks or would track is tracked, under a rule, or in
      `cortex/manifest.txt`.
- [ ] `CLAUDE.md` is the one line `@AGENTS.md`.

Report a summary. Then tell the user, once: the project has no doc check yet; `cortex-docs`
§ The doc check can build one in the project's own test suite. Build it only on their yes.

## Troubleshooting

| Issue | Resolution |
|-------|------------|
| § Categories empty | Re-run step 3 (the scan may have missed source dirs) |
| A category path doesn't exist | Verify on disk; remove or correct |
| A category's prefix isn't its task folder | Say so in one line under the table |
| A map glob matches nothing | Remove it, or correct the path |
