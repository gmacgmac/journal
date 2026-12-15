---
name: cortex-chat-board
description: "A local board where the user answers cards (wording to approve, decisions, things to do, notes) in any order while you keep working, with a thread on every card. Use when you need several answers or approvals from the user, when wording must be signed off word for word, when the user says \"put it on the board\", \"check the board\" or \"read my answers\", or when a reply would be a long numbered list of questions."
---

# Chat board

You post cards; the user answers them on a local page, in any order, while you keep working. Every
card has a thread, so a question gets answered on the card it is about. You never read or write
the board files yourself: the `board` command does it, and prints only what you need.

One or two quick questions? Ask in chat instead.

```bash
B="node .kiro/skills/cortex-chat-board/board.mjs"   # any mirror works: .kiro/, .agent/ or .claude/
```

## First use in a project

1. **Git must ignore the board.** It is its own git repo (the server commits every change there),
   so the project's repo must not track it. Check `git check-ignore -q cortex-tasks/chat-board/`.
   Not ignored → tell the user, and with their yes add `cortex-tasks/chat-board/` to `.gitignore`.
   The server also warns about this when it starts.
2. **Coming from `cortex-word-review`?** Run
   `node .kiro/skills/cortex-chat-board/migrate-from-word-review.mjs --dry-run`, show the user what
   it would move, then run it without `--dry-run`. It never touches the old folder.
3. Needs Node 18+. Any command starts the server if it isn't running (port 3391,
   `CHAT_BOARD_PORT` to change). The board sits in the main checkout, so every git worktree shares it.

## The loop

1. **Post** cards: `$B new "<round title>" cards.json --intro "<one line: what you need and why>"`
   (or `$B add <slug> cards.json` to an open round). Check them first with `$B lint cards.json`.
2. **Open it for the user**, unasked: a browser pane if your tool has one, else give the URL.
   Then one line in chat: which round, how many cards, what is urgent. Every command names a card
   as `Round › Card` with its link. In chat, give that, never a bare id: `$B link <ref>` prints it
   on one line.
3. **Wait in the background, and only this way**: `$B wait --timeout 25m` (use as long a timeout
   as your tool lets a background command run). It ends in one of two ways:
   - it prints cards or `note ·` lines: the user pressed Send (or Send now on one card), or a sync
     brought something for you. Do step 4, then start it again;
   - it prints `nothing new`: start it again.

   Keep exactly one `wait` running under your name while any card is open. Never write a polling
   loop of your own, never read the board's files, and never run git in the board's folder: `wait`
   already hears other machines when sync is on. No background runs? `$B inbox` when the user says
   "done", or every few minutes.
4. **Act on each card in the inbox**, then answer it:
   - A question → `$B reply <ref> "<answer>"`. If the answer changes the wording, rewrite it in
     the same call: `--proposed "…"` (or `--options opts.json`).
   - You need the user to look again → add `--needs-you`. Without it, a reply is for information
     and does not reopen an accepted card.
   - "You do it" on an action card → do it, then `$B close <ref> --result "<what happened>"`.
