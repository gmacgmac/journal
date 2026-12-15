---
name: cortex-route
description: "Route inbound content or a change to its handler: retrieve, classify by category (AGENTS.md § Categories), resolve the handler per router § Resolution, then execute or look up. Use for \"route this\", \"process inbound\", \"route the last change\", \"which handler processes X\", or when a file is dropped in cortex/INBOX/."
---

# Route

> **Version**: 2.1 | **Updated**: 2026-12-08

Route a single item on demand — retrieve it, classify it, find the right handler, and either execute or report.

## Recognised triggers

- "route this" / "route `<path>`"
- "process inbound"
- "route the last change"
- "which handler processes X"
- A file appearing in `cortex/INBOX/`

## Steps

### 1. Retrieve

Resolve what "this" is:

| Source | Resolution |
|--------|-----------|
| `cortex/INBOX/` file | Newest file in the drop zone (or the one named) |
| Pasted / attached content | Use directly |
| Stated path | Read the file |

### 2. Classify

- **Category**: the longest path match in `AGENTS.md` § Categories. Cortex's own files (a kernel file, `AGENTS.md`, the tracker) have none.
- **Intent**: file new / retire / verify-change / investigate / search / format / unknown.

### 3. Identify handler

**Resolve per `router.md § Resolution`**: safety-first → classify → check `AGENTS.md`
§ Handlers for a category/intent override → else default to the doc check and doc audit
(`cortex-docs`) → else Collaborative Resolution. Do not restate the algorithm; follow § Resolution.

### 4. Act

| Mode | Behaviour |
|------|-----------|
| **Execute** (default) | Invoke the handler. Its commit records the outcome (`cortex-change-protocol` § After editing). |
| **Lookup** ("which handler…") | Report the handler + category as text. Do NOT execute. |
| **Verify a change** ("route the last change", "verify this", "check for doc drift") | Resolve per § Resolution first: a handler linked for the change's category in `AGENTS.md` § Handlers runs. Then `cortex-docs`: the project's doc check if it has one, and the doc audit over that change (`references/doc-audit.md` § On request). |
| **Ambiguous / no handler** | Apply the **Collaborative Resolution Protocol**: Interactive → clarify / accept-guess / defer / create-handler / link-handler. Unattended → add a tracker row and defer. Never hard-stop. |

### 5. Report

Brief summary: what it was, which handler, what happened (or, in lookup mode, just the answer).

---

> This skill is the **explicit, triggered** intake path — including for `cortex/INBOX/`.
