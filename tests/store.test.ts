// The proof's store, edit and undo tests (nclite prototypes/journal-paper/store.test.ts), carried over, and the spec's
// § The data: a day that breaks the rules, a day too big, an atomic write, untouched bytes over every sample day.
import assert from 'node:assert/strict';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
	MAX_DAY_BLOCKS, MAX_DAY_BYTES, MAX_DAY_JSON_BYTES, blocksOf, dateHeading, dayPath, entriesOf, entrySpansOf, keyedBlocks as keyedBlocksOf, withIds, withoutIds,
} from '../src/format/index.ts';
import type { Edit } from '../src/seam-types.ts';
import { applyEdit, dayFile, plan, readDayFile, undoOf, version, writeDay, type Plan } from '../src/store/index.ts';
import { DAYS, sampleDays, scratch } from './fixtures/days.ts';

const DATE = '2026-10-01';
/** The key of each entry's heading in `text`: what the view names an entry by. */
const headKeys = (text: string): string[] => entrySpansOf(text).map((e) => e.blocks[0]!.key);
/** The keys of the blocks of the entry whose heading has `key` in `text`: what the view sends as the entry it saw. */
const seenKeys = (text: string, key: string): string[] => entrySpansOf(text).find((e) => e.blocks[0]!.key === key)?.blocks.map((b) => b.key) ?? ['gone-0'];
const read = (dir: string, date = DATE): string => readFileSync(dayFile(dir, date), 'utf8');

function replaceOf(dir: string, index: number, after: string, date = DATE): Extract<Edit, { op: 'replace' }> {
	const b = blocksOf(read(dir, date))[index]!;
	return { op: 'replace', date, start: b.start, end: b.end, before: b.text, after };
}

const status = (p: Plan): number | 'ok' => (p.ok ? 'ok' : p.status);
const code = (p: Plan): string => (p.ok ? 'ok' : p.code);
const textOf = (p: Plan): string => {
	assert.ok(p.ok, JSON.stringify(p));
	return p.text;
};
/** What an edit did to the day's writing: the day it gives, the ids a save stores set aside (they have their own tests, below). */
const wordsOf = (p: Plan): string => withoutIds(textOf(p));

test('a save changes only its block’s range; every byte outside it is the same', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	// A day whose entries hold their ids, as any saved day does: a save then adds no byte of its own.
	writeDay(dir, DATE, withIds(read(dir)));
	const paragraphs = blocksOf(read(dir)).map((b, i) => [b, i] as const).filter(([b]) => /^[A-Z]/.test(b.text));
	for (const [, index] of paragraphs) {
		const text = read(dir);
		const e = replaceOf(dir, index, 'A corrected sentence, nothing more.');
		assert.ok(applyEdit(dir, e).ok);
		const now = read(dir);
		assert.equal(now.slice(0, e.start), text.slice(0, e.start));
		assert.equal(now.slice(e.start + e.after.length), text.slice(e.end));
	}
});

test('a write leaves every untouched block’s bytes as they were, over every sample day', () => {
	for (const [date, text] of sampleDays()) {
		const blocks = blocksOf(text);
		blocks.forEach((b, i) => {
			if (i === 0 || b.kind === 'heading') return;
			const after = textOf(plan(date, text, { op: 'replace', date, start: b.start, end: b.end, before: b.text, after: 'Changed.' }));
			const others = blocksOf(after).filter((x) => x.text !== 'Changed.').map((x) => x.text);
			assert.deepEqual(others, blocks.filter((_, j) => j !== i).map((x) => x.text), `${date} block ${i}`);
			assert.equal(withoutIds(after), text.slice(0, b.start) + 'Changed.' + text.slice(b.end), `${date} block ${i}`);
		});
	}
});

test('a stale “before” is refused with the current text, and the file is untouched', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	const e = replaceOf(dir, 2, 'My edit.');
	const botText = read(dir).replace(e.before, `${e.before} The bot added this.`);
	writeFileSync(dayFile(dir, DATE), botText);
	const result = applyEdit(dir, e);
	assert.ok(!result.ok);
	assert.equal(result.status, 409);
	assert.equal(read(dir), botText);
	assert.deepEqual(result.file, { state: 'text', text: botText });
});

test('a block whose bytes still match but which grew on disk is refused too', () => {
	const e = replaceOf(DAYS, 2, 'My edit.');
	const text = read(DAYS);
	assert.equal(status(plan(DATE, text.slice(0, e.end) + '\nand a line the bot added' + text.slice(e.end), e)), 409);
});

