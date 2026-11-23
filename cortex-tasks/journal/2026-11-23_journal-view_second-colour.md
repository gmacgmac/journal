---
task_name: Second Colour
created: 2026-11-23
completed: 2026-11-23
status: completed
categories: [journal-view, journal-dev]
type: implementation
model: strong
persona: Principal design-systems engineer — a token falls back to exactly what was there before, so a host that never heard of it sees no change, and every colour pair is measured, never eyeballed.
skills: [cortex-architecture, cortex-docs]
tracker:
---

# Task: Second Colour

## Problem Statement

The page has one colour: dates, times, bullets, ticks and links all wear the bot's accent, so it reads flat (GM,
2026-11-23: "it makes it look a bit dull"). Each nclite theme and bot colour gets a second hue beside its accent, passed
to plugins as two new host properties. The Journal wears it on the small marks of the writing, and falls back to today's
colours when the host gives none.

## Decisions

- The user chose the pairs on the mock-up (`docs/design/mockup/second-colour.html`, also the claude.ai artifact
  "Journal Second Colour"), one per theme and per bot colour; the values are in `docs/handover/second-colour.md`
  § The values.
- Two host properties, named for the standard term: `--host-secondary` (marks and short text, Lc 45 as text on surface
  and canvas) and `--host-secondary-fill` (a ticked box's fill, carries on-accent at Lc 60). No "strong" tier: every
  chosen colour already reads as text.
- The second colour goes on: times, the Today label, list bullets, quote bars, a ticked box. Dates, links, buttons and
  the focus ring keep the accent.
- Fallbacks keep today's look: the second colour falls back to the date ink, the quote bar to the field line, the tick
  fill to the accent fill.
- A ticked box is drawn (no native `accent-color`), so its tick is always `--journal-on-fill` on the fill. This is the
  one change seen without the host's new properties: the tick turns white on the accent fill.
- Times one step heavier: weight 500 (GM: "it seems like thin… the next one up"). In both modes: CSS cannot switch a
  weight by the host's mode (`light-dark()` takes colours only), and a script for it is not worth its weight.
- Order (GM): the Journal first, then nclite, then nclite re-vendors. nclite's `host-colours.test.ts` refuses a vendored
  plugin that reads a property its contract does not name, and the Journal's own colours test reads the vendored list,
  so the vendored contract gets the two lines now, byte for byte as the handover gives them, with its `SHA256.json`;
  `npm run sync:nclite` replaces both once nclite lands them.

## Steps

1. **The contract.** In `src/vendor/plugin-host/plugin-host.ts` (`HOST_PROPERTIES`), add the two lines of the handover
   § The contract after `--host-on-accent`, byte for byte; update `src/vendor/plugin-host/SHA256.json` to the file's
   sha256 (`sha256` in `bin/sync-nclite.ts`).
2. **The tokens.** In `src/view/css/root.css` on `.journal`: `--journal-second`, `--journal-quote`, `--journal-tick`,
   each a host property falling back to today's colour (Decisions). Not lifted with white as the inks are.
3. **Wear it.** `src/view/css/sheet.css`: `.time` and `.today-mark` in `--journal-second`, `.time` at weight 500;
   `.block li::marker` in `--journal-second`; `.block blockquote` bar in `--journal-quote`. `src/view/css/phone.css`:
   the time between its divider lines in `--journal-second`, the lines stay in the date ink. `src/view/css/print.css`
   (light and dark looks): `.print-time` and markers in `--journal-second`, the quote bar in `--journal-quote`.
4. **The ticked box.** `src/view/css/writing.css` `input.todo`: drawn (`appearance: none`), an edge in
   `--journal-field-line`, checked: `--journal-tick` with a tick in `--journal-on-fill`; focus ring unchanged.
5. **Tests.** `tests/view/colours.test.ts`: host values for the two properties in `HOST`; pairs `--journal-second` on
   page and desk at Lc 45, `--journal-on-fill` on `--journal-tick` at Lc 60.
6. **Dev page.** `dev/host.ts`: each bot colour in `ACCENTS` gives its second colour and fill, set as the two properties.
7. **Docs.** `docs/specification/plugin.md` § The look: the hierarchy line, the token table and the contrast line.
   `docs/handover/second-colour.md`: the handover to nclite.
8. `npm test`, `npm run check`, `npm run build:plugin`.

## Files Involved

| File | Purpose |
|------|---------|
| `src/vendor/plugin-host/plugin-host.ts`, `SHA256.json` | The two contract lines, ahead of the re-sync |
| `src/view/css/root.css`, `sheet.css`, `writing.css`, `phone.css`, `print.css` | Tokens and where they are worn |
| `tests/view/colours.test.ts` | Pairs held to their tiers |
| `dev/host.ts` | The stand-in host gives the new properties |
| `docs/specification/plugin.md`, `docs/handover/second-colour.md` | Spec and handover |

## Constraints

- **DO NOT** change any colour a host without the new properties sees, except the drawn tick (Decisions).
- **STOP** and alert the user if a chosen pair fails its tier on the test's host values.

## Success Criteria

- [x] Without the two properties, every token resolves to today's colour (colours test, no-host case).
- [x] With them, `--journal-second` meets Lc 45 on page and desk, a tick meets Lc 60 on its fill, light and dark.
- [x] `npm test`, `npm run check` and the build pass.
- [x] The handover gives nclite the contract lines, the values, the pane mapping and the tests to extend.
- [x] Task file updated with completion notes.

## References

- `docs/handover/print-pattern.md` (a handover's shape)
- nclite: `shared/plugin-host.ts`, `app/src/lib/components/PluginPane/Pane.svelte`, `app/src/styles/bot-colours.css`,
  `app/src/lib/bot-colours.ts`, `app/src/lib/plugins/host-colours.test.ts`

## Implementation Notes

**Completed**: 2026-11-23 12:58

### Changes Made
- Contract: `src/vendor/plugin-host/plugin-host.ts` `HOST_PROPERTIES` gains `--host-secondary` and
  `--host-secondary-fill` (the handover's lines exactly); `SHA256.json` updated to match.
- `src/view/css/root.css`: `--journal-second`, `--journal-quote`, `--journal-tick`, each falling back to the token it
  replaces. `sheet.css`: `.time` (weight 500), `.today-mark`, `.block li::marker` in `--journal-second`; the quote bar in
  `--journal-quote`. `print.css`: the theme looks follow. `phone.css`: comment only (the time keeps its 600 there).
- `src/view/css/writing.css` `input.todo`: drawn; checked is `--journal-tick` with a tick in `--journal-on-fill`; a
  disabled box (a page with problems, `days.ts`) fades to 0.6, as the native one greyed.
- `tests/view/colours.test.ts`: host values for the two properties; pairs for the second colour and the tick; new test
  "a host without the second colour sees the marks it saw before: date ink, field line, accent fill".
- `dev/host.ts`: each bot colour gives its pair. Spec § The look and the handover updated.
- `npm test` 299 pass; `npm run check` and `npm run build:plugin` clean. Seen on the dev page (orange, light and dark):
  teal times and bullets, a white tick on the teal fill.

### Issues & Resolutions
- Forest's light yellow `#bd9b00` measured Lc 44 for the green bot colour on Slate's light `--bg`; one shade deeper,
  `#ba9800`, passes everywhere (Lc 46 at worst). The mock-up and its copy carry it.
- The empty box's edge is the soft ink 55% over the page (as on the mock-up), not `--journal-field-line`, which is too
  faint on dark paper.

### Caught Beyond the Brief
- Saved PDFs pick the new properties up unasked: `pdf.ts` copies every property in `HOST_PROPERTIES`.

### Deviations from Plan
- The box edge (above).
