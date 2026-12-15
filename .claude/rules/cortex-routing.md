> **Version**: 4.1 | **Updated**: 2026-12-08

## Routing Rule

`AGENTS.md` (switches, categories, handlers, docs map) is **resident**: every tool loads it.
`cortex/router.md` (the resolution mechanics) is **on-demand** — load it the moment you must
classify or route an item. Whenever you route, **resolve per `router.md § Resolution`** — never
guess a skill, and never restate the algorithm.

### Keyword triggers (explicit user routing requests → run `/cortex-route`)

| User says | Mode | Action |
|---|---|---|
| `route this` / `route <path>` / `route this data` | execute | classify → find handler → run it |
| `process inbound` | batch | sweep `cortex/INBOX/`, route each file |
| `route the last change` (or `verify this`, `check for doc drift`) | execute | the doc check and the doc audit over that change (`cortex-docs`) |
| `which skill handles X` / `what handles X` | lookup only | answer in text — do **not** execute |

### Implicit routing (no keyword needed)

- Before modifying a doc or a kernel file → `cortex-change-protocol.md` § Before editing.
- A task set closes → the doc audit runs (`cortex-docs`): in its VERIFY task if it has one, else
  per `cortex-task-exe` § The doc audit at close. A handler linked for the change's category in
  `AGENTS.md` § Handlers runs too.

### Ambiguity & fallback

When classification/routing is ambiguous or there's no handler, follow the **Collaborative
Resolution Protocol** in `router.md` (interactive menu, or a tracker row and defer when unattended).
A tracker row is a recorded outcome, not a wall. **Never silently pick or drop.**