test('an open block survives a write earlier in the day: its text found once, the edit moves to it', () => {
	const text = read(DAYS);
	const e = replaceOf(DAYS, 5, 'Moved and saved.');
	const insert: Edit = { op: 'insert', date: DATE, start: e.start, end: e.end, before: e.before, text: 'Added after.' };
	const earlier = text.replace('## 06:50\n\n', '## 06:50\n\nThe bot wrote this first.\n\n');
	const replaced = wordsOf(plan(DATE, earlier, e));
	assert.equal(replaced, earlier.replace(e.before, 'Moved and saved.'));
	assert.equal(wordsOf(plan(DATE, earlier, insert)), earlier.replace(e.before, `${e.before}\n\nAdded after.`));
});

test('a before found twice, or not at all, is refused changed', () => {
	const text = read(DAYS);
	const e = replaceOf(DAYS, 5, 'Mine.');
	const twice = text.replace('## 13:15', `## 06:55\n\n${e.before}\n\n## 13:15`);
	assert.equal(code(plan(DATE, twice, e)), 'changed');
	assert.equal(code(plan(DATE, text.replace(e.before, 'Someone else’s.'), e)), 'changed');
});

test('writing can’t add a heading, but may become two paragraphs or a list', () => {
	const text = read(DAYS);
	assert.equal(code(plan(DATE, text, replaceOf(DAYS, 2, 'Still a paragraph.\n\n## 23:00 · Sneaked in'))), 'heading');
	assert.equal(status(plan(DATE, text, replaceOf(DAYS, 2, 'One paragraph\n\nbecomes two'))), 'ok');
	assert.equal(status(plan(DATE, text, replaceOf(DAYS, 2, '- [ ] now a to-do'))), 'ok');
});

test('an entry heading stays one entry heading at a free time; the date heading cannot be edited', () => {
	const text = read(DAYS);
	assert.equal(status(plan(DATE, text, replaceOf(DAYS, 1, '## 07:05 · Earlier than I thought'))), 'ok');
	assert.equal(code(plan(DATE, text, replaceOf(DAYS, 1, 'not a heading'))), 'heading');
	assert.equal(code(plan(DATE, text, replaceOf(DAYS, 1, '## 25:99'))), 'heading');
	assert.equal(code(plan(DATE, text, replaceOf(DAYS, 1, '## 13:15'))), 'entry-exists');
	assert.equal(code(plan(DATE, text, replaceOf(DAYS, 0, '# Friday 2 October 2026'))), 'date-heading');
});

test('deleting a block removes it and the blank line after it, nothing more', () => {
	const e = replaceOf(DAYS, 2, '');
	const text = read(DAYS);
	assert.equal(wordsOf(plan(DATE, text, e)), text.slice(0, e.start) + text.slice(e.end + 2));
});

test('deleting the last block takes the blank line before it instead', () => {
	const e = replaceOf(DAYS, blocksOf(read(DAYS)).length - 1, '');
	const text = read(DAYS);
	assert.equal(wordsOf(plan(DATE, text, e)), text.slice(0, e.start - 2) + text.slice(e.end));
});

test('insert adds writing straight after its block, and never a heading', () => {
	const text = read(DAYS);
	const b = blocksOf(text)[2]!;
	const at = { date: DATE, start: b.start, end: b.end, before: b.text };
	assert.equal(wordsOf(plan(DATE, text, { op: 'insert', ...at, text: 'A new paragraph.' })), `${text.slice(0, b.end)}\n\nA new paragraph.${text.slice(b.end)}`);
	assert.equal(code(plan(DATE, text, { op: 'insert', ...at, text: '## 23:00' })), 'heading');
	assert.equal(status(plan(DATE, text.replace(b.text, `${b.text} more`), { op: 'insert', ...at, text: 'x' })), 409);
});

test('a new entry lands in time order, makes the day’s page when there is none, and never takes a time twice', () => {
	const text = read(DAYS);
	const entry = (time: string, t: string | null = null): Edit => ({ op: 'entry', date: DATE, time, title: t, text: 'Written by hand.' });
	const times = (s: string): string[] => blocksOf(s).map((b) => b.text).filter((x) => x.startsWith('## ')).map((x) => x.slice(3, 8));
	for (const time of ['05:00', '13:16', '17:00', '23:59']) assert.deepEqual(times(textOf(plan(DATE, text, entry(time, 'A title')))), [...times(text), time].sort(), time);
	assert.equal(code(plan(DATE, text, entry('13:15'))), 'entry-exists');
	assert.equal(code(plan(DATE, text, entry('9:00'))), 'unreadable');
	assert.ok(textOf(plan('2026-10-03', null, { ...entry('09:00'), date: '2026-10-03' })).startsWith(dateHeading('2026-10-03')));
});

test('every saved edit comes back with an undo that restores the file exactly', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	// A day whose entries hold their ids, as any saved day does: nothing but the edit is then there to undo.
	writeDay(dir, DATE, withIds(read(dir)));
	const original = read(dir);
	const b = blocksOf(original)[2]!;
	const edits: Edit[] = [
		replaceOf(dir, 2, 'Rewritten **completely**.'),
		{ op: 'insert', date: DATE, start: b.start, end: b.end, before: b.text, text: '- [ ] a to-do' },
		{ op: 'entry', date: DATE, time: '12:00', title: 'Lunch', text: 'Soup.' },
		replaceOf(dir, 2, ''),
	];
	for (const e of edits) {
		const result = applyEdit(dir, e);
		assert.ok(result.ok, JSON.stringify(result));
		assert.ok(applyEdit(dir, result.undo).ok);
		assert.equal(read(dir), original, e.op);
	}
});

