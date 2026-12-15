import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	ID_RE, KEY_RE, blocksOf, checkDay, dateHeading, dateOfPath, dateTitle, datesBetween, dayPath, entriesOf, entryHeading, entryOf, entrySpans, entrySpansOf,
	hasWriting, hash, isDate, keyedBlocks, placesFor, rangeParts, readId, withIds, withoutIds, writeId,
} from '../src/format/index.ts';
import { parseMarkdown } from '../src/vendor/markdown/index.ts';
import { sampleDays } from './fixtures/days.ts';

describe('dates', () => {
	it('a date is a real calendar day in YYYY-MM-DD form', () => {
		for (const d of ['2026-11-07', '2024-02-29', '2026-01-01']) assert.ok(isDate(d), d);
		for (const d of ['2026-02-29', '2026-13-01', '2026-1-1', '../2026-10-01', '', 20261107, null]) assert.ok(!isDate(d), String(d));
	});

	it('a day file lives at YYYY/MM/YYYY-MM-DD.md, and only there', () => {
		assert.equal(dayPath('2026-11-07'), '2026/11/2026-11-07.md');
		assert.equal(dateOfPath('2026/11/2026-11-07.md'), '2026-11-07');
		assert.equal(dateOfPath('2026/10/2026-11-07.md'), null);
		assert.equal(dateOfPath('2026/02/2026-02-30.md'), null);
		assert.equal(dateOfPath('2026/11/notes.md'), null);
	});

	it('titles and ranges are said in words, worked out in UTC', () => {
		assert.equal(dateTitle('2026-11-07'), 'Saturday 7 November 2026');
		assert.deepEqual(rangeParts('2026-11-02', '2026-11-08'), { from: '2', to: '8 November 2026' });
		assert.deepEqual(rangeParts('2026-09-28', '2026-10-04'), { from: '28 September', to: '4 October 2026' });
		assert.deepEqual(rangeParts('2026-12-28', '2027-01-03'), { from: '28 December 2026', to: '3 January 2027' });
		assert.equal(datesBetween('2026-10-30', '2026-11-02').length, 4);
	});
});

describe('the day file', () => {
	it('every sample day keeps the rules', () => {
		const days = sampleDays();
		assert.ok(days.length >= 10);
		for (const [date, text] of days) assert.deepEqual(checkDay(date, text), [], date);
	});

	it('a day that breaks the rules says each problem once', () => {
		const date = '2026-10-01';
		const codes = (text: string) => checkDay(date, text).map((p) => p.code);
		assert.deepEqual(codes('# Friday 2 October 2026\n'), ['date-line']);
		assert.deepEqual(codes(`${dateHeading(date)}\n\nLoose words.\n\nMore loose words.\n`), ['outside-entry']);
		assert.deepEqual(codes(`${dateHeading(date)}\n\n## 25:00\n\nx\n`), ['entry-heading']);
		assert.deepEqual(codes(`${dateHeading(date)}\n\n## 09:00\n\n\`\`\`\ncode\n\`\`\`\n`), ['body-kind']);
		assert.deepEqual(codes(`${dateHeading(date)}\r\n\r\n## 09:00\r\n`), ['line-ends']);
		assert.deepEqual(codes(`${dateHeading(date)}\n\n## 09:00\n\n<b>bold</b>\n`), ['html']);
		assert.deepEqual(codes(''), ['date-line']);
	});

	it('an entry heading is a time from 00:00 to 23:59, then an optional title', () => {
		assert.deepEqual(entryOf('## 21:30 · Walk'), { time: '21:30', title: 'Walk', id: null });
		assert.deepEqual(entryOf('## 00:00'), { time: '00:00', title: null, id: null });
		for (const t of ['## 24:00', '## 9:00', '## 09:60', '# 09:00', '## 09:00 Walk']) assert.equal(entryOf(t), null, t);
	});

	it('an entry may have no time: a title alone, one that does not start like a time (GM, 2026-11-09)', () => {
		assert.deepEqual(entryOf('## Morning walk'), { time: null, title: 'Morning walk', id: null });
		assert.deepEqual(entryOf('## 21 sheep on the road'), { time: null, title: '21 sheep on the road', id: null });
		for (const t of ['## 9:30 tea', '## 09:30tea'.replace('tea', ' tea'), '##', '## ']) assert.equal(entryOf(t), null, t);
		for (const [time, title] of [['21:30', 'Walk'], ['21:30', null], [null, 'Walk']] as const) {
			assert.deepEqual(entryOf(entryHeading(time, title)), { time, title, id: null }, 'a heading reads back as itself');
		}
		const day = `${dateHeading('2026-11-09')}\n\n## Morning walk\n\nCold.\n\n## 10:40 · Sheep\n\nMany.\n\n## Evening\n\nQuiet.\n`;
		assert.deepEqual(checkDay('2026-11-09', day), [], 'a day of entries with and without times keeps the rules');
		const entries = entriesOf(day);
		assert.deepEqual(entries.map((e) => [e.time, e.title]), [[null, 'Morning walk'], ['10:40', 'Sheep'], [null, 'Evening']]);
		assert.deepEqual(entries.map((e) => e.id), keyedBlocks(day).filter((b) => b.text.startsWith('## ')).map((b) => b.key), 'an entry’s id is its heading’s key');
	});
});

