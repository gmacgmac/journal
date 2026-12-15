---
category: [from AGENTS.md § Categories]
type: tracker
status: active          # active | paused | archived
created: YYYY-MM-DD
last_updated: YYYY-MM-DD
scope: [One line: what this tracker covers]
keywords: [keyword1, keyword2, keyword3]
---

# [Name] — Tracker

> **A list of open items.** A row is a note, not an instruction. This file is live state only. The history of what landed is the
> task files under `cortex-tasks/` plus the git history. Decisions, architecture and detail
> belong elsewhere. Keep it short — aim for under ~250 lines.

---

## How this file works

1. **The owner decides what is worked, and when.** Work that is taken on goes into a Cortex
   task, one item at a time or similar items batched, or into a trivial change.
2. **On completion, delete the row** and its detail block. Never strike through or mark done.
3. **A row is removed when a completed task references it** (the task's `tracker:` field), when
   a trivial change fixed it, or when the owner says it is settled. The
   commit that acts on a row names its ID: that commit is the record.
4. **A dropped item** (duplicate, won't do, no longer matters) is deleted, and the commit that
   deletes it says why: `Dropped {ID}: {reason}`.
5. **IDs are stable and never reused.** The prefix is the bucket the item started in; an item that
   moves bucket keeps its ID. Cross-reference by ID and title. For the next free number, check
   the deleted rows too: `git log -p -- <this file>`.
6. **New items land in the bucket that matches**, not at the bottom.
7. **A problem found outside the current task, or a question nobody was there to answer, becomes a row**: the problem and an example. Add a
   solution if known — "unknown" is a valid answer. A sub-agent names it in its return block;
   the orchestrator adds the row.
8. **A workaround is recorded when it is taken**, with how it ends.

**Buckets** answer *when does this hurt*, not *how hard is it*. The shape of this file is the
project's: rename, replace or drop buckets freely. Keep an ID on every row.

| Bucket | Prefix | Means |
|---|---|---|
| **Urgent** | U | Blocks the current milestone, loses data, or is the first thing a user sees fail |
| **Near Term** | N | Bites soon in real use |
| **Medium Term** | M | Real debt with a known shape; costs more the longer it waits |
| **Long Term** | L | Needs something else to exist first, or is a bet |
| **Parked** | — | Waiting on a gate: a proof, a validation, a decision made elsewhere. Keeps its original ID |
| **Workarounds** | W | Shortcuts taken on purpose, to resolve or ratify |

---

## Status — YYYY-MM-DD

Last task audit: [YYYY-MM-DD, set by `cortex-task-audit`; keep this line when you rewrite the text below]

[At most 5 sentences, overwritten on every close-out. Where things stand and what the next move
is. No counts or progress figures.]

---

## URGENT

| ID | Item | Why | Source |
|---|---|---|---|
| U1 | [Short title] | **Problem:** … **Example:** … **Solution:** … or unknown | [who/what raised it, date] |

## NEAR TERM

| ID | Item | Why | Source |
|---|---|---|---|

## MEDIUM TERM

| ID | Item | Why | Source |
|---|---|---|---|

## LONG TERM

| ID | Item | Why | Source |
|---|---|---|---|

## PARKED

| ID | Item | Waiting on | Source |
|---|---|---|---|

### U1 — [title] (optional detail block)

[Only when a row needs context. About 15 lines at most; anything longer belongs in a task file.]

---

## WORKAROUNDS

| ID | Shortcut | Why taken | How it ends |
|---|---|---|---|
| W1 | [What was done instead] | [Why] | [The fix, or "ratify as the design"] |