test('an undo is refused once the bytes it would put back over have changed, and never moves', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	const result = applyEdit(dir, replaceOf(dir, 2, 'Mine.'));
	assert.ok(result.ok);
	const saved = read(dir);
	writeFileSync(dayFile(dir, DATE), saved.replace('Mine.', 'Mine, then the bot’s.'));
	const undo = applyEdit(dir, result.undo);
	assert.equal(!undo.ok && undo.status, 409);
	const above = saved.replace('## 06:50', '## 06:49\n\nAbove.\n\n## 06:50');
	assert.notEqual(above, saved);
	assert.equal(code(plan(DATE, above, result.undo)), 'changed');
});

test('a new entry on a missing day makes its page; its undo leaves a bare page', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	const date = '2026-10-03';
	assert.ok(!existsSync(join(dir, dayPath(date))));
	const result = applyEdit(dir, { op: 'entry', date, time: '10:00', title: null, text: 'A quiet Saturday.' });
	assert.ok(result.ok);
	assert.ok(applyEdit(dir, result.undo).ok);
	assert.equal(read(dir, date), `${dateHeading(date)}\n`);
});

test('a day that breaks the rules is read with its problems and refused for every write', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	const broken = `${read(dir)}\n<div>by hand</div>\n`;
	writeFileSync(dayFile(dir, DATE), broken);
	assert.deepEqual(readDayFile(dir, DATE), { state: 'text', text: broken });
	const b = blocksOf(broken)[2]!;
	const edits: Edit[] = [
		{ op: 'replace', date: DATE, start: b.start, end: b.end, before: b.text, after: 'x' },
		{ op: 'insert', date: DATE, start: b.start, end: b.end, before: b.text, text: 'x' },
		{ op: 'entry', date: DATE, time: '23:00', title: null, text: 'x' },
		{ op: 'range', date: DATE, start: 0, end: 1, before: '#', after: '#' },
	];
	for (const e of edits) {
		const r = applyEdit(dir, e);
		assert.equal(!r.ok && r.code, 'malformed', e.op);
	}
	assert.equal(read(dir), broken);
});

test('a day over MAX_DAY_BYTES is too-big and not read, and no write makes one', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	const big = `${dateHeading(DATE)}\n\n## 09:00\n\n${'x'.repeat(MAX_DAY_BYTES)}\n`;
	writeFileSync(dayFile(dir, DATE), big);
	assert.deepEqual(readDayFile(dir, DATE), { state: 'too-big' });
	const r = applyEdit(dir, { op: 'entry', date: DATE, time: '23:00', title: null, text: 'x' });
	assert.equal(!r.ok && r.code, 'too-big');
	const grow = applyEdit(dir, { op: 'entry', date: '2026-10-03', time: '09:00', title: null, text: 'y'.repeat(MAX_DAY_BYTES) });
	assert.equal(!grow.ok && grow.code, 'too-big');
	assert.equal(readDayFile(dir, '2026-10-03').state, 'none');
});

test('a day over MAX_DAY_BLOCKS blocks, or whose text as JSON is over MAX_DAY_JSON_BYTES, is too-big, and no write makes one', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	const head = `${dateHeading(DATE)}\n\n## 09:00\n\n`;
	const many = `${head}${Array.from({ length: MAX_DAY_BLOCKS - 1 }, (_, i) => `p${i}`).join('\n\n')}\n`;
	const escaped = `${head}${'\u0001'.repeat(Math.ceil(MAX_DAY_JSON_BYTES / 6))}\n`;
	for (const text of [many, escaped]) {
		assert.ok(Buffer.byteLength(text) <= MAX_DAY_BYTES, 'legal by size');
		writeFileSync(dayFile(dir, DATE), text);
		assert.deepEqual(readDayFile(dir, DATE), { state: 'too-big' });
		const r = applyEdit(dir, { op: 'entry', date: DATE, time: '23:00', title: null, text: 'x' });
		assert.equal(!r.ok && r.code, 'too-big');
		assert.equal(read(dir), text);
	}
	// One block short of the limit reads; a write that would add the one too many is refused.
	const full = `${head}${Array.from({ length: MAX_DAY_BLOCKS - 2 }, (_, i) => `p${i}`).join('\n\n')}\n`;
	writeFileSync(dayFile(dir, DATE), full);
	assert.equal(readDayFile(dir, DATE).state, 'text');
	const last = blocksOf(full).at(-1)!;
	const grow = applyEdit(dir, { op: 'insert', date: DATE, start: last.start, end: last.end, before: last.text, text: 'one more' });
	assert.equal(!grow.ok && grow.code, 'too-big');
	assert.equal(read(dir), full);
});

