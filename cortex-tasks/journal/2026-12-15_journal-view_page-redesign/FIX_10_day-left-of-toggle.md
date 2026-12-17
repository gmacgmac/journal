# FIX_10_day-left-of-toggle: The Day To The Toggle's Left

> **Parent**: [TASK-STATUS.md](./TASK-STATUS.md) · **Plan**: [PLAN.md](./PLAN.md)
> **Card:** every decision is made here. Need one that isn't? Stop and return `BLOCKED`, naming it.
> **Rules:** PLAN.md House Rules and the project's standing rules · touch only the files below ·
> no breaking change without the user · no PII in examples · as a sub-agent, no git commands that change state.

**Objective:** In the app's header, the day sits to the toggle's left, so the toggle, Page and PDF stay where they are
between Journal and Day (D26). The Journal's own toolbar does not change.

**Files**
- `src/view/header.ts` (`headerSpecOf`): the header's list only; `controlsOf` (`src/view/toolbar.ts`) keeps D12's order
  for the Journal's own toolbar
- `dev/header.ts` (`standInHeader`): the dev page's stand-in header
- `tests/view/header.test.ts`
- `docs/specification/plugin.md` (§ The view): only the claims these steps make untrue

**Steps**
1. **The order** (D26). In Day, `headerSpecOf` lists the day first, then the toggle, then Page, then PDF. Both keep the
   one `group`, so the app still draws them joined. In Journal the list is as now.
2. **The stand-in keeps its controls.** Today the stand-in draws every control again when the list is set again, so
   focus given back to the day control after a pick lands on the page body (VERIFY_01 run 3). Keep a control's element
   when an item with its id is still in the list, and update it in place; draw only new ones; remove only gone ones.
3. **Comments** in `header.ts` say why the header's order differs from the toolbar's: the app's row ends at the right
   (BotVolt, GM 2026-12-16), so the day grows leftward and nothing else moves (D26).

**Proof**
- Write first, each failing before its step: in Day the list's ids run `day`, `view`, `page`, `pdf`; in Journal
  `view`, `page`, `pdf`; the toolbar's `controlsOf` order is unchanged; on the stand-in, after a day is picked in the
  day panel, focus is on the day control (`document.activeElement`), and the control's element is the same one as before
  the pick.
- Measure on the dev page with the stand-in header at 850px and 400px: the toggle's right edge, and Page's and PDF's
  left edges, are the same in Journal and in Day (within 1px). Report the numbers.
- Run: `npm test`, `npm run check`, `npm run build:plugin`. Passing looks like: all green, more tests than the 444 before.
- On the page: the owner's dev server is running on 127.0.0.1:5193 in their terminal. Never stop it. Run your own on
  another port (5194 has been used) over a copy of `dev/data/`; diff `dev/data/` before and after (`diff -r` clean).

**Stop if**
- The app could no longer draw the day and the toggle joined in this order (read `src/vendor/plugin-host/plugin-host.ts`
  `HeaderItemBase.group`).

---

## Implementation Notes

_Written in full by the executor. Never capped. Re-run? Add a `### Run N` block below the last one._

**Status**: Completed

- **Step 1**: `headerSpecOf` (`src/view/header.ts`) moves the day item ahead of the toggle after building the toolbar's list; same `group`. `controlsOf` untouched (a test holds its order).
- **Step 2**: `standInHeader` (`dev/header.ts`) keeps each control's element by id (and each group's), updates it in place (its click reads the latest item), draws only new ones, removes only gone ones, moves only what is out of place (a moved element loses focus). Add to chat and the cog are drawn once. The pop-up's `aria-expanded` now survives a list set again.
- **Step 3**: comments in `header.ts` give the reason (app's row ends at the right; the day grows leftward).
- **Tests** (`tests/view/header.test.ts`): the Day order and the two later tests moved to index 0; new: toolbar order unchanged; stand-in keeps the element and focus after a pick; stand-in draws only new and removes only gone. The stand-in test runs the real `dev/header.ts` on the fake DOM with `CSS` and `ResizeObserver` stubbed. Written first; the stand-in two and the order ones failed before their steps.
- **Gates**: `npm test` 447 of 447 (was 444), `npm run check`, `npm run build:plugin` green.
- **Measured** on the dev page (own server, port 5194, own copy of data), stand-in header, Journal then Day, left and right edges in px:
  - 850px: toggle right 658.9 and 658.9; Page left 664.9 and 664.9; PDF left 744.1 and 744.1. Equal.
  - 400px: toggle right 208.9 in Journal, 290.0 in Day; Page left 214.9, 296.0; PDF left 294.1, 332.0. NOT equal: short of room the stand-in drops the words of controls with an icon in Day (the toggle goes from 87.9 to 66.2 wide, Page and PDF to icons), so everything right of the day shifts. This is the width the card leaves to FIX_11 (D28, one toggle width), not the order; nothing in this card's files fixes it.
  - In the browser: day panel opened, a day picked: the day control is the same element, shows the new day, and has focus; the pop-up closed.
- **Docs**: `docs/specification/plugin.md` § The app's header: the order paragraph and the table's row order; the open-question bullet about the toggle moving now states the 850px measure and the 400px remainder.
- **dev/data check**: the diff against my own copy was not clean because the owner's server (5193) was writing to `dev/data/` meanwhile (ids added, text typed in 2026-11-07.md). My server read and wrote only its own copy (`DATA` pointed at it). Not provable as a clean diff, so said here.
- **Caught Beyond the Brief**: none.