describe('blocks and keys', () => {
	it('the blocks are the parser’s, and their slices are the file', () => {
		for (const [date, text] of sampleDays()) {
			const blocks = blocksOf(text);
			assert.deepEqual(blocks.map((b) => parseMarkdown(b.text)[0]!.kind), blocks.map((b) => b.kind), date);
			for (const b of blocks) assert.equal(text.slice(b.start, b.end), b.text, date);
		}
	});

	it('a key is the text’s FNV-1a hash and its count among equal blocks', () => {
		assert.equal(hash(''), '811c9dc5');
		assert.equal(hash('a'), 'e40c292c');
		const keys = keyedBlocks('# Thursday 1 October 2026\n\n## 09:00\n\nSame.\n\nSame.\n').map((b) => b.key);
		assert.equal(keys[2], `${hash('Same.')}-0`);
		assert.equal(keys[3], `${hash('Same.')}-1`);
		for (const k of keys) assert.match(k, KEY_RE);
	});

	it('a block that did not change keeps its key when a block above it is added', () => {
		const text = sampleDays().find(([d]) => d === '2026-10-01')![1];
		const before = keyedBlocks(text);
		const after = keyedBlocks(text.replace('## 06:50\n\n', '## 06:50\n\nA new first line.\n\n'));
		const last = before.at(-1)!;
		assert.equal(after.find((b) => b.text === last.text)!.key, last.key);
	});
});

describe('the entry rules', () => {
	const DATE = '2026-11-08';
	const day = (...parts: string[]) => `${dateHeading(DATE)}\n\n${parts.join('\n\n')}\n`;
	const TEXT = day('## Weekend', 'Leaving early.', '- sleep in\n- the market', '## 16:40', 'Tea.', '## Notes', 'A note.', '## 17:09', 'oh toodles');
	const spansOf = (text: string) => entrySpans(keyedBlocks(text));

	it('entrySpans groups a day into entries, each heading with the writing under it, and leaves the date line out', () => {
		const spans = spansOf(TEXT);
		assert.deepEqual(spans.map((e) => [e.time, e.title, e.blocks.length]), [[null, 'Weekend', 3], ['16:40', null, 2], [null, 'Notes', 2], ['17:09', null, 2]]);
		assert.deepEqual(spans.map((e) => e.id), keyedBlocks(TEXT).filter((b) => entryOf(b.text) !== null).map((b) => b.key));
		assert.deepEqual(entrySpans(keyedBlocks(`${dateHeading(DATE)}\n`)), []);
	});

	it('entriesOf is the same entries, as the day reads them', () => {
		assert.deepEqual(entriesOf(TEXT).map((e) => e.id), spansOf(TEXT).map((e) => e.id));
		assert.deepEqual(entriesOf(TEXT).map((e) => e.start), spansOf(TEXT).map((e) => e.blocks[0]!.start));
	});

	it('an entry with no time may go anywhere; a timed one only between its timed neighbours', () => {
		assert.deepEqual(placesFor(spansOf(TEXT), 0), [0, 1, 2, 3, 4]);
		assert.deepEqual(placesFor(spansOf(TEXT), 1), [0, 1, 2, 3], '16:40 never after 17:09');
		assert.deepEqual(placesFor(spansOf(TEXT), 3), [2, 3, 4], '17:09 never before 16:40');
	});

	it('where it already is is always a place', () => {
		const timed = spansOf(day('## 09:00', 'a', '## 10:00', 'b', '## 11:00', 'c'));
		for (let from = 0; from < timed.length; from += 1) assert.deepEqual(placesFor(timed, from), [from, from + 1]);
	});

	it('a day has writing when it holds anything but its date line', () => {
		assert.equal(hasWriting(keyedBlocks(`${dateHeading(DATE)}\n`)), false);
		assert.equal(hasWriting(keyedBlocks('')), false);
		assert.equal(hasWriting(keyedBlocks(TEXT)), true);
		assert.equal(hasWriting(keyedBlocks('Some writing, and no date line.\n')), true);
	});
});