test('a write is atomic: a reader sees the old file or the new one, and no temp file is left', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	const old = read(dir);
	const next = `${old}\n## 23:30\n\nLate.\n`.replace('\n\n## 23:30', '## 23:30');
	writeDay(dir, DATE, next);
	assert.equal(read(dir), next);
	assert.deepEqual(readdirSync(join(dir, '2026', '10')).filter((f) => f.endsWith('.tmp')), []);
	// The write is a rename: a reader holding the old file keeps reading the old bytes.
	const fd = openSync(dayFile(dir, DATE), 'r');
	writeDay(dir, DATE, old);
	const held = readFileSync(fd, 'utf8');
	closeSync(fd);
	assert.equal(held, next);
	assert.equal(read(dir), old);
});

test('an edit writes only under the data folder: a bad date, a link, or a folder leading out is refused', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	const outside = scratch(true);
	t.after(outside.done);
	assert.throws(() => dayFile(dir, '../2026-10-01'));
	writeFileSync(join(outside.dir, 'secret.md'), `${dateHeading('2026-10-05')}\n`);
	symlinkSync(join(outside.dir, 'secret.md'), join(dir, dayPath('2026-10-03')));
	assert.deepEqual(readDayFile(dir, '2026-10-03'), { state: 'odd' });
	const r = applyEdit(dir, { op: 'entry', date: '2026-10-03', time: '09:00', title: null, text: 'x' });
	assert.equal(!r.ok && r.code, 'malformed');
	mkdirSync(join(dir, '2026'), { recursive: true });
	symlinkSync(outside.dir, join(dir, '2026', '11'));
	assert.deepEqual(readDayFile(dir, '2026-11-05'), { state: 'none' });
	assert.throws(() => applyEdit(dir, { op: 'entry', date: '2026-11-05', time: '09:00', title: null, text: 'x' }));
	assert.deepEqual(readdirSync(outside.dir), ['secret.md']);
});

test('a heading given a new time moves its entry, writing and all, into time order (GM, 2026-11-19)', () => {
	const date = '2026-11-07';
	const text = `${dateHeading(date)}\n\n## 08:15 · Book\n\nRead.\n\nMore.\n\n## 09:00\n\nNine.\n\n## 21:00\n\nBed.\n`;
	const head = (t: string) => blocksOf(text).find((b) => b.text === t)!;
	const retime = (from: string, to: string) => {
		const b = head(from);
		return wordsOf(plan(date, text, { op: 'replace', date, start: b.start, end: b.end, before: b.text, after: to }));
	};
	// Later than the last: to the end.
	assert.equal(retime('## 08:15 · Book', '## 22:00 · Book'), `${dateHeading(date)}\n\n## 09:00\n\nNine.\n\n## 21:00\n\nBed.\n\n## 22:00 · Book\n\nRead.\n\nMore.\n`);
	// Between two others: there.
	assert.equal(retime('## 21:00', '## 08:30'), `${dateHeading(date)}\n\n## 08:15 · Book\n\nRead.\n\nMore.\n\n## 08:30\n\nBed.\n\n## 09:00\n\nNine.\n`);
	// Still in order: where it was.
	assert.equal(retime('## 09:00', '## 10:01'), text.replace('## 09:00', '## 10:01'));
	// Taken off its time: where it was.
	assert.equal(retime('## 09:00', '## Nine'), text.replace('## 09:00', '## Nine'));
});

