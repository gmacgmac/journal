// The eight edits a page can ask for, each planned as pure text in, text out (carried from the proof's `store/edits.ts`).
// Every one is anchored to bytes the editor saw and is refused, never merged, when those bytes have changed; every result
// is checked against the day's rules (`src/format/`).
//
//   replace  one block becomes other writing (empty deletes it)
//   insert   new writing after a block
//   entry    a new entry: with a time, placed in time order; with none (a title alone), at the end of the day; the
//            day's page is made if missing
//   range    exact bytes swapped for others: how an undo is applied
//   move     an entry, named by its id, to before another entry (null: the end of the day)
//   remove   an entry, named by its id, writing and all
//   clear    every entry of a day the person saw (named by its version); the date line stays
//   join     two paragraphs, named by their keys, become the one paragraph given (Backspace at the start of the second)
//
// `move`, `remove`, `clear` and `join` name what the person saw and are refused when it is gone; the engine finds the bytes
// itself, so a file spaced by hand is no obstacle. A `move` and a `remove` name an entry by its heading's key, which is
// the entry as the page saw it; the id an entry stores is what the bot's tools name it by (`entriesOf`).
//
// A block open for writing survives a write earlier in the day (D29): when `start..end` no longer holds `before` but exactly
// one top-level block of the day now equals it, a `replace` or an `insert` anchors to that block. A `range` never moves.
//
// EVERY SAVE LEAVES EVERY ENTRY ITS ID IN THE FILE (GM, 2026-12-15). The day is given its ids first (`withIds`) and the
// edit is planned on that, so an entry keeps the id a reader was told before the save, wherever the edit puts it; what the
// edit adds is given its id last (`checked`). A heading's block is its words alone (`blocksOf`), so the marker is never an
// editor's to change: a new heading takes the place of the old one's words, and the line keeps the id it had.
import {
	MAX_DAY_BLOCKS, MAX_DAY_BYTES, TIME_RE, blocksOf, checkDay, dateHeading, entryHeading, entryOf, entrySpansOf, inOrder, keyedBlocks, kindsOf,
	placesFor, readId, timePlace, withIds, writeId, type EntrySpan, type KeyedBlock, type Problem, type SpanBlock,
} from '../format/index.ts';
import type { WordKey } from '../engine/words.ts';
import type { Edit, RangeEdit } from '../seam-types.ts';
import { dayFits } from './size.ts';
import { version } from './store.ts';

export type RefusalCode = 'unreadable' | 'changed' | 'rules' | 'heading' | 'date-heading' | 'entry-exists' | 'malformed' | 'too-big' | 'order' | 'join';

/** Why an edit was not saved: its status and code, the words key that says so, and the rules broken for `rules`. */
export interface Refusal {
	ok: false;
	status: 400 | 409 | 422;
	code: RefusalCode;
	say: WordKey;
	vars?: Record<string, string | number>;
	problems?: Problem[];
}

export type Plan = { ok: true; text: string } | Refusal;

const refuse = (status: Refusal['status'], code: RefusalCode, say: WordKey, vars?: Refusal['vars']): Refusal =>
	vars === undefined ? { ok: false, status, code, say } : { ok: false, status, code, say, vars };

/** What a too-big sentence fills: a page's limits in KB and in blocks. */
export const TOO_BIG_VARS: Readonly<Record<string, number>> = { max: MAX_DAY_BYTES / 1024, blocks: MAX_DAY_BLOCKS };

/** The day after the edit, each entry with its id, if it keeps the rules and fits (`dayFits`): a marker counts as any byte does. */
function checked(date: string, edited: string): Plan {
	const text = withIds(edited);
	const blocks = blocksOf(text);
	if (!dayFits(text, blocks)) return refuse(422, 'too-big', 'journal.problem.would-be-too-big', TOO_BIG_VARS);
	const problems = checkDay(date, text, blocks);
	return problems.length === 0 ? { ok: true, text } : { ...refuse(422, 'rules', 'journal.problem.malformed'), problems };
}

/** The block the editor opened: still at its offsets, or else the one block whose text is `before`; null when neither. */
export function anchorOf(blocks: SpanBlock[], e: { start: number; end: number; before: string }): { block: SpanBlock; index: number } | null {
	const at = blocks.findIndex((b) => b.start === e.start && b.end === e.end && b.text === e.before);
	if (at >= 0) return { block: blocks[at]!, index: at };
	const same = blocks.flatMap((b, index) => (b.text === e.before ? [{ block: b, index }] : []));
	return same.length === 1 ? same[0]! : null;
}

