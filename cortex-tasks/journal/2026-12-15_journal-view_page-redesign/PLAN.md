# Page Redesign, Header Controls And Stored Entry Ids - Plan

> **Status Doc**: [TASK-STATUS.md](./TASK-STATUS.md)  
> **Created**: 2026-12-15
>
> One page, not counting Decisions. Rules by reference, never copied in.

---

## Problem

In nclite's pane the Journal reads at book scale: a 25.6px date in the accent on every day, about 125px between days,
a 62px column kept for times most entries lack, a sheet on a desk that costs 152px of width, and Literata semibold
headings GM does not like (`src/view/css/root.css`, `sheet.css`). The Journal's toolbar is a second bar under the
app's header. A bot that edits through the tools holds entry ids that change on every heading edit, because an id is
the hash of the heading's text (`keyedBlocks`, `src/format/blocks.ts`; `entriesOf`, `src/format/entries.ts`), and it
has no way to replace or delete a whole entry.

The target page is the mock-up `docs/design/mockup/journal-layout.html` (choose "Proposed"; its dials are the
mock-up's own, not the product's).

---

## Solution

1. **The page** (FE_01): the pane is the page (no sheet on a desk); the date in the margin or over the day; month
   lines; one left edge; times at the line's end; smaller type; a choice of four faces, shipped as local font files.
2. **Adding and editing in place** (FE_02): one line under each day holds the add controls and takes no room; a plus
   between entries; a time offered on an untimed entry; Add to chat on an entry and on a day.
3. **Stored entry ids** (FMT_03): one id per entry, kept in the day file on the entry's heading line, so it survives
   any edit. An entry written with no id gets one.
4. **Entry-level tools** (API_04): replace and delete a whole entry; every write answers with what it wrote; the
   skill says how blocks work.
5. **The app's header** (FE_05): once nclite gives `host.header`, the Journal hands it its controls and its own
   options, and stops drawing its own toolbar there. Waits on nclite's task
   `2026-12-15_botvolt-app_plugin-pane-header-and-appearance`.

---

## Decisions

GM's rulings, 2026-12-14 and 2026-12-15, quoted.

**The page**
- D1. Settled settings, the defaults: "face Figtree, titles in Bricolage Grotesque, date in the margin, days open, text
  15px, gap between days 64px".
- D2. Faces on offer, in this order: "bricolage & figtree / bricolage / literata / App's font".
- D3. "We should not load our [fonts] from Google. Just load them from the app or locally."
- D4. "for the date, there's the in the margin and over the day option. I think they should be options in the settings,
  in the cog". Compact days is an option there too.
- D5. The weekday under the day number: "every day should be center aligned".
- D6. "we're leaving a gap for the paper, and I don't think that we need to be doing that."
- D7. To-dos: "the checkboxes and the text that follows on that row, they're not aligned. So that's very, very, very
  critical is that these things are aligned."

**Adding**
- D8. "when we are not hovering that line down below, we shouldn't be able to see the plus entry plus. We'll just see
  the plus, and then when you hover the plus, you'll see the options". The options: Entry, an entry timed now (shown
  as the time, GM found "Entry with time" too long), and Page where a day was skipped.
- D9. A new entry left empty goes away on Esc: "when I escape and I haven't entered anything, it doesn't delete. And
  so it should".
- D10. Add to chat moves off the header: "it's better that we go the plus. Cover an item that we can add to chat like
  that."

**The header and the cog**
- D11. "the app should draw header controls from the list the plugin gives". A plugin may still have its own header.
- D12. Journal and Day are one control: "It should toggle between journal and day"; in Day, "day on the left with a
  drop down on the right for which day".