test('move, remove and clear name an entry or a day, and the engine does the bytes (GM, 2026-11-19)', () => {
	const date = '2026-11-08';
	const day = (...parts: string[]) => `${dateHeading(date)}\n\n${parts.join('\n\n')}\n`;
	const text = day('## Weekend', 'Leaving early.', '## 16:40', 'Tea.', '- one\n- two', '## Notes', 'A note.', '## 17:09', 'oh toodles');
	const [weekend, tea, notes, late] = headKeys(text) as [string, string, string, string];
	const move = (t: string, entry: string, before: string | null) => plan(date, t, { op: 'move', date, entry, blocks: seenKeys(t, entry), before });
	const remove = (t: string, entry: string) => plan(date, t, { op: 'remove', date, entry, blocks: seenKeys(t, entry) });

	// Moved to the end, writing and all; an untimed entry between timed ones.
	assert.equal(wordsOf(move(text, weekend, null)), day('## 16:40', 'Tea.', '- one\n- two', '## Notes', 'A note.', '## 17:09', 'oh toodles', '## Weekend', 'Leaving early.'));
	assert.equal(wordsOf(move(text, notes, weekend)), day('## Notes', 'A note.', '## Weekend', 'Leaving early.', '## 16:40', 'Tea.', '- one\n- two', '## 17:09', 'oh toodles'));
	// To where it already is: the writing as it was, to the byte.
	assert.equal(wordsOf(move(text, tea, tea)), text);
	assert.equal(wordsOf(move(text, tea, notes)), text);
	assert.equal(wordsOf(move(text, late, null)), text);
	// A timed entry keeps its place in time order.
	for (const [entry, before] of [[tea, null], [late, weekend], [late, tea]] as const) {
		const r = move(text, entry, before);
		assert.deepEqual([status(r), code(r)], [422, 'order']);
		assert.ok(!r.ok && r.say === 'journal.problem.entry-order');
	}
	// An entry that is not there, or a place that is not there, is refused changed.
	for (const r of [move(text, 'nope-0', null), move(text, tea, 'nope-0'), remove(text, 'nope-0')]) assert.deepEqual([status(r), code(r)], [409, 'changed']);

	assert.equal(wordsOf(remove(text, tea)), day('## Weekend', 'Leaving early.', '## Notes', 'A note.', '## 17:09', 'oh toodles'));
	assert.equal(textOf(remove(day('## Only', 'Writing.'), headKeys(day('## Only', 'Writing.'))[0]!)), `${dateHeading(date)}\n`);

	// Clear: the day as it was read, its date line left.
	assert.equal(textOf(plan(date, text, { op: 'clear', date, version: version(text) })), `${dateHeading(date)}\n`);
	assert.deepEqual([status(plan(date, text, { op: 'clear', date, version: version(`${text}x`) })), code(plan(date, text, { op: 'clear', date, version: 'x' }))], [409, 'changed']);
	// No page to move in, or remove from, or clear.
	for (const e of [{ op: 'move', date, entry: tea, blocks: [tea], before: null }, { op: 'remove', date, entry: tea, blocks: [tea] }, { op: 'clear', date, version: 'x' }] as Edit[]) {
		assert.deepEqual([status(plan(date, null, e)), code(plan(date, null, e))], [409, 'changed']);
	}
});

test('a hand-spaced file is moved and removed all the same, and each edit undoes by a range', () => {
	const date = '2026-11-08';
	const text = `${dateHeading(date)}\n\n\n## Weekend\n\n\nLeaving early.\n\n\n\n## Notes\n\nA note.\n\n\n## 16:40\n\nTea.\n`;
	assert.equal(blocksOf(text).length, 7);
	const [weekend, notes, tea] = headKeys(text) as [string, string, string];
	const edits: Edit[] = [
		{ op: 'move', date, entry: weekend, blocks: seenKeys(text, weekend), before: null },
		{ op: 'move', date, entry: tea, blocks: seenKeys(text, tea), before: weekend },
		{ op: 'remove', date, entry: notes, blocks: seenKeys(text, notes) },
		{ op: 'clear', date, version: version(text) },
	];
	for (const e of edits) {
		const after = textOf(plan(date, text, e));
		assert.ok(after.endsWith('\n') && !after.endsWith('\n\n'), e.op);
		assert.ok(!after.includes('\n\n\n\n'), `${e.op}: the gap between entries is one blank line`);
		// Undo: a range planned on the new text puts the old bytes back, and each entry has the id it had.
		assert.equal(textOf(plan(date, after, undoOf(date, text, after))), withIds(text), e.op);
	}
	assert.equal(wordsOf(plan(date, text, edits[0]!)), `${dateHeading(date)}\n\n## Notes\n\nA note.\n\n## 16:40\n\nTea.\n\n## Weekend\n\n\nLeaving early.\n`);
});

test('move, remove and clear are applied through the store with an undo that restores the file', (t) => {
	const { dir, done } = scratch();
	t.after(done);
	// A day whose entries have no time, so any may move.
	const before = withIds(`${dateHeading(DATE)}\n\n## One\n\nFirst.\n\n## Two\n\nSecond.\n\n## Three\n\nThird.\n`);
	writeDay(dir, DATE, before);
	const ids = headKeys(before);
	for (const e of [
		{ op: 'move', date: DATE, entry: ids[0]!, blocks: seenKeys(before, ids[0]!), before: null },
		{ op: 'remove', date: DATE, entry: ids[1]!, blocks: seenKeys(before, ids[1]!) },
		{ op: 'clear', date: DATE, version: version(before) },
	] as Edit[]) {
		const done = applyEdit(dir, e);
		assert.ok(done.ok, e.op);
		assert.notEqual(read(dir), before);
		assert.ok(applyEdit(dir, done.undo).ok);
		assert.equal(read(dir), before, e.op);
	}
});

