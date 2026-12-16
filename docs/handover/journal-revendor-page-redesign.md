# Handover: vendor the Journal's page redesign into nclite

From the Journal repo, 2026-12-16. For the agent working in nclite. True as of its date.

## What changed in the Journal

The task set `cortex-tasks/journal/2026-12-15_journal-view_page-redesign/` (in the Journal repo) rebuilt the page and
the bot's tools. Seen from nclite:

- **Seam:** still `2`. Every change to `plugin.d.ts` is an addition (`Block.id?`, `WriteResult.blocks`,
  `EntryChipRef`). The planner and the Journal's verification read none of it as breaking; if your seam check
  disagrees, stop and tell GM.
- **Tools:** seven, was five. New: `replace_entry` (rewrite a whole entry in one call) and `delete_entry` (remove an
  entry and everything under it). The first five keep their names, order and schemas. One answers differently:
  `delete_block` now refuses a heading that still has writing under it, naming `delete_entry`; before, that call
  saved and handed the writing to the entry above.
- **Chips:** a new kind, `entry`, ref `{ date, entry }`, declared in the manifest's `chips`. The page stages one chip
  per entry with it.
- **Change words:** a new key in `changeWords`, `journal.change.remove`.
- **Fonts:** the manifest's `view.fonts` lists four files, was two: Figtree and Bricolage Grotesque join Literata. Each
  ships with its OFL text in `view/fonts/`.
- **Skill:** rewritten for blocks, stable entry ids, the entry tools and the id marker. Its size is within the
  Journal's own budget test.
- **Day files:** each entry's heading line may now end in a hidden marker, `<!-- id:… -->`. Files without it stay
  valid; the Journal stores it on the next save of that day. A day chip's text and `read_days` show the writing
  without the marker.
- **The page:** a new layout, four faces, a cog for the Journal's own options, add controls on the line under each
  day. The Journal still draws its own toolbar: it does not use an app header yet.

## What to do in nclite

1. Vendor the Journal at its current commit with `scripts/plugin-vendor.ts`, as `docs/plugins.md` § How a plugin
   reaches BotVolt says, and move the pin in its `PLUGIN_POLICIES` row.
2. Run every step of `docs/plugins.md` § Adding a plugin: the checklist against the new folder, and fix what fails.
   Places that name the Journal's tools by name and will need the two new ones: `engine/http/routes/run/plugins-journal.test.ts`
   and `scripts/plugin-turns/journal.ts`. Search for any other list of tool names, chip kinds or change words.
3. Check the font rules: nclite's check on a plugin's faces and `view.fonts` must accept the two new files and their
   licences (the board already ships Figtree and Bricolage's semibold; the Journal ships its own copies).
4. The skill changed, so the scenarios tracker N220 asks for are owed again for the Journal.
5. Gates: `npm test`, the app's `npm run check`, and `npm run smoke` for the Journal's rows.
6. Look at it in the app: the page in a pane at full and narrow width, light and dark, a bot's colours; ask the bot to
   rewrite and then delete an entry; stage an entry from the page for the chat and press its chip.

## Not part of this handover

The app's header for plugin controls and the per-pane colours and mode are nclite's own task,
`cortex-tasks/botvolt/2026-12-15_botvolt-app_plugin-pane-header-and-appearance.md`. It does not block this vendoring:
the Journal keeps its own toolbar until the host offers a header. When that task lands, tell the Journal's side, which
then syncs the contract and moves its controls into the header (its task FE_05).
