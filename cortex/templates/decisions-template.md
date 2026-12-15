# Decisions log: format and rules

> **Managed.** This file describes the format; it is not the log. The log itself is
> `cortex-tasks/DECISIONS.jsonl`, unless `AGENTS.md` § Records names another path. When to write
> a line: `cortex-change-protocol` § Decisions.

The log is a JSON Lines file: **one decision per line, each line one complete JSON object.**
It has no header and no comments. It only grows.

## Starting the log

Create the file with its first decision as line one. Nothing else goes in it.

```json
{"id": "ADR-0001", "date": "YYYY-MM-DD", "decision": "<what was decided, as the rule now in force>", "why": "<the reason: the constraint, the evidence, the trade-off>", "rejected": ["<an alternative that was considered and not chosen>"], "by": "<who decided>", "links": ["<tracker row, task file, doc or earlier decision>"]}
```

## The fields

Every line has all seven, in this order.

| Field | Type | Rule |
|---|---|---|
| `id` | string | `ADR-` and four digits. The next free number: one more than the highest in the file. Never reused, even after a decision is superseded |
| `date` | string | `YYYY-MM-DD`, the day the decision was made |
| `decision` | string | One sentence. State the rule now in force, so it can be read alone: "Sessions expire after 30 minutes idle", not "We discussed session length" |
| `why` | string | One to three sentences. The constraint, evidence or trade-off that settled it. This is what stops the question being re-opened |
| `rejected` | array of strings | Each alternative that was considered and not chosen, with its reason if short. `[]` if there was none |
| `by` | string | Who decided: a role or initials, and where if useful ("owner, review card Q12"). Never personal details |
| `links` | array of strings | What it relates to: a tracker row id, a task file, a doc, an earlier decision. `[]` if nothing |

## Rules

1. **One line, valid JSON.** No line breaks inside a value, no trailing comma, UTF-8, a newline
   at the end. Check it parses before you commit.
2. **Append at the end.** Never edit, reorder or remove a line.
3. **A decision that changes is a new line.** Its `links` names the old one
   (`"supersedes ADR-0007"`). The old line stays as it is: it was true on its date.
4. **Record it when it is made**, in the same change that acts on it. A decision written up
   later is a guess at what was meant.
5. **Only the owner's decisions.** A choice an agent made alone inside a task goes in that task's
   notes. If it deserves to be a decision, ask the owner, then record their answer.
6. **Cite by id.** Docs, tasks and commit messages write `ADR-0007`; they never copy the text.
7. **Two branches took the same id?** The branch not yet published renumbers its own line to the
   next free number, and its references follow. That is the one exception to rule 2, and only
   for a line that has not been published.

## What is worth a line

| Record it | Leave it out |
|---|---|
| An approach chosen over another ("server-rendered pages, not a single-page app") | A routine edit or bug fix |
| A trade-off accepted ("slower builds, in exchange for reproducible ones") | Something the code or a doc already states |
| A policy ("no dependency without a pinned version") | A preference with no alternative on the table |
| A "we won't do that", with the reason | Current state, progress or plans: those are the tracker's |

## Reading the log

```bash
grep -i "session" cortex-tasks/DECISIONS.jsonl            # find decisions on a subject
tail -n 5 cortex-tasks/DECISIONS.jsonl                    # the latest five
grep -c "" cortex-tasks/DECISIONS.jsonl                   # how many
```

Search it before proposing a change of direction. If a line already settles the question,
follow it, or ask the owner whether to supersede it.

## In the docs map

The seed map holds the log as `kind: history, edit: append-only`: true as of each line's date,
never rewritten. A project's doc check can enforce that no old line changed and no id repeats
(`cortex-docs` `references/doc-check.md`).