test('join: two paragraphs side by side, named by key, become the one given, however they were spaced (GM, 2026-11-19)', () => {
	const date = '2026-11-08';
	const keyOf = (t: string, words: string) => keyedBlocksOf(t).find((b) => b.text === words)!.key;
	const join = (t: string, first: string, second: string, text: string) => plan(date, t, { op: 'join', date, first, second, text });
	const text = `${dateHeading(date)}\n\n## Notes\n\nOne.\n\nTwo.\n\n- a list\n`;
	const one = keyOf(text, 'One.');
	const two = keyOf(text, 'Two.');
	assert.equal(wordsOf(join(text, one, two, 'One.Two, changed.')), `${dateHeading(date)}\n\n## Notes\n\nOne.Two, changed.\n\n- a list\n`);
	// A pair spaced by hand joins all the same: the engine finds the bytes.
	const spaced = text.replace('One.\n\nTwo.', 'One.\n\n\n\nTwo.');
	assert.equal(wordsOf(join(spaced, one, two, 'One.Two.')), `${dateHeading(date)}\n\n## Notes\n\nOne.Two.\n\n- a list\n`);
	// Refused: a key gone, a pair not side by side, a block not a paragraph, writing that is not one paragraph.
	assert.equal(status(join(text, 'deadbeef-0', two, 'x')), 409);
	assert.equal(status(join(text, two, one, 'x')), 409);
	assert.deepEqual([status(join(text, two, keyOf(text, '- a list'), 'Two. a list')), code(join(text, two, keyOf(text, '- a list'), 'Two. a list'))], [422, 'join']);
	assert.deepEqual([status(join(text, one, two, 'One.\n\nTwo.')), code(join(text, one, two, 'One.\n\nTwo.'))], [422, 'join']);
	// Undone by the range it answers with.
	const after = textOf(join(spaced, one, two, 'One.Two.'));
	const undo = undoOf(date, spaced, after);
	assert.equal(textOf(plan(date, after, undo)), withIds(spaced));
});

test('remove and move name the entry as it was seen: one the file has added to since, or another under the same heading, is refused (Fable review, 2026-11-19)', () => {
	const date = '2026-11-08';
	const day = (...parts: string[]) => `${dateHeading(date)}\n\n${parts.join('\n\n')}\n`;
	const seenOf = (t: string, i: number) => {
		const e = entrySpansOf(t)[i]!;
		return { entry: e.blocks[0]!.key, blocks: e.blocks.map((b) => b.key) };
	};
	// The person saw "Gym / Leg day." Then the bot added a line to it.
	const seen = day('## 09:00 · Gym', 'Leg day.', '## Notes', 'Other.');
	const now = day('## 09:00 · Gym', 'Leg day.', 'Remember to book the physio.', '## Notes', 'Other.');
	const gym = seenOf(seen, 0);
	assert.equal(code(plan(date, now, { op: 'remove', date, ...gym })), 'changed', 'the added line is never removed unseen');
	assert.equal(code(plan(date, now, { op: 'move', date, ...gym, before: null })), 'changed');
	// As seen, it goes.
	assert.equal(wordsOf(plan(date, seen, { op: 'remove', date, ...gym })), day('## Notes', 'Other.'));
	// Three entries under one heading: B is seen, then A is removed elsewhere, and B's key now names C.
	const three = day('## Note', 'A.', '## Note', 'B.', '## Note', 'C.');
	const b = seenOf(three, 1);
	const afterA = day('## Note', 'B.', '## Note', 'C.');
	assert.equal(code(plan(date, afterA, { op: 'remove', date, ...b })), 'changed', 'C is not taken for B');
});

// STORED ENTRY IDS (GM, 2026-12-15): an entry's id is kept in its day file, and stays until the entry is removed.

/** A day written by hand, or before ids were stored: no entry has a marker. */
const BY_HAND = `${dateHeading(DATE)}\n\n## Weekend\n\nLeaving early.\n\n## 16:40 · Tea\n\nTea.\n\n## Notes\n\nA note.\n`;
/** Each entry's id, by the words that follow its heading: what does not change when its heading does. */
const idsByWriting = (text: string): Record<string, string> =>
	Object.fromEntries(entrySpansOf(text).map((e) => [e.blocks[1]?.text ?? '', e.id]));
/** The edit that replaces the block of `text` whose words are `words`, as the page sends it: the block as it is shown. */
const replaceIn = (text: string, words: string, after: string): Edit => {
	const b = blocksOf(text).find((x) => x.text === words)!;
	return { op: 'replace', date: DATE, start: b.start, end: b.end, before: b.text, after };
};

test('reading a day never writes it; the first save of any kind stores every entry’s id, the one a reader was told', (t) => {
	const { dir, done } = scratch(true);
	t.after(done);
	writeDay(dir, DATE, BY_HAND);
	assert.deepEqual(readDayFile(dir, DATE), { state: 'text', text: BY_HAND });
	const told = entriesOf(BY_HAND).map((e) => e.id);
	assert.equal(read(dir), BY_HAND, 'read, and not a byte written');
	assert.ok(applyEdit(dir, replaceIn(BY_HAND, 'Tea.', 'Tea, and cake.')).ok);
	const saved = read(dir);
	assert.equal(saved, withIds(BY_HAND).replace('Tea.', 'Tea, and cake.'));
	assert.deepEqual(entriesOf(saved).map((e) => e.id), told);
	assert.deepEqual(blocksOf(saved).filter((b) => b.kind === 'heading').slice(1).map((b) => saved.slice(b.start, b.end)), [
		`## Weekend <!-- id:${told[0]} -->`, `## 16:40 · Tea <!-- id:${told[1]} -->`, `## Notes <!-- id:${told[2]} -->`,
	]);
});

