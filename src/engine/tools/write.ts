// The writes (docs/specification/plugin.md § Tools): `add_entry`; `replace_block`, `delete_block` and `insert_after`, on
// one block; `replace_entry` and `delete_entry`, on a whole entry. Each reads the day, checks the version the bot read
// against the very text it then plans on, finds what the bot named, plans the change with the store's own planner (`plan`:
// the day's rules, the same refusals the person's edits get) and writes it atomically, once (`writeDay`). A refusal writes
// nothing. Every answer names the entry written in and the blocks it now holds, so the next change needs no read.
import type { ChangeMeta, ToolResult } from '../../vendor/plugin-host/plugin-host.ts';
import {
	blocksOf, checkDay, dateHeading, dateTitle, dayPath, entriesOf, entryHeading, entrySpansOf, isDate, keyedBlocks, readId, withIds,
	type EntrySpan, type KeyedBlock,
} from '../../format/index.ts';
import type { Edit, WriteResult } from '../../seam-types.ts';
import { TOO_BIG_VARS, plan, readDayFile, version as versionOf, writeDay, type Plan, type Refusal } from '../../store/index.ts';
import { problemText, word } from '../words.ts';
import { done, refused } from './result.ts';

export interface EntryInput { date: string; time?: string; text: string; title?: string; version?: string | null; future?: boolean }
export interface EntryAnchor { date: string; version: string | null; entry: string; future?: boolean }
export interface AnchorInput extends EntryAnchor { block: string; nth?: number }
export type BlockOp = 'replace' | 'delete' | 'insert';

/** The most characters of a block a `no-block` refusal quotes. */
export const NEAR_CHARS = 80;

/** The refusal for a write to a day after `today` that did not pass `future: true`; null when the write may go on. */
function tooLate(date: string, future: boolean | undefined, today: () => string): ToolResult | null {
	const now = today();
	return isDate(date) && date > now && future !== true ? refused('future', { title: dateTitle(date), today: now }) : null;
}

/** The words every refusal about a day may fill. */
const about = (date: string) => ({ title: dateTitle(date), path: dayPath(date) });

/**
 * The day's text, once it is one the tools may change and `given` (when not undefined) is its version now; null for a day
 * with no page, when `needPage` is false. Otherwise the refusal.
 */
function opened(dir: string, date: string, given: string | null | undefined, needPage: boolean): { text: string | null } | ToolResult {
	if (!isDate(date)) return refused('input', { field: 'date' });
	const file = readDayFile(dir, date);
	if (file.state === 'too-big') return refused('too-big', { ...about(date), ...TOO_BIG_VARS });
	if (file.state === 'odd') return refused('malformed', { ...about(date), problems: word('journal.problem.not-a-file') });
	if (file.state === 'none') {
		if (needPage) return refused('no-page', about(date));
		return given === undefined || given === null ? { text: null } : refused('stale');
	}
	const problems = checkDay(date, file.text);
	if (problems.length > 0) return refused('malformed', { ...about(date), problems: problems.map(problemText).join(' ') });
	if (given !== undefined && given !== versionOf(file.text)) return refused('stale');
	return { text: file.text };
}

/** One entry of a day as a tool changes it: its id and its blocks, heading first. */
type Entry = EntrySpan<KeyedBlock>;

/**
 * The day as a save writes it, each entry with its id (`withIds`: a place found here is its place in what is saved), and
 * the entry `a` names in it, once the write may go on. Otherwise the refusal.
 */
function entryOpened(dir: string, a: EntryAnchor, today: () => string): { before: string; entry: Entry } | ToolResult {
	const late = tooLate(a.date, a.future, today);
	if (late !== null) return late;
	const day = opened(dir, a.date, a.version, true);
	if ('content' in day) return day;
	const before = withIds(day.text!);
	const entry = entrySpansOf(before).find((e) => e.id === a.entry);
	return entry === undefined ? refused('no-entry', { ...about(a.date), entry: a.entry }) : { before, entry };
}

/** How many characters `a` and `b` share from their start. */
function sharedStart(a: string, b: string): number {
	let n = 0;
	while (n < a.length && n < b.length && a[n] === b[n]) n += 1;
	return n;
}

/**
 * The block of `blocks` nearest to `want` (the most characters shared from its two ends), quoted round the place where
 * `want` first parts from it, at most `NEAR_CHARS` of it. As a JSON string, so a line break or a stray space shows as the
 * bot would have to send it.
 */
function nearest(blocks: readonly KeyedBlock[], want: string): string {
	let best = { text: '', at: 0, score: -1 };
	for (const b of blocks) {
		const text = b.text.trim();
		const at = sharedStart(text, want);
		let end = 0;
		while (end < text.length - at && end < want.length - at && text.at(-1 - end) === want.at(-1 - end)) end += 1;
		if (at + end > best.score) best = { text, at, score: at + end };
	}
	const from = best.at < NEAR_CHARS / 2 ? 0 : best.at - NEAR_CHARS / 4;
	const to = from + NEAR_CHARS;
	return JSON.stringify(`${from > 0 ? '…' : ''}${best.text.slice(from, to)}${to < best.text.length ? '…' : ''}`);
}

