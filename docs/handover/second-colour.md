# Handover to nclite: a second colour beside the accent

From the Journal, 2026-11-23, branch `second-colour`. The task is
`cortex-tasks/journal/2026-11-23_journal-view_second-colour.md`; the pairs were chosen by GM on the mock-up kept at
`docs/design/mockup/second-colour.html`.

## 1. What and why

Every nclite palette and bot colour has one hue, so a plugin's page wears one colour on everything: dates, times,
bullets, ticks, links. GM: the Journal "looks a bit dull", and the chat has the same flatness. Each palette and each bot
colour gets a **second hue**, matched to its accent and chosen by GM, passed to plugins as two host properties. The
accent keeps dates, links, buttons and rings; the second colour goes on small marks (times, a ticked box, bullets, quote
bars). A plugin that reads neither keeps its look.

The second colour travels **with the accent**, so it is set wherever an accent is set: the six palette blocks in
`app.css` and the five bot colours (`styles/bot-colours.css`, `BOT_COLOURS`). In a bot's pane the bot colour's pair
applies (`Pane.svelte` scopes the pane with `botColourScope`); a palette's own pair applies where no bot colour does.

## 2. The contract

Two lines in `shared/plugin-host.ts`, `HOST_PROPERTIES`, straight after `'--host-on-accent'`, **byte for byte**: the
Journal's vendored copy already carries exactly these (with its `SHA256.json`), so once they land the hashes match and
`vendored.json` agrees.

```ts
	'--host-secondary', // a second hue beside the accent, for small marks and short text (times, ticks, bullets, quote bars); Lc 45 as text on surface and canvas
	'--host-secondary-fill', // a fill in the second hue, under a mark drawn in on-accent (a ticked box); carries on-accent at Lc 60
```

No `-strong` tier: every chosen colour already clears Lc 45 as text, so one value serves marks and words. No hover: a
ticked box has none.

## 3. The values

Each a `light-dark(light, dark)` pair, as `--accent` is.

| Where | `--secondary` | `--secondary-fill` |
|---|---|---|
| Warm (and bot colour orange) | `#047d7e`, `#10dfe1` | `#047d7e`, `#07999b` |
| Slate | `#c24303`, `#fea180` | `#c24303`, `#fe5e14` |
| Forest (and bot colour green) | `#ba9800`, `#fdd000` | `#b29200`, `#b19100` |
| Ocean (and bot colour cyan) | `#027650`, `#60d4a1` | `#027650`, `#007d55` |
| Rose (and bot colour pink) | `#058379`, `#0ed1c1` | `#058379`, `#068c81` |
| Mono | `#bb4a1c`, `#faad93` | `#bb4a1c`, `#e05a24` |
| Bot colour violet | `#6d9800`, `#b7fc00` | `#6d9800`, `#74a200` |

Orange, cyan, green and pink are their palettes' accents, so they take their palettes' pairs; the equality checks that
hold those accents equal should hold these pairs equal too.

## 4. Where it goes in nclite

| Piece | Where | Change |
|---|---|---|
| Palettes | `app/src/app.css`, each `[data-theme='…']` block (Warm's is `:root, [data-theme='warm']`) | `--secondary` and `--secondary-fill`, the pairs of § 3 |
| Bot colours | `app/src/styles/bot-colours.css`, each `[data-bot-colour='…']` block | the same two tokens |
| Bot colour list | `app/src/lib/bot-colours.ts`, `BOT_COLOURS` | `secondary` and `secondaryFill` per colour; `withBotColour` lays them over a palette's tokens as it does `accent` |
| The pane | `app/src/lib/components/PluginPane/Pane.svelte`, `.root` | `--host-secondary: var(--secondary);` and `--host-secondary-fill: var(--secondary-fill);` |
| What the pane promises | `app/src/lib/plugins/host-colours.test.ts`, `PROMISE` | `--host-secondary` on `--host-surface` and `--host-canvas` at 45; `--host-on-accent` on `--host-secondary-fill` at 60. It already runs every palette with every bot colour, light and dark |
| The Journal's paper | the same file, `PAPER_INKS` | `['--journal-second', 45]` (the Journal's times, Today and bullets; § 6) |
| Bot colour checks | `app/src/lib/bot-colours.test.ts`, `engine/theme-tokens.test.ts` | the blocks equal the list, and a palette-named bot colour's pair equals its palette's |
| The plugin docs | `docs/plugins.md` § A guest in the app's page, "Colours and mode" | the two properties in the list a plugin may read |

## 5. What was measured

With nclite's own `apcaLc` (`app/src/lib/theme-rules.ts`), on every palette's `--surface` and `--bg`, light and dark:
each palette's pair on its own grounds, and each bot colour's pair on all six palettes' grounds.

- `--secondary` as text: no failures. The closest is Forest's yellow in light (palette and green bot colour): Lc 46 on
  Slate's and Ocean's light `--bg`, 48 to 49 elsewhere. The bar is 45.
- White (`--bubble-ink`, which `--host-on-accent` is) on each `--secondary-fill`: no failures; Lc 62 at the closest
  (Forest light and dark, Slate dark, the violet bot colour dark). The bar is 60.

`host-colours.test.ts` is the proof once § 4 lands; these numbers are only what to expect from it.

## 6. The Journal's side

Done on the Journal's branch `second-colour`, ahead of nclite:

- Three tokens on `.journal`, each falling back to what the Journal wore before, so a host without the new properties
  sees no change: `--journal-second: var(--host-secondary, var(--journal-date-ink))` (times, Today, bullets),
  `--journal-quote: var(--host-secondary, var(--journal-field-line))` (quote bars),
  `--journal-tick: var(--host-secondary-fill, var(--journal-fill))` (a ticked box). `--journal-second` nests a
  fallback, which `PAPER_INKS`' evaluator meets for the first time.
- A ticked box is drawn, its tick in `--journal-on-fill` (`--host-on-accent`): white on the fill in every palette.
- Times at weight 500.
- The vendored contract carries § 2's lines; `npm run sync:nclite` replaces it with nclite's once they land.

## 7. Not in this handover

The chat. GM wants the second colour in the bot's replies too (bullets, quote bars, inline code), and the settings left
as they are. That is nclite's own design step, on its own Markdown tokens (`MD_VEIL`, `theme-rules.ts`), once the two
tokens exist.

## 8. Order

1. nclite lands § 2 to § 4 (and its docs), tests green.
2. The Journal runs `npm run sync:nclite`, checks the contract's hash is unchanged, builds.
3. nclite re-vendors the Journal (`plugins/journal`); `host-colours.test.ts` then measures the paper with the new
   properties.