test('an id survives a body edit, a retime, a retitle and a move: one marker to an entry, unchanged', () => {
	const told = idsByWriting(BY_HAND);
	const keys = (text: string, words: string) => {
		const e = entrySpansOf(text).find((s) => s.blocks[1]?.text === words)!;
		return { entry: e.blocks[0]!.key, blocks: e.blocks.map((b) => b.key) };
	};
	let text = BY_HAND;
	const steps: [string, (now: string) => Edit][] = [
		['a body edit', (now) => replaceIn(now, 'A note.', 'A note, longer.')],
		['a retime, which moves the entry to its time’s place', (now) => replaceIn(now, '## 16:40 · Tea', '## 07:10 · Tea')],
		['a retitle', (now) => replaceIn(now, '## Weekend', '## Saturday')],
		['a time taken off', (now) => replaceIn(now, '## 07:10 · Tea', '## Tea')],
		['a move', (now) => ({ op: 'move', date: DATE, ...keys(now, 'A note, longer.'), before: keys(now, 'Tea.').entry })],
		['writing added', (now) => { const b = blocksOf(now).find((x) => x.text === 'Tea.')!; return { op: 'insert', date: DATE, start: b.start, end: b.end, before: b.text, text: 'More tea.' }; }],
	];
	told['A note, longer.'] = told['A note.']!;
	for (const [name, edit] of steps) {
		text = textOf(plan(DATE, text, edit(text)));
		const now = idsByWriting(text);
		for (const words of Object.keys(now)) assert.equal(now[words], told[words], `${name}: ${words}`);
		assert.equal(text, withIds(text), `${name}: every entry stores its id`);
		assert.equal(text.match(/<!--/g)!.length, 3, `${name}: one marker to an entry`);
	}
	assert.deepEqual(entriesOf(text).map((e) => [e.time, e.title]), [[null, 'Saturday'], [null, 'Notes'], [null, 'Tea']]);
});

test('an entry written straight into the file gets its id on the next save, and keeps the id a reader saw', () => {
	const saved = withIds(BY_HAND);
	// An agent adds an entry to the Markdown itself: no marker (D16).
	const added = `${saved}\n## By hand\n\nWritten straight into the file.\n`;
	const seen = entriesOf(added).at(-1)!;
	assert.equal(seen.title, 'By hand');
	const after = textOf(plan(DATE, added, replaceIn(added, 'Tea.', 'Tea!')));
	assert.ok(after.includes(`## By hand <!-- id:${seen.id} -->\n`));
	// And it keeps it: retitled, it is the same entry.
	const retitled = textOf(plan(DATE, after, replaceIn(after, '## By hand', '## 23:10 · By an agent')));
	assert.ok(retitled.includes(`## 23:10 · By an agent <!-- id:${seen.id} -->\n`));
});

test('entries under one heading keep the ids they were read with when one of them goes, moves or loses its heading', () => {
	const three = `${dateHeading(DATE)}\n\n## Note\n\nA.\n\n## Note\n\nB.\n\n## Note\n\nC.\n`;
	const told = idsByWriting(three);
	assert.equal(new Set(Object.values(told)).size, 3);
	const seen = (words: string) => {
		const e = entrySpansOf(three).find((s) => s.blocks[1]!.text === words)!;
		return { entry: e.blocks[0]!.key, blocks: e.blocks.map((b) => b.key) };
	};
	const head = blocksOf(three)[3]!;
	const edits: [string, Edit, string[]][] = [
		['removed', { op: 'remove', date: DATE, ...seen('A.') }, ['B.', 'C.']],
		['moved', { op: 'move', date: DATE, ...seen('C.'), before: seen('A.').entry }, ['C.', 'A.', 'B.']],
		['a heading deleted', { op: 'replace', date: DATE, start: head.start, end: head.end, before: head.text, after: '' }, ['A.', 'C.']],
		// The page's entry between two others, under the very heading the others have: a range, which names bytes.
		['one written between', { op: 'range', date: DATE, start: head.start, end: head.end, before: head.text, after: `## Note\n\nNew.\n\n${head.text}` }, ['A.', 'New.', 'B.', 'C.']],
		// A range that changes words inside a heading's line, as an undo of a retitle does.
		['a title’s last word changed', { op: 'range', date: DATE, start: head.end - 4, end: head.end, before: 'Note', after: 'Memo' }, ['A.', 'B.', 'C.']],
	];
	for (const [name, edit, left] of edits) {
		const after = textOf(plan(DATE, three, edit));
		const ids = entrySpansOf(after).map((e) => [e.blocks[1]!.text, e.id]);
		assert.deepEqual(ids.filter(([words]) => words !== 'New.'), left.filter((words) => words !== 'New.').map((words) => [words, told[words]]), name);
		assert.deepEqual(ids.map(([words]) => words), left, name);
		assert.equal(new Set(ids.map(([, id]) => id)).size, left.length, `${name}: no id twice`);
		assert.equal(after, withIds(after), name);
	}
});

