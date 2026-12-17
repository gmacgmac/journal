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

### Run 1

**Done**
1. Spoken names (D28): `headerSpecOf` (`src/view/header.ts`) gives the toggle, Page and PDF `ariaLabel` = the name `controlsOf` already makes for the toolbar (`ToolbarControl.name`): "Day, switch to Journal" / "Journal, switch to Day", "Add a page", "Save as PDF…". No new word. The day control has none (the card names three).
2. One toggle width (D26): the toggle's `possibleLabels` is `["Journal", "Day"]`, said from the words file, in both views.
3. Stand-in (`dev/header.ts`, `dev/dev.css`): `aria-label` is `ariaLabel` when given; the title stays the label. `possibleLabels` lays every word in one grid cell (`.dev-hc-held`, unseen copies `.dev-hc-spare`, `aria-hidden`) so the widest sets the width and the shown word is centred. `fit` takes BotVolt's floor: per control id, the tightest form it has had (`words`, `stacked`, `icon`), applied before the unchanged steps, cleared when the bar's width changes, dropped for an id that leaves the list.
4. `docs/specification/plugin.md` § The app's header: the two additions, the proving tests, and the FE_05 line about the stand-in's fit.

**Tests** (`tests/view/header.test.ts`, written before each step and failing): names in Journal and in Day; the toggle's widest words; both inside `HEADER_LIMITS`; the stand-in's `aria-label`, title and held width; the floor (Journal, Day, Journal gives nothing back; a new width starts again) over a faked bar width.

**Measured** on the dev page (own port, copy of the data), stand-in header, 850px and 400px: the left and right edges of the toggle, Page and PDF.
- 850px: Journal, Day, Journal, Day all identical (toggle 571 to 658.9, Page 664.9 to 738.1, PDF 744.1 to 812); words everywhere.
- 400px: after the first switch to Day, Journal and Day are identical (toggle 202.1 to 290, Page 296 to 326, PDF 332 to 362; Page and PDF as icons). The very first Journal, before any switch to Day, is wider (Page and PDF in words, toggle 121 to 208.9): the one move BotVolt states as its limit (the memory starts when Day is first shown).
- Spoken names read back from the page: "Day, switch to Journal", "Add a page", "Save as PDF…".

**Run**: `npm test` 451 pass; `npm run check` clean; `npm run build:plugin` ok. Dev server on 5193 untouched; mine on 5194 stopped, `temp/` removed.

**Caught Beyond the Brief**
- BotVolt's note says an `ariaLabel` should start with the label. Page's and PDF's names ("Add a page", "Save as PDF…") do not start with their labels ("Page", "PDF"); the card says to reuse the toolbar's names, so they are. Someone who says "Page" to a voice control may not match. Open for GM: words for "Page. Add a page" and "PDF. Save as PDF" would be new words.
- The stand-in does not close a pop-up on the click that a closing press becomes (BotVolt's item 1, D27); not in this card.

**Skill, tools, manifest, the bot's words**: unchanged.

**Status**: Completed