/**
 * The block of `entry` that `a` names: the one whose whole text is `a.block`, the `nth` such from the top. A heading is
 * matched with or without the marker of its id: a bot that copies the line from the file itself holds the marker, which
 * no block does (`blocksOf`).
 */
function anchored(date: string, entry: Entry, a: AnchorInput): KeyedBlock | ToolResult {
	const want = a.block.trim();
	if (want === dateHeading(date)) return refused('date-heading');
	const heading = readId(want).text;
	const matches = entry.blocks.filter((b, i) => b.text.trim() === want || (i === 0 && b.text === heading));
	const vars = { ...about(date), entry: a.entry };
	if (matches.length === 0) return refused('no-block', { ...vars, near: nearest(entry.blocks, want) });
	if ((a.nth === undefined && matches.length > 1) || (a.nth ?? 1) > matches.length) return refused('ambiguous', { ...vars, count: matches.length });
	return matches[(a.nth ?? 1) - 1]!;
}

/** The store's refusal as the bot's. */
function storeRefusal(date: string, r: Refusal): ToolResult {
	switch (r.code) {
		case 'rules': return refused('rules', { problems: (r.problems ?? []).map(problemText).join(' ') });
		case 'entry-exists': return refused('entry-exists', { ...about(date), time: r.vars?.time ?? '' });
		case 'too-big': return refused('too-big', r.vars, r.say);
		case 'malformed': return refused('malformed', { ...about(date), problems: '' });
		case 'heading': case 'date-heading': return refused(r.code);
		// `changed` is a page that has moved on: for `delete_entry`'s `remove`, whose entry is no longer as it was read.
		case 'changed': return refused('stale');
		case 'unreadable': return r.say === 'journal.problem.entry-untimed' ? refused('untimed') : refused('input', { field: 'text' });
		// The bot's tools send a `remove` (`delete_entry`) but never `move`, `clear` or `join`: should one of those refusals
		// reach here, the sentence that holds is the one for a page that has moved on, or for writing not taken.
		case 'order': return refused('stale');
		case 'join': return refused('input', { field: 'text' });
	}
}


/**
 * What a write says of itself: its change words; where the changed block now starts (null when no one block is what
 * changed: a removal); the id of the entry written in, which no change to an entry changes (left out by `add_entry`,
 * whose new entry is read from where it landed); and how many blocks it wrote or removed.
 */
interface Wrote {
	words: string;
	at: (after: string) => number | null;
	entry?: string;
	count: (before: string | null, after: string) => number;
}

/** The id of the entry holding the place `at` in `text`: the last entry starting at or before it. */
const entryAt = (text: string, at: number): string | undefined => entriesOf(text).filter((e) => e.start <= at).at(-1)?.id;

/** Where the heading of the entry `id` starts in `text`; null when the entry is gone. */
const headingAt = (text: string, id: string): number | null => entriesOf(text).find((e) => e.id === id)?.start ?? null;

/**
 * Writes what was planned on `before`, and answers with all the next change needs: the day's new version, the entry's id
 * and the keys of the blocks it now holds (none once the entry is gone), the changed block's key, and the change line.
 */
function save(dir: string, date: string, before: string | null, planned: Plan, how: Wrote, wrote: (date: string) => void): ToolResult {
	if (!planned.ok) return storeRefusal(date, planned);
	writeDay(dir, date, planned.text);
	wrote(date);
	const after = planned.text;
	const at = how.at(after);
	const block = at === null ? undefined : keyedBlocks(after).find((b) => b.start === at);
	const id = how.entry ?? (at === null ? undefined : entryAt(after, at)) ?? '';
	const entry = entrySpansOf(after).find((e) => e.id === id);
	const structured: WriteResult = { date, version: versionOf(after), entry: id, blocks: entry?.blocks.map((b) => b.key) ?? [] };
	if (block !== undefined) structured.key = block.key;
	const subject = dateTitle(date);
	const change: ChangeMeta = { words: how.words, count: how.count(before, after), subject, reveal: block === undefined ? { date } : { date, key: block.key } };
	const said = { title: subject, date, version: structured.version, entry: id };
	const text = entry === undefined ? word('journal.saved.removed', said) : word('journal.saved', { ...said, blocks: entry.blocks.length - 1 });
	return done(text, structured, change);
}

/** `add_entry`: a new entry, placed by its time, or at the end of the day with none; the day's page is made when it has none. */
export function addEntry(dir: string, input: EntryInput, wrote: (date: string) => void, today: () => string): ToolResult {
	const late = tooLate(input.date, input.future, today);
	if (late !== null) return late;
	const day = opened(dir, input.date, input.version, false);
	if ('content' in day) return day;
	if (input.text.trim() === '') return refused('input', { field: 'text' });
	const time = input.time ?? null;
	const title = input.title === undefined || input.title.trim() === '' ? null : input.title.trim();
	if (time === null && title === null) return refused('untimed');
	const e: Edit = { op: 'entry', date: input.date, time, title, text: input.text };
	const heading = entryHeading(time, title);
	return save(dir, input.date, day.text, plan(input.date, day.text, e), {
		words: 'journal.change.entry',
		// With a time, the one entry at it; with none, the new one is the last with that heading.
		at: (after) => blocksOf(after).filter((b) => b.text === heading).at(time === null ? -1 : 0)?.start ?? null,
		count: () => 1,
	}, wrote);
}

