// THE DAY FILE, DECLARED ONCE. The reader, the save check and the tests all ask this file what a day looks like; none
// restates a rule. Carried from the proof's `format.ts`, with the blocks from nclite's parser in place of its mirror.
//
// One file per day at `YYYY/MM/YYYY-MM-DD.md`:
//   - the first line is `# Weekday D Month YYYY`, matching the file's date;
//   - each `## HH:MM` (optionally ` · Title`) starts an entry, `00:00` to `23:59`, and so does `## Title` alone: an entry
//     with no time (GM, 2026-11-09), whose title does not start like a time;
//   - an entry's body is paragraphs, lists and quotes; nothing else.
// No front matter, no HTML, lines end with a plain `\n`. One id is kept, and only one: an entry's own, in a comment that
// ends its heading line (GM, 2026-12-15; its form is `readId` and `writeId`, blocks.ts). A day needs none to be valid: an
// entry written with no marker is a whole entry, and is given one the next time its day is saved (`withIds`, entries.ts).
import { blocksOf, readId, type SpanBlock } from './blocks.ts';
import { dateTitle } from './dates.ts';

/** The most bytes a day file may hold; a larger one is not read, and no write may make one. */
export const MAX_DAY_BYTES = 256 * 1024;
/**
 * The most top-level blocks a day may hold, and the most bytes its text may take sent as a JSON string. A day over either
 * is too big, as one over {@link MAX_DAY_BYTES} is: each block costs its answer a key and offsets, and a control character
 * is sent as six bytes, so a day legal by size could otherwise answer past the contract's reply limit.
 */
export const MAX_DAY_BLOCKS = 2000;
export const MAX_DAY_JSON_BYTES = 384 * 1024;

/** An entry's heading with a time: `HH:MM` (00:00 to 23:59), then ` · ` and a title. */
export const ENTRY_RE = /^## ([01]\d|2[0-3]):([0-5]\d)(?: · (\S.*))?$/;
/** An entry's heading with no time: a title alone, one that does not start like a time (`9:30`, `21:30 …`). */
export const UNTIMED_RE = /^## (?!\d{1,2}:\d{2}(?:\s|$))(\S.*)$/;
/** A time as an entry and the person's edits name it. */
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
/** The block kinds an entry's body may hold. */
export const BODY_KINDS: readonly string[] = ['paragraph', 'list', 'blockquote'];
/** A tag-shaped run. The parser never renders HTML, but the format refuses it outright. */
const HTML_RE = /<\/?[a-zA-Z][^>]*>/;
/** The most problems a day lists: a page broken on every line still answers in a small reply. */
export const MAX_PROBLEMS = 20;

export function dateHeading(date: string): string {
	return `# ${dateTitle(date)}`;
}

/** An entry's heading: its time and title, or its title alone. An entry has one or the other, or both. */
export function entryHeading(time: string | null, title: string | null = null): string {
	if (time === null) return `## ${title ?? ''}`;
	return title === null ? `## ${time}` : `## ${time} · ${title}`;
}

/**
 * An entry heading's parts, or null when `line` is not one. An entry with no time has a title. Neither holds the line's id
 * marker: `id` is the id it stores, null with none (the id the entry then answers to is worked out in its day: `entriesOf`).
 */
export function entryOf(line: string): { time: string | null; title: string | null; id: string | null } | null {
	const { text, id } = readId(line);
	const m = ENTRY_RE.exec(text);
	if (m !== null) return { time: `${m[1]}:${m[2]}`, title: m[3] ?? null, id };
	const u = UNTIMED_RE.exec(text);
	return u === null ? null : { time: null, title: u[1]!, id };
}

/** What is wrong with a day, by code; the engine words it (`src/engine/words.ts`). */
export type Problem =
	| { code: 'line-ends' }
	| { code: 'html' }
	| { code: 'date-line'; heading: string }
	| { code: 'entry-heading'; text: string }
	| { code: 'outside-entry' }
	| { code: 'body-kind'; kind: string };

const same = (a: Problem, b: Problem): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * What is wrong with `text` as the file for `date`; empty when nothing is. Checked on every read and on every save, after
 * the splice, before the write. A problem said twice is listed once, and at most {@link MAX_PROBLEMS} are listed.
 */
export function checkDay(date: string, text: string, blocks: SpanBlock[] = blocksOf(text)): Problem[] {
	const problems: Problem[] = [];
	const add = (p: Problem) => {
		if (problems.length < MAX_PROBLEMS && !problems.some((q) => same(p, q))) problems.push(p);
	};
	if (text.includes('\r')) add({ code: 'line-ends' });
	if (HTML_RE.test(text)) add({ code: 'html' });
	const [first, ...rest] = blocks;
	if (first === undefined || first.text !== dateHeading(date)) add({ code: 'date-line', heading: dateHeading(date) });
	let inEntry = false;
	for (const block of rest) {
		if (block.kind === 'heading') {
			if (entryOf(block.text) === null) add({ code: 'entry-heading', text: block.text.slice(0, 120) });
			inEntry = true;
			continue;
		}
		if (!inEntry) add({ code: 'outside-entry' });
		if (!BODY_KINDS.includes(block.kind)) add({ code: 'body-kind', kind: block.kind });
	}
	return problems;
}