/** The range a delete removes: the block and the blank line after it, nothing more. */
function deleteRange(text: string, start: number, end: number): [number, number] {
	if (text.startsWith('\n\n', end)) return [start, end + 2];
	// The last block has no blank line after it, so the one before it goes instead.
	if (text.slice(start - 2, start) === '\n\n') return [start - 2, end];
	return [start, end];
}

/** Writing from the page, tidied: no blank lines round it, no trailing spaces. */
const tidy = (text: string): string => text.replace(/^(?:[ \t]*\n)+/, '').trimEnd();

/** The times of the day's entries that have one, other than the block at `skip`. */
function timesOf(blocks: SpanBlock[], skip = -1): string[] {
	const times: string[] = [];
	blocks.forEach((b, i) => {
		const entry = i === skip || b.kind !== 'heading' ? null : entryOf(b.text);
		if (entry?.time != null) times.push(entry.time);
	});
	return times;
}

function planReplace(date: string, text: string, index: number, e: Extract<Edit, { op: 'replace' }>): Plan {
	const blocks = blocksOf(text);
	const block = blocks[index]!;
	if (index === 0) return refuse(422, 'date-heading', 'journal.problem.date-heading');
	const after = tidy(e.after);
	if (after === '') {
		const [from, to] = deleteRange(text, block.start, block.end);
		return checked(date, text.slice(0, from) + text.slice(to));
	}
	const now = kindsOf(after);
	if (block.kind === 'heading') {
		const entry = entryOf(after);
		if (now.length !== 1 || entry === null) return refuse(422, 'heading', 'journal.problem.entry-heading-form');
		if (entry.time !== null && timesOf(blocks, index).includes(entry.time)) return refuse(422, 'entry-exists', 'journal.problem.entry-exists', { time: entry.time });
	} else if (now.includes('heading')) return refuse(422, 'heading', 'journal.problem.heading');
	if (block.kind !== 'heading') return checked(date, text.slice(0, block.start) + after + text.slice(block.end));
	// The line keeps its id whatever the new heading says: a marker sent with it is not the writer's to choose.
	const id = readId(text.slice(block.start, block.end)).id;
	const heading = id === null ? readId(after).text : writeId(after, id);
	return checked(date, inTimeOrder(text.slice(0, block.start) + heading + text.slice(block.end), index));
}

/**
 * `text` with the entry whose heading is block `index` moved into time order, as a new entry is placed: a time changed to a
 * later or earlier one moves its entry there (GM, 2026-11-19). An entry with no time, or one already between the entries
 * timed before and after it, stays where it is.
 */
function inTimeOrder(text: string, index: number): string {
	const heading = blocksOf(text)[index]!;
	const spans = entrySpansOf(text);
	const from = spans.findIndex((e) => e.blocks[0]!.start === heading.start);
	const time = spans[from]?.time ?? null;
	if (time === null) return text;
	const above = spans.slice(0, from).filter((e) => e.time !== null).at(-1)?.time;
	const below = spans.slice(from + 1).find((e) => e.time !== null)?.time;
	if (inOrder(time, above, below)) return text;
	const rest = spans.filter((_, i) => i !== from);
	rest.splice(timePlace(rest, time), 0, spans[from]!);
	return rebuilt(text, rest);
}

function planInsert(date: string, text: string, index: number, e: Extract<Edit, { op: 'insert' }>): Plan {
	const add = tidy(e.text);
	if (add === '') return refuse(400, 'unreadable', 'journal.problem.empty');
	if (kindsOf(add).includes('heading')) return refuse(422, 'heading', 'journal.problem.heading');
	const at = blocksOf(text)[index]!.end;
	return checked(date, `${text.slice(0, at)}\n\n${add}${text.slice(at)}`);
}

/**
 * A new entry with a time goes before the first entry with a later time (one with no time stays where it is); a new entry
 * with no time, a title alone, goes at the end of the day.
 */
