# FIX_11_spoken-names-and-width: Spoken Names And One Toggle Width

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md) · **Plan**: [PLAN.md](./PLAN.md)
> **Card:** every decision is made here. Need one that isn't? Stop and return `BLOCKED`, naming it.
> **Rules:** PLAN.md House Rules and the project's standing rules · touch only the files below ·
> no breaking change without the user · no PII in examples · as a sub-agent, no git commands that change state.

**Unblocked (planner, 2026-12-17).** BotVolt landed both fields on its main (`a477f186b`, ADR-0564); the contract is
synced here (BotVolt `0d62748c7`). The names: `HeaderItemBase.ariaLabel` (the spoken name; start it with the label,
at most `HEADER_LIMITS.ariaLabelChars`) and `HeaderItemBase.possibleLabels` (the words the control may show; the host
holds it at the widest, at most `HEADER_LIMITS.possibleLabels` entries). A bad value drops the whole item, so stay
inside the limits. Read BotVolt's `docs/plugins.md` § Panes in /Users/dev/AI/nclite (read only) for how it draws them.

**Objective:** In the app's header each control is heard by what it does (D28), and the toggle keeps one width in
Journal and in Day (D26).

**Files**
- `src/view/header.ts` (`headerSpecOf`), `dev/header.ts` (`standInHeader`), `tests/view/header.test.ts`
- `words/words.json` only if a spoken name has no word yet: the Journal's own toolbar already speaks these (reuse them)
- `docs/specification/plugin.md` (§ The view): only the claims these steps make untrue

**Steps**
1. **Spoken names** (D28). The toggle, Page and PDF carry the spoken names the Journal's own toolbar gives them today
   (the toggle: the view on show, then the one a press goes to). What shows does not change.
2. **One toggle width** (D26). The toggle asks for the width of its widest word: "Journal" and "Day", in the words
   the person reads.
3. **The stand-in** honours both, as BotVolt's `docs/plugins.md` § Panes says it draws them, and follows BotVolt's
   fit rule: at one pane width a control never gets a roomier form than the tightest it has had there (cleared when
   the width changes), so the 400px case FIX_10 measured holds still after the first switch to Day.

**Proof**
- Write first, each failing before its step: each item's spoken name in Journal and in Day; the toggle's widest words.
- Measure on the dev page with the stand-in at 850px and 400px: the toggle's left and right edges, and Page's and
  PDF's, are the same in Journal and Day (within 1px), after the first switch to Day.
- Run: `npm test`, `npm run check`, `npm run build:plugin`. All green.
- On the page: as FIX_10.

**Stop if**
- BotVolt's fields do not cover one of the two steps.

---

## Implementation Notes

_Written in full by the executor. Never capped. Re-run? Add a `### Run N` block below the last one._

**Status**: Pending
