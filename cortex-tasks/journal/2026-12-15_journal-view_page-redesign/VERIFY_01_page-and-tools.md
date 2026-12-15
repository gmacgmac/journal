# VERIFY_01_page-and-tools: Final Verification

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md)  
> **Plan**: [PLAN.md](./PLAN.md)

---

## Objective

Prove, as someone who did not write it, that the page matches the mock-up and GM's decisions, that a bot can work the
journal from memory, and that every doc still tells the truth.

---

## Context

Run by an agent that wrote none of this set's code. It may run once FE_01 to API_04 are done, and again after FE_05;
each run gets its own `### Run N` block. Fix nothing here: report it.

---

## Inputs

- **Files to modify**: this file's notes; `doc-audit.md` in this folder
- **Files to reference**: PLAN.md § Decisions (D1 to D16, P1 to P4); `docs/design/mockup/journal-layout.html`;
  every task's notes; `docs/specification/plugin.md`
- **Skills**: `cortex-docs`

---

## Steps

1. [ ] **Decisions.** For each of D1 to D16, say where the product meets it (a file and symbol, or what you saw on the
   dev page) or how it falls short. For each of P1 to P4, say whether it was followed or changed, and whether GM was asked.
2. [ ] **The page, by eye.** On the dev page beside the mock-up: light and dark, two palettes, each face, both date
   places, compact on and off, at 850px, 560px and 400px. Look for anything off its line; measure the to-do boxes
   (D7) as FE_01's step 6 says.
3. [ ] **The page, by hand.** With a keyboard only, then a pointer: add an entry, a timed entry, an entry between two
   others and a page; leave each empty once and check nothing stays (D9); retime, retitle and drag an entry; tick a
   box; stage an entry and a day for chat; undo each.
4. [ ] **A bot from memory.** Through the tools only, on a scratch data folder: read a week; rewrite a three-paragraph
   entry in one call; retime it; then, with the ids you already hold and no new read, change it again and delete it.
   Write an entry straight into a day file with no id, read it, save anything to that day, and check the id you were
   first told still names it (D15, D16).
5. [ ] **A plain file.** Open a day file with markers in a plain Markdown preview: no id shows. Remove a marker by
   hand: the day still reads with no problems.
6. [ ] **Design choices.** Did any task make a design choice its file did not make? List each.
7. [ ] **The doc audit** (`cortex-docs` § The doc audit): every doc that cites what this set changed, with a verdict
   per row, in `doc-audit.md`.
8. [ ] `npm test`, `npm run check`, `npm run build:plugin`: paste each result's last lines.

---

## Validation

- [ ] Every decision has a verdict; every shortfall is a `REQUESTS` line, not a fix
- [ ] `doc-audit.md` exists and every row has a verdict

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