function planEntry(date: string, text: string | null, e: Extract<Edit, { op: 'entry' }>): Plan {
	// A title is words: a marker typed after them is no id of the writer's choosing, and goes.
	const title = e.title === null ? null : readId(e.title.trim()).text.trim() || null;
	const body = tidy(e.text);
	if (title !== null && /[\r\n]/.test(title)) return refuse(400, 'unreadable', 'journal.problem.entry-time');
	if (e.time !== null && !TIME_RE.test(e.time)) return refuse(400, 'unreadable', 'journal.problem.entry-time');
	const heading = entryHeading(e.time, title);
	// No time needs a title, and one that reads back as itself (not one that starts like a time).
	const read = entryOf(heading);
	if (read === null || read.time !== e.time || read.title !== title) return refuse(400, 'unreadable', 'journal.problem.entry-untimed');
	if (body !== '' && kindsOf(body).includes('heading')) return refuse(422, 'heading', 'journal.problem.heading');
	const entry = body === '' ? heading : `${heading}\n\n${body}`;
	if (text === null) return checked(date, `${dateHeading(date)}\n\n${entry}\n`);
	const blocks = blocksOf(text);
	if (e.time === null) return checked(date, `${text.trimEnd()}\n\n${entry}\n`);
	const time = e.time;
	if (timesOf(blocks).includes(time)) return refuse(422, 'entry-exists', 'journal.problem.entry-exists', { time });
	const spans = entrySpansOf(text);
	const later = spans[timePlace(spans, time)]?.blocks[0];
	if (later !== undefined) return checked(date, `${text.slice(0, later.start)}${entry}\n\n${text.slice(later.start)}`);
	return checked(date, `${text.trimEnd()}\n\n${entry}\n`);
}

/**
 * Where the place `at` of `text` is in the same day with its ids (`withIds`): past the marker written on each heading
 * line that ends before it. A line that ends exactly there counts when `on` is true.
 */
function withIdsAt(text: string, at: number, on: boolean): number {
	let to = at;
	for (const e of entrySpansOf(text)) {
		const heading = e.blocks[0]!;
		if (heading.end < at || (on && heading.end === at)) to += writeId(heading.text, e.id).length - (heading.end - heading.start);
	}
	return to;
}

/**
 * A `range` names bytes of the file as it was read, and is held to them; it is then made in the day with its ids, its
 * places moved to where they are there. It starts after the marker of a heading it follows, and ends before the marker of
 * a heading it ends on, so a line whose words it changes keeps its id. The page names a heading without its marker, which
 * it is never sent: a range that ends on those words ends before the marker too.
 */
function planRange(date: string, text: string, e: RangeEdit): Plan {
	const there = text.slice(e.start, e.end);
	if (e.end > text.length || (there !== e.before && readId(there).text !== e.before)) return refuse(409, 'changed', 'journal.problem.undo-changed');
	const start = withIdsAt(text, e.start, true);
	const end = Math.max(start, withIdsAt(text, e.start + e.before.length, false));
	const day = withIds(text);
	return checked(date, day.slice(0, start) + e.after + day.slice(end));
}

/** Where the entry whose heading has `key` is among `spans`: how the page names an entry. */
const keyed = (spans: readonly EntrySpan<KeyedBlock>[], key: string): number => spans.findIndex((s) => s.blocks[0]!.key === key);

/**
 * The entry `e` names, as the person saw it: its heading's key, and exactly the blocks they saw under it. Null when it is
 * gone, has changed (writing added, changed or taken away since), or the key now names another entry with the same heading.
 */
function seenIndex(spans: readonly EntrySpan<KeyedBlock>[], e: { entry: string; blocks: readonly string[] }): number {
	const at = keyed(spans, e.entry);
	if (at < 0) return -1;
	const keys = spans[at]!.blocks.map((b) => b.key);
	return keys.length === e.blocks.length && keys.every((k, i) => k === e.blocks[i]) ? at : -1;
}

/**
 * The day rebuilt from its date line and `spans`' own text, one blank line between: whatever spacing the file had by hand
 * between its blocks is not carried, and what each entry says inside itself is.
 */
function rebuilt(text: string, spans: readonly { blocks: readonly { start: number; end: number }[] }[]): string {
	const dateLine = blocksOf(text)[0]!.text;
	const entries = spans.map((e) => text.slice(e.blocks[0]!.start, e.blocks.at(-1)!.end));
	return `${[dateLine, ...entries].join('\n\n')}\n`;
}

function planMove(date: string, text: string, e: Extract<Edit, { op: 'move' }>): Plan {
	const spans = entrySpansOf(text);
	const from = seenIndex(spans, e);
	const place = e.before === null ? spans.length : keyed(spans, e.before);
	if (from < 0 || place < 0) return refuse(409, 'changed', 'journal.problem.changed');
	if (!placesFor(spans, from).includes(place)) return refuse(422, 'order', 'journal.problem.entry-order');
	// Where it already is: nothing moves, and the file's own spacing is left alone.
	if (place === from || place === from + 1) return checked(date, text);
	const moved = spans.filter((_, i) => i !== from);
	moved.splice(place > from ? place - 1 : place, 0, spans[from]!);
	return checked(date, rebuilt(text, moved));
}