test('a heading is saved with the id its line had, whatever marker is sent with it; a new entry’s title carries none', () => {
	const saved = withIds(BY_HAND);
	const tea = entriesOf(saved)[1]!.id;
	const forged = textOf(plan(DATE, saved, replaceIn(saved, '## 16:40 · Tea', '## 16:45 · Tea <!-- id:ffffffff-0 -->')));
	assert.ok(forged.includes(`## 16:45 · Tea <!-- id:${tea} -->\n`) && !forged.includes('ffffffff-0'));
	const entry = textOf(plan(DATE, saved, { op: 'entry', date: DATE, time: null, title: 'Late <!-- id:ffffffff-0 -->', text: 'x' }));
	const late = entriesOf(entry).at(-1)!;
	assert.deepEqual([late.title, late.id === 'ffffffff-0', entry.includes('ffffffff-0')], ['Late', false, false]);
	assert.ok(entry.endsWith(`## Late <!-- id:${late.id} -->\n\nx\n`));
});

test('a range that names a heading as the page shows it leaves its marker; the entry the range writes is given its id', () => {
	const saved = withIds(BY_HAND);
	const notes = blocksOf(saved).find((b) => b.text === '## Notes')!;
	const ids = entriesOf(saved).map((e) => e.id);
	// The page's entry between two others (drafts.ts): exact bytes in front of the next entry's heading, which it holds unmarked.
	const between: Edit = { op: 'range', date: DATE, start: notes.start, end: notes.end, before: notes.text, after: `## Between\n\nWords.\n\n${notes.text}` };
	const after = textOf(plan(DATE, saved, between));
	const added = entriesOf(after).find((e) => e.title === 'Between')!;
	assert.equal(after, saved.replace(`## Notes <!-- id:${ids[2]} -->`, `## Between <!-- id:${added.id} -->\n\nWords.\n\n## Notes <!-- id:${ids[2]} -->`));
	assert.deepEqual(entriesOf(after).map((e) => e.id), [ids[0], ids[1], added.id, ids[2]]);
	// Its undo is a range of exact bytes: the day is back to the byte.
	assert.equal(textOf(plan(DATE, after, undoOf(DATE, saved, after))), saved);
	// A range over bytes that are neither is refused, as it was.
	assert.equal(code(plan(DATE, saved, { ...between, before: '## Note' })), 'changed');
});

test('an undo puts a day that held no ids back with the ids its entries were read with', (t) => {
	const { dir, done } = scratch(true);
	t.after(done);
	writeDay(dir, DATE, BY_HAND);
	const told = entriesOf(BY_HAND).map((e) => e.id);
	const key = entrySpansOf(BY_HAND)[0]!;
	const removed = applyEdit(dir, { op: 'remove', date: DATE, entry: key.blocks[0]!.key, blocks: key.blocks.map((b) => b.key) });
	assert.ok(removed.ok);
	assert.deepEqual(entriesOf(read(dir)).map((e) => e.id), told.slice(1));
	assert.ok(applyEdit(dir, removed.undo).ok);
	assert.equal(read(dir), withIds(BY_HAND));
	assert.deepEqual(entriesOf(read(dir)).map((e) => e.id), told);
});

test('a marker is counted as any byte is: a day that fits only without its ids takes no save until there is room', () => {
	const head = `${dateHeading(DATE)}\n\n## 09:00\n\n`;
	const full = `${head}${'w'.repeat(MAX_DAY_BYTES - head.length - 1)}\n`;
	assert.equal(Buffer.byteLength(full), MAX_DAY_BYTES);
	const body = blocksOf(full)[2]!;
	const replace = (after: string): Edit => ({ op: 'replace', date: DATE, start: body.start, end: body.end, before: body.text, after });
	const same = plan(DATE, full, replace('x'.repeat(body.text.length)));
	assert.deepEqual([status(same), code(same), !same.ok && same.say], [422, 'too-big', 'journal.problem.would-be-too-big']);
	const shorter = textOf(plan(DATE, full, replace('x'.repeat(body.text.length - 100))));
	assert.ok(Buffer.byteLength(shorter) <= MAX_DAY_BYTES && shorter.startsWith(`${dateHeading(DATE)}\n\n## 09:00 <!-- id:`));
});