describe('stored entry ids (GM, 2026-12-15)', () => {
	const DATE = '2026-11-08';
	const day = (...parts: string[]) => `${dateHeading(DATE)}\n\n${parts.join('\n\n')}\n`;
	const ID = '0a1b2c3d-0';
	const idsOf = (text: string) => entriesOf(text).map((e) => e.id);

	it('the marker has one written form, a comment that ends the heading line, and reads back as the id it holds', () => {
		assert.equal(writeId('## 09:30 · Title', ID), `## 09:30 · Title <!-- id:${ID} -->`);
		assert.deepEqual(readId(`## 09:30 · Title <!-- id:${ID} -->`), { text: '## 09:30 · Title', id: ID });
		assert.equal(writeId(`## Title <!-- id:${ID} -->`, 'ffffffff-12'), '## Title <!-- id:ffffffff-12 -->', 'one marker to a line: a new one takes the old one’s place');
		assert.ok(ID_RE.test(ID) && !ID_RE.test('My-Id') && !ID_RE.test(''), 'an id is short: lowercase letters, digits and a hyphen');
	});

	it('a marker spaced by hand is still read; any other comment, or an id of another shape, is the line’s own text', () => {
		for (const line of [`## Title<!--id:${ID}-->`, `## Title \t<!--  id: ${ID}  -->  `]) assert.deepEqual(readId(line), { text: '## Title', id: ID }, line);
		for (const line of ['## Title <!-- todo -->', '## Title <!-- id:My-Id -->', `## <!-- id:${ID} --> Title`, `## Title <!-- ${ID} -->`]) {
			assert.deepEqual(readId(line), { text: line, id: null }, line);
		}
	});

	it('entryOf gives an entry’s time and title without the marker, and the id it stores', () => {
		assert.deepEqual(entryOf(`## 21:30 · Walk <!-- id:${ID} -->`), { time: '21:30', title: 'Walk', id: ID });
		assert.deepEqual(entryOf(`## 21:30 <!-- id:${ID} -->`), { time: '21:30', title: null, id: ID });
		assert.deepEqual(entryOf(`## Morning walk <!-- id:${ID} -->`), { time: null, title: 'Morning walk', id: ID });
		assert.equal(entryOf(`## <!-- id:${ID} -->`), null, 'a marker is no title');
	});

	it('a heading’s block is its words: the marker is inside its place in the file, and in neither its text nor its key', () => {
		const plain = day('## 09:30 · Title', 'Words.');
		const marked = day(`## 09:30 · Title <!-- id:${ID} -->`, 'Words.');
		const [, heading, words] = blocksOf(marked);
		assert.equal(heading!.text, '## 09:30 · Title');
		assert.equal(marked.slice(heading!.start, heading!.end), `## 09:30 · Title <!-- id:${ID} -->`);
		assert.equal(marked.slice(words!.start, words!.end), 'Words.');
		assert.deepEqual(keyedBlocks(marked).map((b) => [b.key, b.text]), keyedBlocks(plain).map((b) => [b.key, b.text]));
	});

	it('a comment anywhere but the end of an entry’s heading is treated as it was: the line’s text, and a problem where it was one', () => {
		const marker = `<!-- id:${ID} -->`;
		assert.equal(blocksOf(day('## 09:00', `Words. ${marker}`))[2]!.text, `Words. ${marker}`);
		assert.equal(blocksOf(day(`### Deeper ${marker}`))[1]!.text, `### Deeper ${marker}`);
		assert.deepEqual(checkDay(DATE, `${dateHeading(DATE)} ${marker}\n\n## 09:00\n\nWords.\n`).map((p) => p.code), ['date-line']);
		assert.deepEqual(checkDay(DATE, day(`### Deeper ${marker}`)).map((p) => p.code), ['entry-heading']);
		assert.deepEqual(checkDay(DATE, day('## 09:00', 'Words. <b>bold</b>')).map((p) => p.code), ['html'], 'HTML is still refused');
	});

	it('a day with markers and the same day without both keep the rules, and read as the same entries', () => {
		for (const [date, text] of sampleDays()) {
			const marked = withIds(text);
			assert.equal(marked === text, entriesOf(text).length === 0, date);
			assert.deepEqual([checkDay(date, text), checkDay(date, marked)], [[], []], date);
			assert.deepEqual(entriesOf(marked).map(({ id, time, title }) => [id, time, title]), entriesOf(text).map(({ id, time, title }) => [id, time, title]), date);
			assert.deepEqual(keyedBlocks(marked).map((b) => [b.key, b.text]), keyedBlocks(text).map((b) => [b.key, b.text]), date);
			assert.equal(withoutIds(marked), text, `${date}: nothing but the markers differs`);
		}
	});

	it('an entry with no marker answers to its heading’s key, and withIds stores that same id: what a reader was told stays true', () => {
		const text = day('## Weekend', 'Leaving early.', '## 16:40 · Tea', 'Tea.', '## Weekend', 'Again.');
		const heads = keyedBlocks(text).filter((b) => entryOf(b.text) !== null);
		assert.deepEqual(idsOf(text), heads.map((b) => b.key));
		assert.equal(withIds(text), day(`## Weekend <!-- id:${heads[0]!.key} -->`, 'Leaving early.', `## 16:40 · Tea <!-- id:${heads[1]!.key} -->`, 'Tea.', `## Weekend <!-- id:${heads[2]!.key} -->`, 'Again.'));
		assert.deepEqual(idsOf(withIds(text)), idsOf(text));
		assert.equal(withIds(withIds(text)), withIds(text), 'a day whose entries all store their id comes back as it is');
	});

	it('a stored id is the entry’s whatever its heading then says, and wherever it then stands', () => {
		const text = day(`## 09:30 · Was another title <!-- id:${ID} -->`, 'Words.', '## Notes', 'More.');
		const [first, notes] = entriesOf(text);
		assert.deepEqual([first!.id, first!.time, first!.title], [ID, '09:30', 'Was another title']);
		assert.notEqual(first!.id, keyedBlocks(text)[1]!.key, 'not its heading’s key any more');
		const moved = day('## Notes', 'More.', `## 09:30 · Was another title <!-- id:${ID} -->`, 'Words.');
		assert.deepEqual(idsOf(moved), [notes!.id, ID]);
		assert.deepEqual(entrySpansOf(text).map((e) => e.id), idsOf(text), 'the engine’s entries carry the same ids');
	});

	it('a copied marker is not trusted twice: the first entry keeps the id, the copy is read as storing none, and a save gives it its own', () => {
		const text = day(`## Notes <!-- id:${ID} -->`, 'One.', `## Notes <!-- id:${ID} -->`, 'A copy, pasted by hand.');
		const [first, copy] = idsOf(text);
		assert.equal(first, ID);
		assert.equal(copy, keyedBlocks(text).filter((b) => b.text === '## Notes')[1]!.key);
		assert.equal(withIds(text), day(`## Notes <!-- id:${ID} -->`, 'One.', `## Notes <!-- id:${copy} -->`, 'A copy, pasted by hand.'));
	});

	it('an id worked out for an entry never equals one another entry stores', () => {
		// The first entry was "## Notes" when it was given its id, and has been retitled since; a new "## Notes" has the key it had.
		const key = keyedBlocks(day('## Notes'))[1]!.key;
		const text = day(`## Retitled <!-- id:${key} -->`, 'One.', '## Notes', 'Two.', '## Notes', 'Three.');
		const ids = idsOf(text);
		assert.equal(keyedBlocks(text).find((b) => b.text === '## Notes')!.key, key, 'the new entry’s heading has that very key');
		assert.equal(new Set(ids).size, 3);
		assert.equal(ids[0], key);
		assert.ok(ids.every((id) => ID_RE.test(id)));
		assert.deepEqual(idsOf(withIds(text)), ids);
	});

	it('read from blocks alone, as the page reads a day, an entry is named by its heading’s key', () => {
		const text = day(`## Retitled <!-- id:${ID} -->`, 'One.', '## Notes', 'Two.');
		assert.deepEqual(entrySpans(keyedBlocks(text)).map((e) => e.id), keyedBlocks(text).filter((b) => entryOf(b.text) !== null).map((b) => b.key));
	});

	it('a marker deleted by hand leaves a valid day, whose entry answers to its heading’s key again', () => {
		const text = day(`## 09:30 · Retitled since <!-- id:${ID} -->`, 'Words.');
		const bare = text.replace(` <!-- id:${ID} -->`, '');
		assert.deepEqual(checkDay(DATE, bare), []);
		assert.deepEqual(idsOf(bare), [keyedBlocks(bare)[1]!.key]);
	});

	it('reading a marker stays quick on a line that is all spaces', () => {
		const started = Date.now();
		assert.equal(readId(`## ${' '.repeat(200000)}x`).id, null);
		assert.equal(readId(`## Title${' '.repeat(200000)}<!-- id:${ID} -->`).text, '## Title');
		assert.ok(Date.now() - started < 1000);
	});
});
