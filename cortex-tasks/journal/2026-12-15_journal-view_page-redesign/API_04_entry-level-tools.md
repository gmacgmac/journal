# API_04_entry-level-tools: Entry-Level Tools

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md)  
> **Plan**: [PLAN.md](./PLAN.md)

---

## Objective

Let a bot change or remove a whole entry in one call, carry on from a write without reading again, and learn from the
skill how blocks work.

---

## Context

A bot that exercised the five tools (`TOOL_NAMES`, `src/engine/tools/schemas.ts`) on 2026-12-14 reported these. None
has been checked against the code yet:

1. Each paragraph is its own block and the skill does not say so; replacing or deleting a multi-paragraph body with its
   full text fails. Shortening one entry took four calls.
2. An entry's id changed when its heading was retimed; the next edit failed on the old id. (FMT_03 fixes the cause.)
3. No way to delete an entry: block by block, then the heading refuses ("writing must sit under an entry's time"),
   leaving an empty entry only the page could remove.
4. One version round trip per block makes restructuring slow.
5. On a text-match failure, the refusal gives no hint of what is there.

**Read FMT_03's notes in TASK-STATUS.md before starting.**

---

## Inputs

- **Files to modify**: `src/engine/tools/schemas.ts`, `index.ts`, `write.ts`, `read.ts`, `result.ts`, `check.ts`;
  `words/words.json`; the skill's source (found from `skill` in `src/manifest.ts` and `tests/skill.test.ts`);
  `src/manifest.ts` if the tools list is not derived; `src/seam-types.ts`; `tests/tools.test.ts`,
  `tests/skill.test.ts`, `tests/manifest.test.ts`; `docs/specification/plugin.md` (§ Tools, § The skill)
- **Files to reference**: `src/store/edits.ts` (`plan`, the edit kinds); `src/format/entries.ts`
- **Shared artifacts to reuse**: FMT_03's entry id functions from `src/format/index.ts`. Import; do not re-create.
- **Skills**: `cortex-architecture`, `cortex-docs`

---

## Steps

1. [ ] **Check the report.** For each of the five findings, say in your notes whether the code confirms it, citing the
   file and symbol. A finding the code refutes is not built.
2. [ ] **Replace a whole entry.** One tool takes a day, an entry id, the day's version and the entry's new writing as
   Markdown, and replaces everything under the heading. Decide whether it may also set the time and title, and write
   the choice down; one call must be able to shorten or rewrite an entry.
3. [ ] **Delete a whole entry.** One tool removes the heading and everything under it, marked destructive as
   `delete_block` is. The refusal a bot meets when it tries to remove a heading names this tool.
4. [ ] **Every write answers with what it wrote.** The entry's id, the day's new version, and the keys of the blocks
   it wrote or left in that entry, so the next call needs no read. Find what a write's answer carries today (`save`
   and its `at` and `removedFrom`, `src/engine/tools/write.ts`) and add only what is missing.
5. [ ] **A refusal that helps.** When the given text matches no block, the refusal quotes the start of the nearest
   block of that entry, within a small bound, so a typo is seen at once.
6. [ ] **The skill.** It says, in the bot's terms: each paragraph, list and quote is one block; an entry's id does not
   change; a block's key changes with its text; change or remove a whole entry with the entry tools. Keep to the
   skill's budget (`tests/skill.test.ts`); every answer still fits the reply limits (`tests/budget.test.ts`).
7. [ ] **Words, schemas, proof.** Every description and refusal is a words key. Tests run each tool: a three-paragraph
   entry rewritten in one call; an entry deleted in one call with nothing left behind; two writes in a row with no read
   between; a mistyped anchor refused with its hint; the old five tools answering as before.
8. [ ] **The spec.** Bring § Tools and § The skill in line. Note for GM, in your notes, the new tool names: nclite may
   have to allow them when it next vendors the Journal.

---

## Validation

- [ ] `npm test`, `npm run check`, `npm run build:plugin` clean
- [ ] The built manifest lists the tools the code serves, and the skill names only tools that exist

---

## Implementation Notes

_To be completed by agent after task completion._
_Re-run? Add a `### Run N` block below the last one; never overwrite an earlier run._

**Status**: Pending  
**Completed**: YYYY-MM-DD HH:MM  

### Changes Made
- 

### Issues & Resolutions
- 

### Caught Beyond the Brief
- None / [what you noticed that this task didn't ask about]

### Deviations from Plan
- None / [Describe if any, and why approved]