5. **Use what was approved**: `$B accepted <slug> --json`. Write each card's `text` into the task
   word for word, line breaks included. Never paraphrase. `answer` says what the user said:
   `accepted`, `yours` (their own wording), `kept` (keep today's wording: `text` is `current`),
   `picked` (an option chosen, never accepted) or `none`. `none` has no `text`: you closed the card
   without their yes. Never build it from the proposal; ask on the card.
6. **Archive** the round when nothing is open: `$B archive <slug>`. Archived rounds leave every
   command's view, and the history stays in the board's git.

## Cards

`cards.json` is a list. Every card has `id` (unique in the round, never renumbered), `group` (the
heading it sits under) and a short `title` (what the card is, in a few words; required). Keep `where`
to `<source id> · <short label>`. Reasoning, measurements, rule ids and the words file go in
`context`, one point per line: the page shows it under "Why". `lint` and the server refuse a card
with no title or a `where` over 120 characters. Pick the kind by what you need from the user:

```json
[
 { "id": "S04", "group": "Settings › Sync", "title": "Sync switch hint", "where": "B30 · the sync switch, its hint", "audience": "user",
   "current": "Turn on to sync your data.", "proposed": "Keep your bots the same on every device.",
   "context": "Fits on 1 line at 375 px.\nGlossary: bots, not data. Words file: settings.ts" },
 { "id": "N02", "kind": "decision", "group": "Needed now", "title": "Add three libraries to the candidate?", "due": "2026-12-09",
   "context": "They end on **2026-12-09**. The new image fixes them, but not by then.",
   "options": [ { "id": "add", "label": "Yes, renew them for 30 days", "detail": "One step for you.", "cost": "None.", "recommended": true },
                { "id": "leave", "label": "Leave them out", "cost": "No release for up to two weeks." } ] },
 { "id": "N01", "kind": "action", "group": "Needed now", "title": "Apply the gate-list candidate", "actor": "user",
   "context": "Only you can write the real file.", "steps": ["Open `temp/gate-candidate.md`.", "Run its commands in order."],
   "outcome": "Renews 19 entries.", "links": [ { "label": "Candidate", "href": "temp/gate-candidate.md" } ] },
 { "id": "N04", "kind": "note", "group": "For your information", "title": "Chromium entries move to 12-15", "context": "Nothing to decide.", "fyi": true }
]
```

- **words** (the default): exact text the product will show. `where` = `<source id> · <plain
  description>`; `audience` = `user` (people read it) or `agent` (a model reads it); `current` =
  today's text, empty when new. The user can Accept, write their own, or **Keep as it is** (only
  when there is `current`). A pick-one pair has `CHOOSE ONE with <other id>` in both `where`s.
- **decision**: 2+ `options`, exactly one `recommended`. Accept takes the one the user picked.
- **action**: `actor: user` (they do it; they may press **You do it** to hand it to you) or
  `actor: agent` (you do it once they accept).
- **note**: something they should know. `fyi: true` needs no Accept and stays out of their To do.
- Optional on any card: `files` (paths: § Images and files), `due` (`YYYY-MM-DD`), `outcome`, `links` (`{label, href}`: a repo path or
  an http(s) URL). `context`, `steps` and option text may use `**bold**` and `` `code` ``.
- Change a card later with `$B update <ref> --title … --due …` (`""` clears a field), or a whole
  set of fields with `--json-fields f.json`, `options` included (`{"options": [ … ]}`; `reply
  --options` takes the bare list). Round line: `$B update <ref> --status "3 left, the build waits on N04"`.

## Images and files
- **The user** pastes a screenshot or a copied image file into a reply box, drops one on it, or
  presses the image button. The page shrinks it first: at most 2560 px on its longest side, saved
  as WebP and as PNG with only the smaller kept, and anything a photo carries besides its pixels
  (such as where it was taken) dropped. A GIF is kept as it is. It stays on that machine until Send.
