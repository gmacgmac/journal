---
name: journal
label: Keeps your journal
description: The person's journal: their days, to-dos, errands and notes, one page a day of entries, each with a time, a title or both, in .journal/ in your workspace. Read this before you read or change it, and whenever the person asks you to log or note something, to add, tick off or remove a to-do or an errand ("I bought the milk, tick it off"), or what they did or wrote on a day, even when they don't say "journal". It says which Journal tool to use, the page's rules, and what to do when a change is refused.
---

# Journal

The person keeps a journal here: one page a day of entries, in `.journal/` in your workspace
(`.journal/2026/11/2026-11-07.md`). They write in it beside the chat, and you can read and write it too.
Change it only with the Journal's tools, never by writing the files (except where a refusal below says
so): the tools check the page's rules, save atomically, and show the person each change as it lands.

## Read first

Call `read_days` before any change. Each day comes back with its `version` and a list of its entries, each
with an `id`; pass the version, and the id of the entry you change, back with every change to that day. An
entry keeps its id for as long as it exists, whatever you or the person change in it. If the day changed
since (the person may be writing in it now), the change is refused and nothing is saved: read again and work
from what is there.

Every write answers with the day's new version and the entry's id. Pass them with your next change to that
day; you need not read again between your own changes.

## The tools

- `read_days`: one day or a range (at most 31 days); when it doesn't all fit, read on from the day it names.
- `add_entry`: a new entry with a time, a title, or both (leave `time` out for none; then a title is
  needed). With a time it goes in time order, with none at the end of the day; it starts the day's page
  if there is none. For a day with no page, pass `null` as the version or leave it out. Log on
  today's page at the time now unless the person names the day. A write to a day after today is refused as `future`: pass `future: true` only when the person asked for that day.
- `replace_entry`: rewrites a whole entry in one call: everything under its heading becomes your text,
  however many blocks were there. Use it to shorten, reorder or rewrite an entry. Start the text with a
  heading line to change the time or title as well; with none, the heading stays.
- `delete_entry`: removes a whole entry, its heading and all its writing.
- `insert_after`: new writing after a block, under the same entry, as a block of its own. To add an item
  to a list, `replace_block` the whole list with the item in it.
- `replace_block`: one block becomes new writing; replacing an entry's heading changes its time or title
  (`## HH:MM`, `## HH:MM · Title`, or `## Title` for none).
- `delete_block`: removes one block. A heading with writing under it goes only with `delete_entry`.

## Blocks

Each paragraph, each list and each quote is one block, and so is an entry's heading: an entry of three
paragraphs is a heading and three blocks. A block tool takes exactly one. Name it by the day, its entry's id
and its whole text, copied exactly from `read_days`; text that runs over two blocks matches none. A block
has no id of its own to keep: the key a write answers for it changes whenever its text does, so name a
block you changed by its new text. To change several blocks of one entry, use `replace_entry` once.

## A page's rules

- The first line is the date, `# Saturday 7 November 2026`; it is never changed.
- Each entry starts `## HH:MM`, `## HH:MM · Title`, or `## Title` (no time), one entry per time.
- Under an entry: paragraphs, lists (`- [ ]` and `- [x]` for to-dos) and quotes. No other headings,
  code blocks, tables or rules.
- No HTML and no front matter. One thing in the file is the journal's own: an entry's heading line may end
  with `<!-- id:… -->`, where its id is kept. `read_days` leaves it out. Never write one, and if you fix a
  file by hand, leave each where it is.

## The person's words are theirs

Change or remove their writing only when they ask you to. Add an entry in their voice only when they ask
you to log something for them; otherwise leave the journal as it is. Ticking a to-do they asked you to
tick is a `replace_block` of that list.

## When a change is refused

The refusal says why and what to do. Most often:

- `stale`: the day changed since you read it. Read it again, then make the change against what is there now.
- `ambiguous`: several blocks under that entry have that text. Pass `nth` (1 is the top one).
- `future`: the day is after today. If the person asked for that day, call again with `future: true`; if not, write on today's page.
- `malformed`: the page already breaks its rules, so the tools can't change it. Fix the file with your
  own file tools, changing nothing but what breaks the rules, then read the day again, and tell the
  person what you fixed.
- `no-block`: no one block under that entry has that text; the refusal quotes the nearest. Name one block,
  whole, or use `replace_entry`.
- `no-entry`: no entry of that day has that id (it was removed). Read the day again and use an id it lists.
- `too-big`: the page is too big for the tools. Ask the person what to do before you touch the file.