function planRemove(date: string, text: string, e: Extract<Edit, { op: 'remove' }>): Plan {
	const spans = entrySpansOf(text);
	const at = seenIndex(spans, e);
	if (at < 0) return refuse(409, 'changed', 'journal.problem.changed');
	return checked(date, rebuilt(text, spans.filter((_, i) => i !== at)));
}

/**
 * Two paragraphs, straight one after the other, become the one paragraph `text`. `text` is the editor's writing, not
 * derived here: the person may have changed the second paragraph before pressing Backspace. Whatever blank lines lay
 * between them go with the join.
 */
function planJoin(date: string, text: string, e: Extract<Edit, { op: 'join' }>): Plan {
	const blocks = keyedBlocks(text);
	const at = blocks.findIndex((b) => b.key === e.first);
	if (at < 0 || blocks[at + 1]?.key !== e.second) return refuse(409, 'changed', 'journal.problem.changed');
	const joined = tidy(e.text);
	if (blocks[at]!.kind !== 'paragraph' || blocks[at + 1]!.kind !== 'paragraph' || kindsOf(joined).join() !== 'paragraph') {
		return refuse(422, 'join', 'journal.problem.join');
	}
	return checked(date, text.slice(0, blocks[at]!.start) + joined + text.slice(blocks[at + 1]!.end));
}

function planClear(date: string, text: string, e: Extract<Edit, { op: 'clear' }>): Plan {
	if (e.version !== version(text)) return refuse(409, 'changed', 'journal.problem.changed');
	return checked(date, rebuilt(text, []));
}

/**
 * The file's text after `e`, or why not. `text` is `null` when the day has no page yet. A day that already breaks its rules
 * takes no edit at all: it is refused `malformed`, and is fixed in the file itself.
 */
export function plan(date: string, text: string | null, e: Edit): Plan {
	if (text !== null && checkDay(date, text).length > 0) return refuse(422, 'malformed', 'journal.problem.malformed');
	if (text === null) return e.op === 'entry' ? planEntry(date, null, e) : refuse(409, 'changed', 'journal.problem.no-page');
	// What names bytes or the whole file is held to the file as it was read.
	if (e.op === 'range') return planRange(date, text, e);
	if (e.op === 'clear') return planClear(date, text, e);
	const day = withIds(text);
	if (e.op === 'entry') return planEntry(date, day, e);
	if (e.op === 'move') return planMove(date, day, e);
	if (e.op === 'remove') return planRemove(date, day, e);
	if (e.op === 'join') return planJoin(date, day, e);
	// The block is found in the file as its editor saw it, and changed in the day with its ids: a marker moves the blocks
	// after it, never their order or their words.
	const found = anchorOf(blocksOf(text), e);
	if (found === null) return refuse(409, 'changed', 'journal.problem.changed');
	return e.op === 'replace' ? planReplace(date, day, found.index, e) : planInsert(date, day, found.index, e);
}

/** The edit that puts `before` back, over exactly the bytes that changed. */
export function undoOf(date: string, before: string, after: string): RangeEdit {
	let head = 0;
	while (head < before.length && head < after.length && before[head] === after[head]) head += 1;
	let tail = 0;
	while (tail < before.length - head && tail < after.length - head && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail += 1;
	return { op: 'range', date, start: head, end: after.length - tail, before: after.slice(head, after.length - tail), after: before.slice(head, before.length - tail) };
}

/** Whether `e` is an Edit the store can plan: its op's fields of the right types, offsets whole numbers in order. */
export function isEdit(e: unknown): e is Edit {
	if (typeof e !== 'object' || e === null || Array.isArray(e)) return false;
	const v = e as Record<string, unknown>;
	const str = (k: string) => typeof v[k] === 'string';
	const keys = () => Array.isArray(v.blocks) && v.blocks.length > 0 && v.blocks.every((k) => typeof k === 'string');
	const offsets = () => Number.isSafeInteger(v.start) && Number.isSafeInteger(v.end) && (v.start as number) >= 0 && (v.end as number) >= (v.start as number);
	if (!str('date')) return false;
	switch (v.op) {
		case 'replace': case 'range': return offsets() && str('before') && str('after');
		case 'insert': return offsets() && str('before') && str('text');
		case 'move': return str('entry') && keys() && (v.before === null || str('before'));
		case 'remove': return str('entry') && keys();
		case 'clear': return str('version');
		case 'join': return str('first') && str('second') && str('text');
		case 'entry': return (v.time === null || str('time')) && str('text') && (v.title === null || str('title'));
		default: return false;
	}
}
