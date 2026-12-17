# FIX_11_spoken-names-and-width: Spoken Names And One Toggle Width

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md) · **Plan**: [PLAN.md](./PLAN.md)
> **Card:** every decision is made here. Need one that isn't? Stop and return `BLOCKED`, naming it.
> **Rules:** PLAN.md House Rules and the project's standing rules · touch only the files below ·
> no breaking change without the user · no PII in examples · as a sub-agent, no git commands that change state.

**Blocked until** BotVolt's contract gives a header control an optional spoken name and a way to keep the width of its
widest word, and `npm run sync:nclite` has brought it here. Build to the names that landed
(`src/vendor/plugin-host/plugin-host.ts`), never to the ones in this file.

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
3. **The stand-in** honours both, as BotVolt's `docs/plugins.md` § Panes says it draws them.

**Proof**
- Write first, each failing before its step: each item's spoken name in Journal and in Day; the toggle's widest words.
- Measure on the dev page with the stand-in at 850px and 400px: the toggle's left and right edges are the same in
  Journal and Day (within 1px).
- Run: `npm test`, `npm run check`, `npm run build:plugin`. All green.
- On the page: as FIX_10.

**Stop if**
- BotVolt's fields do not cover one of the two steps.

---

## Implementation Notes

_Written in full by the executor. Never capped. Re-run? Add a `### Run N` block below the last one._

**Status**: Blocked
