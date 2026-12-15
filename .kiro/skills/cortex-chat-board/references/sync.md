# The board on more than one machine

The board's folder (`cortex-tasks/chat-board/`) is its own small git repository. Give that
repository a remote and the board server keeps every machine's copy the same, by itself. Nobody
takes turns, runs a command or reconciles anything. With no remote none of this runs, and the
board behaves as it does on one machine.

This file is for setting it up and for understanding what it did. `SKILL.md` holds what an agent
needs every time.

## Set-up

**Where to keep it.** A branch of the project's own remote repository, named `board`. Every
project already has that remote and its access. The branch shares no history with the code
branches and is never merged into them. (A separate repository works the same way.)

**First machine**, in the board's folder:

```sh
cd cortex-tasks/chat-board
git remote add origin <the project's git address>
```

That is all. Within 20 seconds the server creates the branch `board` there and pushes the board
to it. To use another branch name: `git config chatboard.branch <name>` in the same folder.

**Another machine**, same project, same two lines. It does not matter whether that machine
already has a board of its own: nothing is moved aside and nothing is cloned over it. The first
sync brings the two together, keeping every round and card of both.

**Check it**: `node .kiro/skills/cortex-chat-board/board.mjs sync` prints one line, for example
`sync: in sync with <address> (branch board) · last synced 3 s ago`. The page shows the same as
a small label in its top bar.

**What a machine needs**: `git push` to that address must work from the board's folder without
asking for a password (an SSH key, or a credential helper). The server never types one. If the
push is refused, the board keeps working and says `Sync needs you`.

**Turning it off**: `git remote remove origin` in the board's folder.

**Never start two servers on one folder, and never copy a board folder from one machine to
another by hand.** Each folder carries its machine's id in `.local/`. A copy made by hand is
noticed at its first sync and takes a new id, but only once the two have met.

## When it syncs

- **Sends** each change a few seconds after it is made: the server commits after 5 s of quiet,
  and pushes straight after the commit.
- **Fetches** every 20 s while the server runs (`CHAT_BOARD_SYNC_SECONDS` changes that), and at
  once when the page is opened or comes back into view.
- **Never makes a click wait.** The network is only ever used in the background. A change that
  arrives from another machine appears on an open page by itself, and wakes an agent's `wait`.
- **Backs off** when the remote cannot be reached: up to a minute between tries. Opening the
  page, or `board.mjs sync`, tries at once.

## What the label says

On the page the label is a cloud icon beside "Chat board". The label below is the icon's title
(on hover) and its accessible name; a number on the icon is N, the changes only on this machine.
Clicking the icon syncs now.

| Page (icon · label) | Command line | It means | What to do |
|---|---|---|---|
| (no icon) | `sync: off` | The board's folder has no remote | Nothing |
| Green cloud · In sync | `sync: in sync with …` | Everything done here is on the remote, and everything on the remote is here | Nothing |
| Amber cloud · Syncing · N to send | `sync: syncing · N to send` | N changes made here are on their way | Nothing; it takes seconds |
| Amber crossed-out cloud · Offline · N changes only on this machine | `sync: OFFLINE · N change(s) only on this machine · last synced …` | The remote cannot be reached. What was done here is saved here, and nowhere else yet | Nothing is lost. It sends by itself when the network is back. Do not assume another machine has these answers |
| Red crossed-out cloud · Sync needs you · N changes only on this machine | `sync: NEEDS A PERSON · …` | Something only a person can put right: the remote refused the push, the branch holds something that is not a board, git is broken in the folder, or a machine with an older chat board is writing | The line says which. Fix it; the next try clears the label |