- D13. Short of room, the date stacks, both lines "the same size text and the same style", "center align[ed]"; the
  row never wraps, and the header and its controls keep one height in Journal and in Day ("the whole header kind of
  gets taller... the journal button gets bigger as well": not wanted).
- D14. Colours and light or dark are the app's, per pane: "for the cog, I would like that to work for every plugin. So
  that would be a host-based feature". The Journal builds none of it; it already follows `--host-*`.

**Ids and the bot's tools**
- D15. "The ID should remain unless that item is removed completely". "it needs to be within the markdown". One stored
  id per entry, not per block (GM: "YES").
- D16. "We should be able to support the addition of other entries directly in the markdown by an agent... it won't
  necessarily have any identification numbers yet."

**After the first verification (2026-12-16)**
- D17. "Let's get all of this fixed. Yeah, I want this journal perfect, ready to go." Covers VERIFY_01's findings and
  the open questions put to GM with a recommendation, built as P5 to P8 below.
- D18. On the id marker: "if a user chooses to export, we can always clean that up... just make sure that there is a
  key that we can... key on to be able to remove it". Met: one form (`readId`, `writeId`, `src/format/blocks.ts`) and
  `withoutIds` (`src/format/entries.ts`).
- D19. Models: the planner picks, per task, the least capable model that will do it well, and records the model and the
  reason at dispatch (TASK-STATUS.md § Dispatch record). The top tier needs a named reason.

**After the second verification (2026-12-16)**
- D20. Delete's bin: "Put the bin at the bottom right of the box. Less likely to get in the way... I don't want to go
  up because then the time will shift. And if we put it on the bottom, then at least the time can stay as it is."
  Replaces P5.
- D21. Untitled entries in a row: the time and the plus in their places ("yep, all good, I can see it").
- D22. A press that closes a panel does nothing else (planner's proposal, put to GM with the fix).
- D23. "the buttons at the bottom, the toolbar, they get much taller on small screens, which is not looking good."
  One size at every width; a touch area only where the pointer is coarse, and unseen.

- D24. The bin by the field being written in: "the delete icon is showing nowhere near the actual text field for the
  selected item. So that needs to be resolved." At its bottom right at every width (planner: the side-margin seat goes,
  as it is as far from the field as the screenshot showed).
- D25. "when the icon is visible but not hovered, then it's about 40% transparent, maybe 30%... when you hover it,
  then it goes full... on touch devices, it would just show anyway." Then: "Maybe just 20% transparent is correct."
  Built at opacity 0.8 (the planner first read "40% transparent" as 0.35 opacity; that was wrong).

**After the third verification (2026-12-17)** GM approved all three, from the mock-up "Journal header: toggle placement"
(claude.ai artifact `5a1572af-893f-48ff-9086-3684e722b70d`): "Go with all three header changes."
- D26. In BotVolt's header the day goes to the toggle's left (`[Wed 16 Dec ▾] [⇆ Day] [+] [PDF]`), so it grows leftward
  and the toggle, Page and PDF never move between Journal and Day. BotVolt puts a plugin's controls at the row's end
  (GM, 2026-12-16), so D12's "day on the left" order, made for a row that starts at the left, is mirrored there. The
  Journal's own toolbar starts at the left and keeps D12's order. The toggle keeps the width of its widest word, once
  BotVolt's contract lets a control ask for it.
- D27. A press that closes a header pop-up does nothing else (D22, from BotVolt's header): BotVolt's pop-up takes it,
  for every plugin. The Journal adds no guard of its own.
- D28. A header control's spoken name says what it does ("Day. Switch to Journal"), once BotVolt's contract offers
  one; what shows does not change.
- The app is BotVolt now; its folder and the Journal's scripts still say nclite.

**Planner's proposals, not ruled.** Follow them unless there is a reason not to; a change that alters what a person or
a bot sees goes to GM first.
- P1. The id is a hidden comment at the end of the heading line (`## 09:30 · Title <!-- id -->`): every Markdown
  viewer hides it and it moves with the heading. This is the one exception to "no IDs, no HTML" in `src/format/day.ts`.
- P2. An entry with no stored id answers a derived id (today's hash); the next save of that day writes that same id
  into the file, so an id a bot has seen stays true. The tool makes ids; a bot never chooses one.
- P3. Until the app's header exists, the Journal's own toolbar carries a cog for its three options (font, date, days).
- P4. A saved PDF uses the chosen face; nothing else about printing changes.
- P5. Delete's bin keeps its corner (GM, 2026-11-09). What sits at the line's end moves aside for it while that block
  is written in.
- P6. Compact days: one open and close control per entry; Esc closes.
- P7. The month line stays in sight while its month scrolls.
- P8. Kept as built, no change: the browser's slant for italics in the two sans faces; the month line in Day; two ways
  to start a day with no page; an undo leaving a day's ids stored; `SEAM` at 2; the marker showing as text where a
  viewer has raw HTML off.

---

## Dependencies

- FE_02 builds on FE_01's markup and tokens. API_04 builds on FMT_03's ids. FE_05 needs nclite's header task landed
  and `npm run sync:nclite` run; until then its row stays `Blocked`.
- The two font files are staged in this folder's `fonts/` (see `fonts/PROVENANCE.md`); FE_01 moves them into
  `src/view/fonts/`. Nothing is downloaded by a task.
- Shared code: see TASK-STATUS.md § Shared Foundations.

---

## House Rules

- **Orchestrator-only files**: `package.json`, `src/vendor/**` (changed only by `npm run sync:nclite`), `AGENTS.md`.
- **Project checks**: `npm test`, `npm run check`, `npm run build:plugin`, each clean before a task is reported done.

---

## Out of Scope

- nclite's side: the header list, the cog, per-pane colours and mode (its own task, in its repo).
- Ids on single paragraphs. A batch call for several edits. A scheduler or settings drawn by the app from the manifest.
- Any change to the day file beyond the id marker.