/** `replace_block`, `delete_block` and `insert_after`: one anchored block replaced, removed, or written after. */
export function changeBlock(dir: string, op: BlockOp, input: AnchorInput & { text?: string }, wrote: (date: string) => void, today: () => string): ToolResult {
	const found = entryOpened(dir, input, today);
	if ('content' in found) return found;
	const { before, entry } = found;
	const block = anchored(input.date, entry, input);
	if ('content' in block) return block;
	const text = input.text ?? '';
	if (op !== 'delete' && text.trim() === '') return refused('input', { field: 'text' });
	const heading = block === entry.blocks[0];
	// A heading taken from over its writing would hand that writing to the entry above, or leave it under none.
	if (op === 'delete' && heading && entry.blocks.length > 1) return refused('not-empty', { entry: input.entry });
	const span = { date: input.date, start: block.start, end: block.end, before: block.text };
	const e: Edit = op === 'insert' ? { op: 'insert', ...span, text } : { op: 'replace', ...span, after: op === 'delete' ? '' : text };
	return save(dir, input.date, before, plan(input.date, before, e), {
		words: `journal.change.${op}`,
		// A heading given a time may have moved its entry into time order: it is where its entry now is.
		at: (after) => (op === 'delete' ? null : op === 'insert' ? block.end + 2 : heading ? headingAt(after, input.entry) : block.start),
		entry: input.entry,
		count: (was, after) => (op === 'insert' ? blocksOf(after).length - blocksOf(was ?? '').length : 1),
	}, wrote);
}

/**
 * `replace_entry`: everything under an entry's heading becomes `text`. A heading that opens `text` becomes the entry's own
 * (a bot that sends the entry back whole, as it read it, and one that sends the writing alone, are both right, so one call
 * shortens or rewrites an entry). A heading with nothing under it is refused, since it would say "retitle" and do
 * "empty": that is `replace_block`'s to do, or `delete_entry`'s.
 * Three of the store's own edits, planned one on the other and written once: what is there goes (`range`), the new writing
 * follows the heading (`insert`: the store's rules for writing), then the heading changes (`replace`: its rules for a
 * heading, the line's id kept, the entry moved into time order). In that order the day is never bigger on the way than it
 * ends, so a day near its limit can still be made shorter.
 */
export function replaceEntry(dir: string, input: EntryAnchor & { text: string }, wrote: (date: string) => void, today: () => string): ToolResult {
	const found = entryOpened(dir, input, today);
	if ('content' in found) return found;
	const { before, entry } = found;
	const { date } = input;
	const head = entry.blocks[0]!;
	const last = entry.blocks.at(-1)!;
	const opening = blocksOf(input.text)[0];
	const heading = opening?.kind === 'heading' ? opening : null;
	const writing = heading === null ? input.text : input.text.slice(heading.end);
	if (writing.trim() === '') return heading === null ? refused('input', { field: 'text' }) : refused('no-writing');
	const at = { date, start: head.start, end: head.end, before: head.text };
	const steps: ((text: string) => Edit)[] = [];
	if (last !== head) steps.push((text) => ({ op: 'range', date, start: head.end, end: last.end, before: text.slice(head.end, last.end), after: '' }));
	steps.push(() => ({ op: 'insert', ...at, text: writing }));
	if (heading !== null && heading.text !== head.text) steps.push(() => ({ op: 'replace', ...at, after: heading.text }));
	const planned = steps.reduce<Plan>((p, step) => (p.ok ? plan(date, p.text, step(p.text)) : p), { ok: true, text: before });
	return save(dir, date, before, planned, {
		words: 'journal.change.replace',
		at: (after) => headingAt(after, input.entry),
		entry: input.entry,
		count: (_was, after) => entrySpansOf(after).find((e) => e.id === input.entry)!.blocks.length - 1,
	}, wrote);
}

/** `delete_entry`: an entry's heading and all the writing under it, as the person's own removal of an entry is planned. */
export function deleteEntry(dir: string, input: EntryAnchor, wrote: (date: string) => void, today: () => string): ToolResult {
	const found = entryOpened(dir, input, today);
	if ('content' in found) return found;
	const { before, entry } = found;
	// The store names an entry as the page does: by its heading's key and the keys of the blocks seen under it.
	const e: Edit = { op: 'remove', date: input.date, entry: entry.blocks[0]!.key, blocks: entry.blocks.map((b) => b.key) };
	return save(dir, input.date, before, plan(input.date, before, e), {
		words: 'journal.change.remove', at: () => null, entry: input.entry, count: () => entry.blocks.length,
	}, wrote);
}