A change that arrives from elsewhere shows once in the page's status line: `3 changes arrived
from another machine.`

The number is the one to watch. **N changes only on this machine** is exactly the work that
would be missing if you now went to another machine.

## What happens when two machines both changed something

Every part of a card has one owner, the user or the agent, and each write records when it was
made and on which machine. A sync takes each part from the machine that wrote it last. It never
needs a person, and the result does not depend on which machine syncs first.

| Part | Written by | If two machines both changed it | Example |
|---|---|---|---|
| Each of the agent's fields by itself (`title`, `proposed`, `context`, `options`, `steps`, `due`, …) | Agent | The later write to that field stands. If the user reads the field, the earlier text is quoted in the card's thread | One machine retitles a card, another rewrites its proposal: both hold. Both rewrite the proposal: the later one stands and the thread says `The earlier one (…) was: "…"` |
| The user's answer: Accept, their own wording, the option picked | User | It is one part. The later answer stands whole, never half of each. The earlier one is quoted in the thread, and the card comes back to the user as *changed since you accepted* | Own wording typed on a laptop with no network at 10:15, the same card accepted on the desktop at 11:02. The accept stands. The thread says `The earlier answer was not kept: your own wording: "…" (10:15, machine k3x9)` and the card asks to be looked at again |
| Later, You do it | User | The later write stands, each by itself | |
| The thread | Both, only ever adding | Every message of both machines is kept, in the order written | A question typed on one machine and a reply typed on another are both there |
| What an Accept covers | Server | An accept holds for the exact words that were on the page. If the words on the card are now any others, the card is *changed since you accepted* | The agent rewrites the proposal on one machine while the user accepts the old one on another: changed, on both |
| A reply | Agent | A reply answers only the messages it had in front of it | The user asks on one machine; a minute later, not having seen it, the agent writes on another. The card still *needs the agent* |
| A close | Agent | The later close or reopen stands. A message or an answer from the user that the closer had not seen sends the card back to the agent | Closed on one machine, an option picked on another: back to the agent, with both kept |
| A round's title, intro, status line | Agent | The later write to each stands | |
| Archive, restore | Either | The later of the two stands. An archive covers only what the archiver had seen: anything written to the round elsewhere brings it back to the board. So does unsent work waiting on another machine, unless an answer sent later overtook it (below) | A done round is archived on one machine while the user adds a message to it on another: it is back on the board on both, and the agent is told |
| New cards | Agent | All are kept, in the order made. Two machines that each made a card under one id made two cards: both are kept as `<id>-<6 characters>`, and the bare id stops working | `N1` made on two machines becomes `N1-4f8k2a` and `N1-9m0c1x`. An accept stays with the card it was given to |
| A new round | Agent | While sync is on, a round's name ends in its machine's id, so two machines never give one name to two rounds | `2026-12-09-morning-k3x9` and `2026-12-09-morning-p7d2` |
| The event log | Server | Each machine writes its own log file; a sync adds the others' lines. Each machine numbers events in the order it learned of them, so an agent's inbox shows every change made elsewhere exactly once | |

Three things belong to one machine and never travel: a card's lock number (what makes a stale page
reload), **the user's unsent answers**, and each agent's place in the inbox. An answer the user
has ticked but not sent is on that machine only, like a typed message that was not sent. It is
not in the count on the sync icon either: the page's Unsent count holds those.

**An unsent answer that a later one overtook is dropped.** The user ticks Accept on a card here and
does not send it, then answers the same card on another machine and sends it there. When that
answer arrives, the one here is out of date: the sync drops it, and the page says how many it
dropped. It is the rule two sent answers follow: the later one stands. An answer ticked here
*after* the other one arrived is the later one, so it stays. An unsent message is never dropped:
a message adds to the thread and replaces nothing. With nothing unsent left here, an archive made
on the other machine stays archived.

**Clocks.** "Later" is by each machine's clock. A write is always stamped later than what it
replaces or answers, so a machine with a slow clock can still answer what it has read. Only
between two machines that had not seen each other's write does a wrong clock decide wrongly, and
then the write that lost is in the thread.

## What is where

| In the board's folder | Holds | In git |
|---|---|---|
| `<round>.json`, `archive/<round>.json` | The rounds: only what every machine agrees on | Yes |
| `log/<machine>.jsonl` | Every event that machine wrote. `log/legacy.jsonl`: the events from before 5.1 | Yes |
| `files/` | Images and files on cards and in messages, each named by its own hash, added once and never changed | Yes, byte for byte |
| `.local/` | This machine's id, lock numbers and unsent answers per round, the user's unsent images (`.local/files/`), its numbered event log, when it last synced | No |
| `.cursors.json` | Each agent's place in the inbox | No |

The server never runs `git merge` or `git pull` in this folder. It reads the remote's files out
of git, merges them into its own files in one step (`merge.mjs` holds the rules), and records the
result as a commit on top of both sides. So a file the server reads can never hold a conflict
marker, and git can never refuse because the server wrote a file a moment ago. Nothing is ever
force-pushed. Every state every machine ever pushed stays in the branch's history.

## Limits

- **All machines need chat board 5.1 or newer.** A 5.0 server writes without the stamps a merge
  needs. If one is still writing, its changes are taken in as well as can be and the label says
  so. Update Cortex there.
- **Send before you upgrade a board from 5.0.** An answer that was ticked but not sent on a 5.0
  board is in the round file, so after the upgrade every machine that has that file shows it as
  its own unsent answer.
- **A reference to a card whose id was split stops working** (exit code 3). The inbox names the
  new ids.
- **Whoever can push to the board's branch can write any part of a card**, including an answer
  that reads as the user's. On one machine only the page writes the user's fields; a remote has
  no such line. Use a repository that only people you trust can push to.
- **A file that is not board data** (anything else someone put in the folder) is taken from the
  side that changed it; if both did, one of them wins and the other is only in git's history.
- **The first inbox on a new machine lists every card that needs the agent as new.** That
  machine's agents have read nothing yet.

## Coming from the hand-made sync scripts

Some boards were given a `sync/` folder and a `post-commit` hook before 5.1. On each machine:

```sh
cd cortex-tasks/chat-board
rm -f .git/hooks/post-commit
rm -rf sync
```

Stop any `sync/pull --watch` that is running. The remote and its `board` branch stay as they
are, and the deleted folder goes from the other machines with the next sync.
