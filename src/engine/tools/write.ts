// The four writes (docs/specification/plugin.md § Tools): `add_entry`, `replace_block`, `delete_block`, `insert_after`.
// Each reads the day, checks the version the bot read against the very text it then plans on, finds the anchored block,
// plans the edit with the store's own planner (`plan`: the day's rules, the same refusals the person's edits get) and
// writes it atomically (`writeDay`). A refusal writes nothing.
import type { ChangeMeta, ToolResult } from '../../vendor/plugin-host/plugin-host.ts';
import {
	blocksOf, checkDay, dateHeading, dateTitle, dayPath, entriesOf, entryHeading, entryOf, isDate, keyedBlocks, withIds, type SpanBlock,
} from '../../format/index.ts';
import type { Edit, WriteResult } from '../../seam-types.ts';
import { TOO_BIG_VARS, plan, readDayFile, version as versionOf, writeDay, type Refusal } from '../../store/index.ts';
import { problemText, word } from '../words.ts';
import { done, refused } from './result.ts';

export interface EntryInput { date: string; time?: string; text: string; title?: string; version?: string | null; future?: boolean }
export interface AnchorInput { date: string; version: string | null; entry: string; block: string; nth?: number; future?: boolean }
export type BlockOp = 'replace' | 'delete' | 'insert';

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

/** The block `a` names: under the entry whose id is `a.entry`, whose whole text is `a.block`, the `nth` such from the top. */
function anchored(date: string, text: string, a: AnchorInput): SpanBlock | ToolResult {
	const blocks = blocksOf(text);
	const want = a.block.trim();
	if (want === dateHeading(date)) return refused('date-heading');
	const entry = entriesOf(text).find((e) => e.id === a.entry);
	const vars = { ...about(date), entry: a.entry };
	if (entry === undefined) return refused('no-entry', vars);
	const first = blocks.findIndex((b) => b.start === entry.start);
	const next = blocks.findIndex((b, i) => i > first && b.kind === 'heading');
	const matches = blocks.slice(first, next < 0 ? blocks.length : next).filter((b) => b.text.trim() === want);
	if (matches.length === 0) return refused('no-block', vars);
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
		// The bot cannot send a move; were one to arrive, it is refused as a heading is.
		case 'changed': return refused('stale');
		case 'unreadable': return r.say === 'journal.problem.entry-untimed' ? refused('untimed') : refused('input', { field: 'text' });
		// The bot's tools never send `move`, `remove`, `clear` or `join`: should one of their refusals reach here, the
		// sentence that holds is the one for a page that has moved on, or for writing not taken.
		case 'order': return refused('stale');
		case 'join': return refused('input', { field: 'text' });
	}
}

/** What a write says of itself: its change words, where the changed block now starts (null for a removal: `removedFrom`,
 * the id of the entry it was in, then names the entry), and how many blocks it wrote. */
interface Wrote {
	words: string;
	at: (after: string) => number | null;
	removedFrom?: string;
	count: (before: string | null, after: string) => number;
}

/** The id of the entry holding the place `at` in `text`: the last entry starting at or before it. */
const entryAt = (text: string, at: number): string | undefined => entriesOf(text).filter((e) => e.start <= at).at(-1)?.id;

/** Plans `e` on `before`, writes it, and answers with the day's new version, the block's key and the change line. */
function save(dir: string, before: string | null, e: Edit, how: Wrote, wrote: (date: string) => void): ToolResult {
	const planned = plan(e.date, before, e);
	if (!planned.ok) return storeRefusal(e.date, planned);
	writeDay(dir, e.date, planned.text);
	wrote(e.date);
	const after = planned.text;
	const at = how.at(after);
	const block = at === null ? undefined : keyedBlocks(after).find((b) => b.start === at);
	const structured: WriteResult = { date: e.date, version: versionOf(after), entry: (at === null ? how.removedFrom : entryAt(after, at)) ?? '' };
	if (block !== undefined) structured.key = block.key;
	const subject = dateTitle(e.date);
	const change: ChangeMeta = { words: how.words, count: how.count(before, after), subject, reveal: block === undefined ? { date: e.date } : { date: e.date, key: block.key } };
	return done(word('journal.saved', { title: subject, date: e.date, version: structured.version }), structured, change);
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
	return save(dir, day.text, e, {
		words: 'journal.change.entry',
		// With a time, the one entry at it; with none, the new one is the last with that heading.
		at: (after) => blocksOf(after).filter((b) => b.text === heading).at(time === null ? -1 : 0)?.start ?? null,
		count: () => 1,
	}, wrote);
}

/**
 * Where a replaced block now starts. A heading given a time may have moved its entry into time order; it is found by that
 * time, which no other entry of the day has. Anything else stays where it was.
 */
function landedHeading(after: string, block: SpanBlock, text: string): number {
	const time = block.kind === 'heading' ? entryOf(text.trim())?.time ?? null : null;
	if (time === null) return block.start;
	return blocksOf(after).find((b) => b.kind === 'heading' && entryOf(b.text)?.time === time)?.start ?? block.start;
}

/** `replace_block`, `delete_block` and `insert_after`: one anchored block replaced, removed, or written after. */
export function changeBlock(dir: string, op: BlockOp, input: AnchorInput & { text?: string }, wrote: (date: string) => void, today: () => string): ToolResult {
	const late = tooLate(input.date, input.future, today);
	if (late !== null) return late;
	const day = opened(dir, input.date, input.version, true);
	if ('content' in day) return day;
	// The day as the save writes it, each entry with its id: the block's place, found here, is its place in what is saved.
	const before = withIds(day.text!);
	const block = anchored(input.date, before, input);
	if ('content' in block) return block;
	const text = input.text ?? '';
	if (op !== 'delete' && text.trim() === '') return refused('input', { field: 'text' });
	const span = { date: input.date, start: block.start, end: block.end, before: block.text };
	const e: Edit = op === 'insert' ? { op: 'insert', ...span, text } : { op: 'replace', ...span, after: op === 'delete' ? '' : text };
	return save(dir, before, e, {
		words: `journal.change.${op}`,
		at: (after) => (op === 'delete' ? null : op === 'insert' ? block.end + 2 : landedHeading(after, block, text)),
		// A key does not depend on place, so the entry a removal was in keeps its id (unless its heading was what went).
		removedFrom: entryAt(before, block.start),
		count: (was, after) => (op === 'insert' ? blocksOf(after).length - blocksOf(was ?? '').length : 1),
	}, wrote);
}