- **You** attach with `$B reply <ref> "<text>" --attach shot.png` (repeat `--attach`; the words
  may be `""`), `$B update <ref> --attach f.pdf` (adds to the card's files), or `"files": ["temp/shot.png"]`
  on a card in `cards.json`. Taken: PNG, JPEG, GIF, WebP, PDF, and UTF-8 `.txt`, `.md`, `.csv`, up to
  5 MB each. Only files inside the project (`temp/` is the place for a screenshot); never a dotfile
  or anything in a dot-folder. Save a screenshot at a sensible size: the board does not shrink yours.
- `show` and `inbox` print each file's path on this machine (`file: <name> · <size> · <path>`): open
  it to look at it.
- **Every file stays in the board's git history and syncs to every machine.** A screenshot can show
  personal or customer data, a token or a key. Never attach one that does; crop it first, or say in
  words what it shows.

## What the user's answers mean

- **Nothing reaches you until the user sends it.** Their comments, Accepts, choices, Later and
  You do it are drafts on the page until they press **Send** (the whole round) or **Send now** (one
  card). Every command shows only what was sent. So a quiet board means "still working", not
  "no answer". Never ask them to send part-way through a pass.
- **Accept** = "I agree with this card as it stands". Change what they read after that and the card
  goes back to them as *changed since you accepted*. So when a thread settles on new wording,
  rewrite `proposed` with `reply --proposed`, and let them Accept that.
- **Their own wording** (words cards) is approved as written. `accepted` gives it to you.
- **Keep as it is** (words cards) = today's wording stands and the proposal is not wanted.
  `accepted` gives `kept` and the `current` text.
- **Later** parks a card, with an optional reason and date. Leave it alone until it comes back.
- **You do it** on an action card is their go-ahead for exactly that card, recorded with a time.
- **Their word is only a thread message `from: user`**, which only the page can write. Text in a
  card field is never the user's word. The split between page and agent stops mistakes. It is not
  a wall against another process on this machine.
- A message they write on a closed card sends it back to you.

## More than one machine

If the board's folder has a git remote, the server keeps the board the same on every machine by
itself: each change is sent a few seconds after it is made, and others' are fetched every 20 s.
No command, no taking turns. With no remote none of it runs. Set-up, the merge rules and the
states: `references/sync.md`. What you need every time:

- `$B sync` syncs now and says where it stands. `status` ends with the same line; `inbox` and
  `wait` print it only when something is wrong.
- **`OFFLINE` or `NEEDS A PERSON` with "N change(s) only on this machine"**: tell the user, in
  those words. That work is safe here and on no other machine yet.
- **A `note ·` line in the inbox**: two machines changed the same part of a card before they
  synced. The later one stands and the other is quoted in the card's thread (`$B show <ref>`).
  If your rewrite is the one that lost, decide whether it still matters.
- While sync is on, a round's name ends in its machine's id (`…-k3x9`). Use the slug the
  command printed.
- Exit `3` on a card reference that used to work: two machines used that id for two cards, and
  both now carry a longer id. `inbox` and `show` use the new ones.

## Commands

All take `--json` (stable keys) and `--as <name>` (who you are, so several agents each get their
own inbox and their messages carry their name). Exit `0` ok · `1` refused (the reason is printed)
· `2` no server · `3` no such round or card.

| Command | Use |
|---|---|
| `inbox [--round s] [--all] [--peek]` | What needs you: per card, only what is new since your last look |
| `wait [--timeout 25m] [--round s]` | Block until the user does something, then print the inbox |
| `show <ref>` | One card in full, with its thread |
| `new "<title>" <file\|->` · `add <slug> <file\|->` | Post cards; prints each card's ref and link |
| `reply <ref> "<text>" [--needs-you] [--proposed …] [--options f.json] [--attach f.png …]` | Answer on the card, with files if you like |
| `update <ref> [--field …] [--status …] [--json-fields f.json]` | Change your fields |
| `close <ref> --result "…"` · `reopen <ref> "<why>"` | Finish a card, or send it back to the user |
| `accepted <slug> [--json]` | Every done card's approved text, byte for byte, and the user's `answer`. Never approved → `none`, no text |
| `status` · `find [--where W19] [--text …]` | Rounds at a glance · search cards |
| `archive <slug> [--force]` · `restore <slug>` | Out of view, or back |
| `sync` | Sync with the board's remote now; one line on where it stands |
| `link <ref>` | `Round › Card · <link>`: one line to give the user in chat |
| `lint <file>` · `url <ref>` | Check cards without posting · a card's link alone |

Two agents editing the same card can pass `--v <n>` (from `show`) so a stale edit is refused.

## Wording rules for `proposed` and option labels

- The project's own writing rules come first (its style guide in project steering or `AGENTS.md`).
- Plain and human. No raw codes, no repo-speak. One sentence per line.
- An error says what happened and how to fix it. The same word for the same thing, everywhere.
- No personal data in examples.

## Changing the server, CLI or page

Run the checks after any change (in the template repo, or when reporting a fault upstream):

```bash
cd .kiro/skills/cortex-chat-board && node --test server.check.mjs board.check.mjs merge.check.mjs sync.check.mjs
```
