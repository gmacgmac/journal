# Cortex — Router

> **Version**: 6.1 · **Managed** · **On-demand** (loaded by a skill or reflex when something
> must be routed — NOT resident every turn).
> Labels in, handler out. It does NOT index skills (skill descriptions do that). It owns only
> what description-matching cannot: the resolution algorithm, safety routes, and the unknown-item
> fallback. Categories, their paths and handler links → `AGENTS.md`.

## What the router owns (and nothing else)
1. **The resolution algorithm** — the one canonical statement of classify → override → default → fallback.
2. **Safety routes** — deterministic; must never depend on a fuzzy description match.
3. **The unknown-item fallback** — the Collaborative Resolution Protocol.

## Safety routes (fire on the rule, never on a description match)
| Trigger | Route |
|---|---|
| Change to a kernel file (`cortex/manifest.txt`) | **Don't**, in a project: report upstream. In the template repo: edit → bump `Version`. Git is the history |
| Change to `AGENTS.md` | The owner's yes first |
| Retire / delete existing content | Delete it; the commit says what was retired and why. Git keeps it. Repoint whatever referenced it |

## Resolution (canonical — the only statement of this algorithm)

For any item to route (an inbound file, a change to verify, an explicit request):

1. **Safety first.** Apply any safety route above that matches.
2. **Classify.** The category is the **longest / most-specific path match** in `AGENTS.md`
   § Categories. Cortex's own files (a kernel file, `AGENTS.md`, the tracker, the decisions log)
   have no category: the safety routes cover them. Anything else that cannot be classified →
   step 5.
3. **Override.** If `AGENTS.md` § Handlers links a handler for this category/intent → use it.
4. **Default.** Otherwise → the doc check and the doc audit over the change (`cortex-docs`).
5. **Fallback.** Unresolved → Collaborative Resolution Protocol (below). Never silently pick or drop.

> Consumers (skills, rules, docs) reference this section — *"resolve per `router.md` § Resolution"* —
> and MUST NOT restate the algorithm.

## Collaborative Resolution Protocol (the unknown-item fallback)

A tracker row (`cortex-change-protocol` § Open items) is a **recorded outcome, not a wall**. Collaborate to a decision *before*
deferring; add the row and defer only when genuinely unattended (a batch run, no human watching).

- **Interactive** — surface the ambiguity precisely (category? intent? no handler?), then offer:
  **Clarify** (1–2 targeted questions) · **Accept best guess** (note the assumption) ·
  **Defer** (a tracker row) · **Create a handler** (scaffold from
  `cortex/templates/handler.md`, give it a non-`cortex-` name, link it in `AGENTS.md` § Handlers) ·
  **Link an existing handler** (add the row). The outcome is recorded by the commit that acts
  on it.
- **Unattended batch** — add a tracker row naming the intent/category +
  proposed options, and continue.

> Grow the system by **linking** handlers in `AGENTS.md` § Handlers — never by embedding logic here.
> User-facing intents ("do X") are matched by skill descriptions, not enumerated here.
> `AGENTS.md` is the owner's file: a new row there needs their yes.
