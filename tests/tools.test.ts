// The bot's tools (docs/specification/plugin.md § Tools), through `createEngine` as nclite calls them: `tools.call` with the
// bot as the caller. Every write works on a private copy of the sample days.
import assert from 'node:assert/strict';
import { chmodSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { createEngine } from '../src/engine/engine.ts';
import { word } from '../src/engine/words.ts';
import { READ_MAX_CHARS } from '../src/engine/tools/index.ts';
import { NEAR_CHARS } from '../src/engine/tools/write.ts';
import { MAX_DAY_BLOCKS, MAX_DAY_BYTES, blocksOf, dateHeading, entriesOf, keyedBlocks, withoutIds } from '../src/format/index.ts';
import { CHANGE_WORDS, PLUGIN_ID } from '../src/manifest.ts';
import type { ReadResult, WriteResult } from '../src/seam-types.ts';
import { dayFile, version, writeDay } from '../src/store/index.ts';
import {
	CHANGE_EXAMPLES, CHANGE_LIMITS, CHANGE_META, REF_LIMITS, REPLY_LIMITS, type Ref, type ToolResult,
} from '../src/vendor/plugin-host/plugin-host.ts';
import { scratch } from './fixtures/days.ts';

const DATE = '2026-10-01';
const BOT = { caller: { by: 'agent' as const, agent: 'bot-0123456789abcdef' }, signal: new AbortController().signal };

/** The tools' today in these tests: after every day they write, before the future days the `future` tests use. */
const TODAY = '2026-11-30';

function toolsOn(t: { after: (fn: () => void) => void }, empty = false, today = TODAY) {
	const { dir, done } = scratch(empty);
	t.after(done);
	const warned: string[] = [];
	const engine = createEngine({ dir, name: () => 'A bot', warn: (m) => warned.push(m), flags: {} }, { today: () => today });
	const heard: Ref[] = [];
	t.after(engine.watch((ref) => heard.push(ref)));
	const call = (name: string, input: Record<string, unknown>) => engine.tools.call(name, input, BOT);
	const read = (date = DATE) => readFileSync(dayFile(dir, date), 'utf8');
	/** A day's writing, the ids a save stores set aside: what a write did to it (the ids themselves: tests/store.test.ts). */
	const words = (date = DATE) => withoutIds(read(date));
	/** Every file under the folder with its bytes, to prove a refusal wrote nothing. */
	const snapshot = () => (readdirSync(dir, { recursive: true }) as string[]).sort()
		.filter((f) => statSync(join(dir, f)).isFile()).map((f) => [f, readFileSync(join(dir, f), 'utf8')]);
	return { dir, call, read, words, snapshot, heard, warned };
}

const text = (r: ToolResult) => r.content.map((c) => c.text).join('\n');
const refusal = (r: ToolResult) => (r.isError ? (r.structuredContent as { refused: string }).refused : null);
const wrote = (r: ToolResult) => {
	assert.equal(r.isError, false, text(r));
	return r.structuredContent as WriteResult;
};

/** The id of `body`'s entry at `time`: what a change names it by. */
const idAt = (body: string, time: string) => entriesOf(body).find((e) => e.time === time)!.id;

/** The block of `date`'s text at `index`. */
const blockAt = (body: string, index: number) => blocksOf(body)[index]!;

/** Whether `meta` is a change line nclite records for `plugin`, whose manifest lists `words` (the contract's bounds). */
function recordable(meta: unknown, plugin: string, words: readonly string[]): boolean {
	if (typeof meta !== 'object' || meta === null) return false;
	const c = (meta as Record<string, unknown>)[CHANGE_META] as Record<string, unknown> | undefined;
	if (typeof c !== 'object' || c === null) return false;
	const { words: w, count, subject, reveal } = c;
	if (typeof w !== 'string' || !w.startsWith(`${plugin}.`) || !words.includes(w)) return false;
	if (!Number.isSafeInteger(count) || (count as number) < 0 || (count as number) > CHANGE_LIMITS.maxCount) return false;
	if (typeof subject !== 'string' || subject.length > CHANGE_LIMITS.subjectChars || /[\u0000-\u001f\u007f]/.test(subject)) return false;
	if (reveal === undefined) return true;
	if (typeof reveal !== 'object' || reveal === null || JSON.stringify(reveal).length > REF_LIMITS.maxChars) return false;
	const entries = Object.entries(reveal);
	return entries.length <= REF_LIMITS.maxKeys && entries.every(([k, v]) =>
		new RegExp(REF_LIMITS.keyPattern).test(k) && (typeof v !== 'string' || v.length <= REF_LIMITS.maxString));
}

describe('read_days', () => {
	it('read_days gives each day with its version and says where to read on', async (t) => {
		const { call, read, dir } = toolsOn(t);
		const r = await call('read_days', { from: '2026-10-01', to: '2026-10-03' });
		assert.equal(r.isError, false);
		const { days, next } = r.structuredContent as ReadResult;
		assert.equal(next, undefined);
		assert.deepEqual(days.map((d) => [d.date, d.exists]), [['2026-10-01', true], ['2026-10-02', true], ['2026-10-03', false]]);
		const entries = entriesOf(read()).map(({ id, time, title }) => ({ id, time, title }));
		assert.deepEqual(days[0], { date: DATE, title: 'Thursday 1 October 2026', exists: true, version: version(read()), text: read(), problems: [], entries });
		assert.deepEqual(days[2], { date: '2026-10-03', title: 'Saturday 3 October 2026', exists: false, version: null, text: '', problems: [], entries: [] });
		assert.ok(text(r).includes(version(read())) && text(r).includes(read().trimEnd()), 'the text holds each day and its version');
		assert.ok(entries.length > 0 && entries.every((e) => text(r).includes(e.id)), 'and the id of each entry');
		// `to` left out reads one day.
		assert.deepEqual(((await call('read_days', { from: DATE })).structuredContent as ReadResult).days.map((d) => d.date), [DATE]);
		// Whole days until the next would not fit; always at least one; `next` the first left out.
		const big = (date: string) => `${dateHeading(date)}\n\n## 09:00\n\n${'w'.repeat(Math.floor(READ_MAX_CHARS * 0.6))}\n`;
		for (const date of ['2026-11-02', '2026-11-03']) writeDay(dir, date, big(date));
		const part = await call('read_days', { from: '2026-11-01', to: '2026-11-08' });
		const got = part.structuredContent as ReadResult;
		assert.deepEqual(got.days.map((d) => d.date), ['2026-11-01', '2026-11-02']);
		assert.equal(got.next, '2026-11-03');
		assert.ok(text(part).includes('2026-11-03'), 'the text says where to read on');
		assert.deepEqual(((await call('read_days', { from: '2026-11-03' })).structuredContent as ReadResult).days.length, 1);
	});

	it('a day that breaks the rules is read with its problems, and one too big is named and not read', async (t) => {
		const { call, dir } = toolsOn(t, true);
		writeDay(dir, '2026-11-05', '# Thursday 5 November 2026\n\nWriting outside an entry.\n');
		writeDay(dir, '2026-11-06', `${dateHeading('2026-11-06')}\n\n## 09:00\n\n${'w'.repeat(MAX_DAY_BYTES)}\n`);
		const r = await call('read_days', { from: '2026-11-05', to: '2026-11-06' });
		const [broken, big] = (r.structuredContent as ReadResult).days;
		assert.equal(broken!.problems.length, 1);
		assert.ok(text(r).includes(broken!.problems[0]!) && text(r).includes('Writing outside an entry.'));
		assert.deepEqual([big!.exists, big!.version, big!.text, big!.problems.length], [true, null, '', 1]);
	});
});

describe('a write to a day after today', () => {
	const TOMORROW = '2026-12-01';
	const page = (date: string) => `${dateHeading(date)}\n\n## 09:00\n\nPlanned.\n`;
	// Each write tool aimed at `date`, whose page (when it has one) holds a `## 09:00` entry with the block `Planned.`.
	const writes: [string, (date: string, v: string | null) => Record<string, unknown>][] = [
		['add_entry', (date, v) => ({ date, time: '10:00', text: 'Later.', version: v })],
		['insert_after', (date, v) => ({ date, version: v, entry: idAt(page(date), '09:00'), block: 'Planned.', text: 'More.' })],
		['replace_block', (date, v) => ({ date, version: v, entry: idAt(page(date), '09:00'), block: 'Planned.', text: 'Changed.' })],
		['delete_block', (date, v) => ({ date, version: v, entry: idAt(page(date), '09:00'), block: 'Planned.' })],
		['replace_entry', (date, v) => ({ date, version: v, entry: idAt(page(date), '09:00'), text: 'Rewritten.' })],
		['delete_entry', (date, v) => ({ date, version: v, entry: idAt(page(date), '09:00') })],
	];

	for (const [tool, input] of writes) {
		it(`${tool} is refused for tomorrow as future, with the words, and nothing is written`, async (t) => {
			const { call, dir, snapshot, heard } = toolsOn(t);
			writeDay(dir, TOMORROW, page(TOMORROW));
			const before = snapshot();
			const r = await call(tool, input(TOMORROW, version(page(TOMORROW))));
			assert.equal(refusal(r), 'future', text(r));
			assert.equal(text(r), word('journal.refusal.future', { title: 'Tuesday 1 December 2026', today: TODAY }));
			assert.deepEqual(snapshot(), before);
			assert.deepEqual(heard, []);
			// A day with no page is refused the same way, not as `no-page`.
			assert.equal(refusal(await call(tool, input('2027-01-15', null))), 'future');
		});

		it(`${tool} on today or yesterday is not affected, with or without future`, async (t) => {
			const { call, dir } = toolsOn(t);
			for (const date of [TODAY, '2026-11-29']) {
				writeDay(dir, date, page(date));
				assert.equal(refusal(await call(tool, input(date, version(page(date))))), null, date);
			}
			writeDay(dir, '2026-11-28', page('2026-11-28'));
			wrote(await call(tool, { ...input('2026-11-28', version(page('2026-11-28'))), future: true }));
		});
	}

	it('with future: true a page that exists is changed by every tool', async (t) => {
		const { call, dir, read } = toolsOn(t);
		for (const [tool, input] of writes) {
			writeDay(dir, TOMORROW, page(TOMORROW));
			wrote(await call(tool, { ...input(TOMORROW, version(page(TOMORROW))), future: true }));
			assert.notEqual(read(TOMORROW), page(TOMORROW), tool);
		}
	});

	it('future must be a boolean', async (t) => {
		const { call } = toolsOn(t);
		assert.equal(refusal(await call('add_entry', { date: TOMORROW, time: '10:00', text: 'x', future: 'yes' })), 'input');
	});
});

describe('the writes', () => {
	it('add_entry places an entry by time and makes a missing page', async (t) => {
		const { call, read, words, heard } = toolsOn(t);
		const before = read();
		const r = await call('add_entry', { date: DATE, time: '10:00', title: 'Coffee', text: 'A long one.', version: version(before) });
		const w = wrote(r);
		const at = before.indexOf('## 13:15');
		assert.equal(words(), `${before.slice(0, at)}## 10:00 · Coffee\n\nA long one.\n\n${before.slice(at)}`);
		const coffee = keyedBlocks(read()).find((b) => b.text === '## 10:00 · Coffee')!.key;
		assert.deepEqual(w, { date: DATE, version: version(read()), entry: idAt(read(), '10:00'), blocks: [coffee, keyedBlocks(read()).find((b) => b.text === 'A long one.')!.key], key: coffee });
		assert.deepEqual(heard, [{ date: DATE }], 'the write is said at once');
		// No version: placed in the day as it is now; a day with no page gets one.
		wrote(await call('add_entry', { date: DATE, time: '23:00', text: 'Late.' }));
		assert.ok(words().endsWith('## 23:00\n\nLate.\n'));
		const fresh = wrote(await call('add_entry', { date: '2026-11-07', time: '08:00', text: '- [ ] Post the letter', version: null }));
		assert.equal(words('2026-11-07'), '# Saturday 7 November 2026\n\n## 08:00\n\n- [ ] Post the letter\n');
		assert.equal(fresh.version, version(read('2026-11-07')));
	});

	it('replace, delete and insert change only the anchored block', async (t) => {
		const { call, read, words } = toolsOn(t);
		const anchor = (index: number) => ({ date: DATE, version: version(read()), entry: idAt(read(), '13:15'), block: blockAt(read(), index).text });
		const splice = (body: string, index: number, to: string) => {
			const b = blockAt(body, index);
			return body.slice(0, b.start) + to + body.slice(b.end);
		};
		// Blocks of the sample day: 4 is "## 13:15 · Work going well", 5 and 6 its paragraphs.
		let was = read();
		let w = wrote(await call('replace_block', { ...anchor(5), text: 'The meeting went fine.' }));
		assert.equal(words(), withoutIds(splice(was, 5, 'The meeting went fine.')));
		assert.equal(w.key, keyedBlocks(read())[5]!.key);
		was = read();
		w = wrote(await call('insert_after', { ...anchor(5), text: 'Then lunch.\n\n- soup' }));
		assert.equal(words(), withoutIds(splice(was, 5, `${blockAt(was, 5).text}\n\nThen lunch.\n\n- soup`)));
		assert.equal(w.key, keyedBlocks(read())[6]!.key);
		was = read();
		w = wrote(await call('delete_block', { ...anchor(6) }));
		assert.equal(words(), withoutIds(was.slice(0, blockAt(was, 6).start) + was.slice(blockAt(was, 7).start)));
		assert.equal(w.key, undefined);
		// The heading is a block: replacing it moves the entry to a new time.
		was = read();
		w = wrote(await call('replace_block', { ...anchor(4), block: '## 13:15 · Work going well', text: '## 13:30 · Work' }));
		assert.equal(words(), withoutIds(splice(was, 4, '## 13:30 · Work')));
		assert.equal(w.entry, idAt(was, '13:15'), 'the entry keeps its id through a new heading');
		assert.equal(w.entry, idAt(read(), '13:30'));
		// A block is matched whole, with the whitespace round it set aside.
		was = read();
		wrote(await call('delete_block', { date: DATE, version: version(was), entry: idAt(was, '06:50'), block: `  ${blockAt(was, 2).text}\n` }));
		assert.equal(words(), withoutIds(was.slice(0, blockAt(was, 2).start) + was.slice(blockAt(was, 3).start)));
	});

	it('a stale version is refused and nothing is written', async (t) => {
		const { call, read, snapshot, heard } = toolsOn(t);
		const before = snapshot();
		const old = version(read());
		const b = blockAt(read(), 5).text;
		for (const v of ['0123456789abcdef', null]) {
			assert.equal(refusal(await call('replace_block', { date: DATE, version: v, entry: idAt(read(), '13:15'), block: b, text: 'x' })), 'stale');
			assert.equal(refusal(await call('add_entry', { date: DATE, version: v, time: '10:00', text: 'x' })), 'stale');
		}
		assert.equal(refusal(await call('add_entry', { date: '2026-11-07', version: old, time: '10:00', text: 'x' })), 'stale');
		assert.deepEqual(snapshot(), before);
		assert.deepEqual(heard, []);
	});

	it('an ambiguous anchor is refused unless nth says which', async (t) => {
		const { call, read, words, dir } = toolsOn(t, true);
		writeDay(dir, DATE, '# Thursday 1 October 2026\n\n## 09:00\n\nSame.\n\nOther.\n\nSame.\n\n## 10:00\n\nSame.\n');
		const at = () => ({ date: DATE, version: version(read()), entry: idAt(read(), '09:00'), block: 'Same.' });
		const r = await call('delete_block', at());
		assert.equal(refusal(r), 'ambiguous');
		assert.ok(text(r).includes('2'), 'the refusal says how many match');
		assert.equal(refusal(await call('delete_block', { ...at(), nth: 3 })), 'ambiguous');
		wrote(await call('delete_block', { ...at(), nth: 2 }));
		assert.equal(words(), '# Thursday 1 October 2026\n\n## 09:00\n\nSame.\n\nOther.\n\n## 10:00\n\nSame.\n');
		wrote(await call('replace_block', { ...at(), text: 'Changed.' }));
		assert.equal(words(), '# Thursday 1 October 2026\n\n## 09:00\n\nChanged.\n\nOther.\n\n## 10:00\n\nSame.\n');
	});

	it('a write\'s _meta is the contract\'s change line, inside its bounds', async (t) => {
		// The checker holds the contract's worked example first, so it is the contract's rule.
		assert.ok(recordable(CHANGE_EXAMPLES.meta, 'example', ['example.change.edited']));
		for (const none of CHANGE_EXAMPLES.none) assert.ok(!recordable(none, 'example', ['example.change.edited']), JSON.stringify(none));
		const { call, read, words } = toolsOn(t);
		const at = (index: number) => ({ date: DATE, version: version(read()), entry: idAt(read(), '13:15'), block: blockAt(read(), index).text });
		const results = [
			await call('add_entry', { date: DATE, time: '10:00', text: 'One.\n\nTwo.' }),
			await call('replace_block', { ...at(8), text: 'Changed.' }),
			await call('insert_after', { ...at(8), text: 'A.\n\nB.\n\n- c' }),
			await call('delete_block', { ...at(8) }),
			await call('delete_entry', { date: DATE, version: version(read()), entry: idAt(read(), '10:00') }),
		];
		const metas = results.map((r) => r._meta?.[CHANGE_META] as { words: string; count: number; subject: string; reveal: Ref });
		assert.deepEqual(metas.map((m) => [m.words, m.count]), [
			['journal.change.entry', 1], ['journal.change.replace', 1], ['journal.change.insert', 3], ['journal.change.delete', 1],
			// An entry removed: its heading and the two blocks under it.
			['journal.change.remove', 3],
		]);
		for (const [i, r] of results.entries()) {
			assert.ok(recordable(r._meta, PLUGIN_ID, CHANGE_WORDS), JSON.stringify(r._meta));
			const w = r.structuredContent as WriteResult;
			assert.equal(metas[i]!.subject, 'Thursday 1 October 2026');
			assert.deepEqual(metas[i]!.reveal, w.key === undefined ? { date: DATE } : { date: DATE, key: w.key });
		}
		assert.deepEqual(new Set(metas.map((m) => m.words)), new Set(CHANGE_WORDS), 'every change word is one a tool says');
		assert.equal((await call('read_days', { from: DATE }))._meta, undefined);
		assert.equal((await call('delete_block', { ...at(8), version: '0123456789abcdef' }))._meta, undefined, 'a refusal carries no change');
	});
});

describe('entries with no time (GM, 2026-11-09)', () => {
	it('add_entry with a title and no time goes at the end of the day; one with a time still goes by its time', async (t) => {
		const { call, read, words } = toolsOn(t);
		const before = read();
		const w = wrote(await call('add_entry', { date: DATE, title: 'Thoughts', text: 'No time for this one.' }));
		assert.equal(words(), `${before.trimEnd()}\n\n## Thoughts\n\nNo time for this one.\n`);
		assert.equal(w.entry, entriesOf(read()).at(-1)!.id, 'it answers the new entry’s id');
		assert.equal(w.key, keyedBlocks(read()).find((b) => b.text === '## Thoughts')!.key);
		// A timed entry later in the day goes before the first later time, so after the untimed one only when it is the latest.
		wrote(await call('add_entry', { date: DATE, time: '23:59', text: 'Last thing.' }));
		assert.ok(words().endsWith('## Thoughts\n\nNo time for this one.\n\n## 23:59\n\nLast thing.\n'));
	});

	it('an entry with no time is read with its id, and changed, extended and given a time by it', async (t) => {
		const { call, read, words } = toolsOn(t);
		wrote(await call('add_entry', { date: DATE, title: 'Thoughts', text: 'First.' }));
		const r = await call('read_days', { from: DATE });
		const day = (r.structuredContent as ReadResult).days[0]!;
		const untimed = day.entries.find((e) => e.time === null)!;
		assert.deepEqual([untimed.title, text(r).includes(`Thoughts: ${untimed.id}`)], ['Thoughts', true]);
		const at = () => ({ date: DATE, version: version(read()), entry: untimed.id });
		wrote(await call('insert_after', { ...at(), block: 'First.', text: 'Second.' }));
		assert.ok(words().endsWith('## Thoughts\n\nFirst.\n\nSecond.\n'));
		const w = wrote(await call('replace_block', { ...at(), block: '## Thoughts', text: '## 22:15 · Thoughts' }));
		assert.ok(words().includes('## 22:15 · Thoughts\n\nFirst.'));
		assert.equal(w.entry, entriesOf(read()).find((e) => e.time === '22:15')!.id);
		assert.equal(w.entry, untimed.id, 'a new heading is the same entry: its id stays');
		// And back to no time.
		wrote(await call('replace_block', { date: DATE, version: version(read()), entry: w.entry, block: '## 22:15 · Thoughts', text: '## Thoughts' }));
		assert.ok(words().includes('## Thoughts\n\nFirst.'));
	});

	it('a removal answers the entry the block was in, not the one that now stands where it was (review 2026-11-09)', async (t) => {
		const { call, read, words, dir } = toolsOn(t, true);
		writeDay(dir, DATE, '# Thursday 1 October 2026\n\n## 09:00\n\nFirst.\n\n## 10:00\n\nSecond.\n');
		const nine = idAt(read(), '09:00');
		const w = wrote(await call('delete_block', { date: DATE, version: version(read()), entry: nine, block: 'First.' }));
		assert.equal(w.entry, nine);
		assert.equal(idAt(read(), '09:00'), nine, 'a key does not move');
	});

	it('a heading given a later time moves its entry into time order, and the answer names it there (GM, 2026-11-19)', async (t) => {
		const { call, read, words, dir } = toolsOn(t, true);
		writeDay(dir, DATE, '# Thursday 1 October 2026\n\n## 09:00\n\nFirst.\n\n## 10:00\n\nSecond.\n');
		const w = wrote(await call('replace_block', { date: DATE, version: version(read()), entry: idAt(read(), '09:00'), block: '## 09:00', text: '## 11:00' }));
		assert.equal(words(), '# Thursday 1 October 2026\n\n## 10:00\n\nSecond.\n\n## 11:00\n\nFirst.\n');
		assert.equal(w.entry, idAt(read(), '11:00'));
		assert.equal(w.key, keyedBlocks(read()).find((b) => b.text === '## 11:00')!.key);
	});

	it('renaming the second of two entries to the first one\'s title names the second (review 2026-11-19)', async (t) => {
		const { call, read, words, dir } = toolsOn(t, true);
		writeDay(dir, DATE, '# Thursday 1 October 2026\n\n## Notes\n\nOne.\n\n## Other\n\nTwo.\n');
		const other = entriesOf(read()).find((e) => e.title === 'Other')!.id;
		const w = wrote(await call('replace_block', { date: DATE, version: version(read()), entry: other, block: '## Other', text: '## Notes' }));
		assert.equal(w.key, keyedBlocks(read()).filter((b) => b.text === '## Notes')[1]!.key);
	});

	it('two entries at one time are named apart by their ids', async (t) => {
		const { call, read, words, dir } = toolsOn(t, true);
		writeDay(dir, DATE, '# Thursday 1 October 2026\n\n## 09:00\n\nOne.\n\n## 09:00\n\nTwo.\n');
		const [, second] = entriesOf(read());
		wrote(await call('replace_block', { date: DATE, version: version(read()), entry: second!.id, block: 'Two.', text: 'Second.' }));
		assert.equal(words(), '# Thursday 1 October 2026\n\n## 09:00\n\nOne.\n\n## 09:00\n\nSecond.\n');
	});
});

describe('whole entries, and a write that needs no read after it (API_04)', () => {
	const DAY = '# Thursday 1 October 2026\n\n## 09:00 · Morning\n\nOne.\n\nTwo.\n\nThree.\n\n## 10:00\n\nOther.\n';

	it('replace_entry rewrites a three-paragraph entry in one call, and leaves its heading, its id and every other entry alone', async (t) => {
		const { call, read, words, dir, heard } = toolsOn(t, true);
		writeDay(dir, DATE, DAY);
		const nine = idAt(read(), '09:00');
		const r = await call('replace_entry', { date: DATE, version: version(read()), entry: nine, text: 'All three, said shorter.' });
		const w = wrote(r);
		assert.equal(words(), '# Thursday 1 October 2026\n\n## 09:00 · Morning\n\nAll three, said shorter.\n\n## 10:00\n\nOther.\n');
		const [heading, body] = keyedBlocks(read()).slice(1);
		assert.deepEqual(w, { date: DATE, version: version(read()), entry: nine, blocks: [heading!.key, body!.key], key: heading!.key });
		assert.equal(idAt(read(), '09:00'), nine, 'the entry is the same entry');
		assert.deepEqual(heard, [{ date: DATE }], 'one write, said once');
		const meta = r._meta?.[CHANGE_META] as { words: string; count: number; reveal: Ref };
		assert.deepEqual([meta.words, meta.count, meta.reveal], ['journal.change.replace', 1, { date: DATE, key: heading!.key }]);
		// One block may become several, and the store's own tidying of writing holds: blank lines round it go.
		wrote(await call('replace_entry', { date: DATE, version: w.version, entry: nine, text: '\n\nFirst.\n\n- [ ] a\n- [x] b\n\n> Quoted.\n\n' }));
		assert.equal(words(), '# Thursday 1 October 2026\n\n## 09:00 · Morning\n\nFirst.\n\n- [ ] a\n- [x] b\n\n> Quoted.\n\n## 10:00\n\nOther.\n');
		// An entry with nothing under its heading takes writing the same way.
		writeDay(dir, '2026-10-02', '# Friday 2 October 2026\n\n## Alone\n');
		const alone = entriesOf(read('2026-10-02'))[0]!.id;
		wrote(await call('replace_entry', { date: '2026-10-02', version: version(read('2026-10-02')), entry: alone, text: 'No longer.' }));
		assert.equal(words('2026-10-02'), '# Friday 2 October 2026\n\n## Alone\n\nNo longer.\n');
	});

	it('replace_entry takes the entry back whole: a heading that opens the text retimes or retitles it, the id stays, and a new time moves it into time order', async (t) => {
		const { call, read, words, dir } = toolsOn(t, true);
		writeDay(dir, DATE, DAY);
		const nine = idAt(read(), '09:00');
		// The same heading, sent back as read: only the writing changes.
		let w = wrote(await call('replace_entry', { date: DATE, version: version(read()), entry: nine, text: '## 09:00 · Morning\n\nShort.' }));
		assert.equal(words(), '# Thursday 1 October 2026\n\n## 09:00 · Morning\n\nShort.\n\n## 10:00\n\nOther.\n');
		// A new time and title, the heading sent with a marker (its own, or one made up): the line keeps the id it has.
		w = wrote(await call('replace_entry', { date: DATE, version: w.version, entry: nine, text: '## 11:30 · Late <!-- id:0badc0de-0 -->\n\nMoved.' }));
		assert.equal(words(), '# Thursday 1 October 2026\n\n## 10:00\n\nOther.\n\n## 11:30 · Late\n\nMoved.\n');
		assert.deepEqual([w.entry, idAt(read(), '11:30')], [nine, nine]);
		assert.equal(w.key, keyedBlocks(read()).find((b) => b.text === '## 11:30 · Late')!.key, 'the answer names the heading where it now is');
		// No time at all: a title alone.
		wrote(await call('replace_entry', { date: DATE, version: w.version, entry: nine, text: '## Thoughts\n\nUntimed.' }));
		assert.ok(words().endsWith('## Thoughts\n\nUntimed.\n'));
		assert.equal(entriesOf(read()).find((e) => e.title === 'Thoughts')!.id, nine);
	});

	it('delete_entry removes the heading and everything under it in one call, with nothing left behind', async (t) => {
		const { call, read, words, dir, heard } = toolsOn(t, true);
		writeDay(dir, DATE, DAY);
		const nine = idAt(read(), '09:00');
		const r = await call('delete_entry', { date: DATE, version: version(read()), entry: nine });
		const w = wrote(r);
		assert.equal(words(), '# Thursday 1 October 2026\n\n## 10:00\n\nOther.\n');
		assert.deepEqual(w, { date: DATE, version: version(read()), entry: nine, blocks: [] });
		assert.equal(text(r), word('journal.saved.removed', { title: 'Thursday 1 October 2026', date: DATE, version: w.version, entry: nine }));
		assert.deepEqual(heard, [{ date: DATE }]);
		assert.deepEqual((r._meta?.[CHANGE_META] as { reveal: Ref }).reveal, { date: DATE });
		// The id names nothing now, and the last entry of a day goes the same way: the date line stays.
		assert.equal(refusal(await call('delete_entry', { date: DATE, version: w.version, entry: nine })), 'no-entry');
		wrote(await call('delete_entry', { date: DATE, version: w.version, entry: idAt(read(), '10:00') }));
		assert.equal(read(), '# Thursday 1 October 2026\n');
	});

	it('delete_block refuses a heading that has writing under it and names delete_entry; the writing never passes to the entry above', async (t) => {
		const { call, read, dir, snapshot } = toolsOn(t, true);
		writeDay(dir, DATE, DAY);
		const before = snapshot();
		for (const [time, heading] of [['09:00', '## 09:00 · Morning'], ['10:00', '## 10:00']] as const) {
			const r = await call('delete_block', { date: DATE, version: version(read()), entry: idAt(read(), time), block: heading });
			assert.equal(refusal(r), 'not-empty', text(r));
			assert.equal(text(r), word('journal.refusal.not-empty', { entry: idAt(read(), time) }));
			assert.match(text(r), /delete_entry/);
		}
		assert.deepEqual(snapshot(), before);
		// A heading with nothing under it is one block, and goes as one, as it always did.
		const ten = idAt(read(), '10:00');
		let w = wrote(await call('delete_block', { date: DATE, version: version(read()), entry: ten, block: 'Other.' }));
		w = wrote(await call('delete_block', { date: DATE, version: w.version, entry: ten, block: '## 10:00' }));
		assert.deepEqual([w.entry, w.blocks, w.key], [ten, [], undefined]);
		assert.ok(!read().includes('10:00'));
	});

	it('every write answers with the version, the entry and its blocks, so five writes in a row need no read between', async (t) => {
		const { call, read, words } = toolsOn(t, true);
		// Each call passes only what the answer before it gave.
		let w = wrote(await call('add_entry', { date: DATE, time: '09:00', title: 'Plan', text: 'First.', version: null }));
		const entry = w.entry;
		const said = (r: ToolResult) => {
			const now = wrote(r);
			assert.equal(text(r), word('journal.saved', { title: 'Thursday 1 October 2026', date: DATE, version: now.version, entry, blocks: now.blocks.length - 1 }));
			assert.deepEqual([now.entry, now.version, now.blocks], [entry, version(read()), keyedBlocks(read()).slice(1).map((b) => b.key)], 'the entry, the version and its blocks as the file now holds them');
			return now;
		};
		w = said(await call('insert_after', { date: DATE, version: w.version, entry, block: 'First.', text: 'Second.' }));
		w = said(await call('replace_block', { date: DATE, version: w.version, entry, block: '## 09:00 · Plan', text: '## 09:30 · The plan' }));
		w = said(await call('replace_block', { date: DATE, version: w.version, entry, block: 'Second.', text: 'Second, changed.' }));
		w = said(await call('delete_block', { date: DATE, version: w.version, entry, block: 'First.' }));
		w = said(await call('replace_entry', { date: DATE, version: w.version, entry, text: 'One.\n\nTwo.' }));
		assert.equal(words(), '# Thursday 1 October 2026\n\n## 09:30 · The plan\n\nOne.\n\nTwo.\n');
		assert.equal(w.blocks.length, 3, 'a heading and two blocks');
	});

	it('a mistyped block is refused with the nearest block of that entry, quoted round where the text first differs', async (t) => {
		const { call, read, dir, snapshot } = toolsOn(t, true);
		const long = `${'Walked to the river and back. '.repeat(8)}Then home for tea.`;
		writeDay(dir, DATE, `# Thursday 1 October 2026\n\n## 09:00\n\nRang the dentist.\n\n${long}\n\n- milk\n- eggs\n\n## 10:00\n\nRang the dentist about Tuesday.\n`);
		const before = snapshot();
		const hint = async (block: string) => {
			const r = await call('replace_block', { date: DATE, version: version(read()), entry: idAt(read(), '09:00'), block, text: 'x' });
			assert.equal(refusal(r), 'no-block', text(r));
			assert.ok(!/\{\w+\}/.test(text(r)), text(r));
			return text(r);
		};
		// A typo near the start: the block from its start. Only blocks of the entry named are looked at.
		assert.ok((await hint('Rang the dentst.')).includes(': "Rang the dentist.".'));
		assert.ok((await hint('Rang the dentist about Tuesday.')).includes(': "Rang the dentist.".'));
		// A typo deep in a long block: the quote is round it, cut at both ends, and short.
		const deep = await hint(long.replace('Then home', 'Then hmoe'));
		assert.ok(deep.includes('and back. Then home for tea."'), deep);
		const quoted = JSON.parse(/: ("…[^"]*")\. Each/.exec(deep)![1]!) as string;
		assert.ok(quoted.length <= NEAR_CHARS + 2, `${quoted.length} characters quoted`);
		// Several blocks sent as one: one of them is quoted, whole from its start, and the tool that takes them all is named.
		const many = await hint(`Rang the dentist.\n\n${long}`);
		assert.ok(many.includes(`: ${JSON.stringify(`${long.slice(0, NEAR_CHARS)}…`)}.`) && many.includes('replace_entry'), many);
		// A line break the bot left out shows as one.
		assert.ok((await hint('- milk - eggs')).includes(': "- milk\\n- eggs".'));
		assert.deepEqual(snapshot(), before);
	});

	it('an entry of as many blocks as a day may hold is changed, rewritten and removed with every answer inside the reply limit', async (t) => {
		const { call, read, dir } = toolsOn(t, true);
		// The date line, one heading, and paragraphs up to the day's limit of blocks.
		const paragraphs = Array.from({ length: MAX_DAY_BLOCKS - 2 }, (_, i) => `Paragraph ${i}.`);
		writeDay(dir, DATE, `${dateHeading(DATE)}\n\n## 09:00\n\n${paragraphs.join('\n\n')}\n`);
		const entry = idAt(read(), '09:00');
		const within = (r: ToolResult) => {
			assert.ok(Buffer.byteLength(JSON.stringify(r)) <= REPLY_LIMITS.bytes, `${Buffer.byteLength(JSON.stringify(r))} bytes`);
			return wrote(r);
		};
		let w = within(await call('replace_block', { date: DATE, version: version(read()), entry, block: 'Paragraph 7.', text: 'Changed.' }));
		assert.equal(w.blocks.length, MAX_DAY_BLOCKS - 1, 'the heading and every block under it');
		w = within(await call('replace_entry', { date: DATE, version: w.version, entry, text: paragraphs.slice(0, 900).join('\n\n') }));
		assert.equal(w.blocks.length, 901);
		assert.deepEqual(within(await call('delete_entry', { date: DATE, version: w.version, entry })).blocks, []);
	});

	it('a day is read with no id marker, each entry’s id beside its heading; a heading is matched as read, and with its marker too (FMT_03-R3)', async (t) => {
		const { call, read, dir } = toolsOn(t, true);
		writeDay(dir, DATE, DAY);
		// A save stores each entry's id on its heading line.
		const added = wrote(await call('add_entry', { date: DATE, time: '12:00', text: 'Noon.' }));
		assert.match(read(), /^## 09:00 · Morning <!-- id:[0-9a-f]{8}-\d+ -->$/m);
		const r = await call('read_days', { from: DATE });
		const day = (r.structuredContent as ReadResult).days[0]!;
		assert.equal(day.text, withoutIds(read()));
		assert.equal(day.version, version(read()), 'the version is the file’s, markers and all');
		assert.doesNotMatch(`${text(r)}${day.text}`, /<!--/);
		assert.ok(text(r).includes(`- 09:00 · Morning: ${idAt(read(), '09:00')}`) && text(r).includes(`- 12:00: ${added.entry}`));
		const nine = idAt(read(), '09:00');
		// The heading as `read_days` shows it; then as the file holds it, by a bot that read the file itself.
		let w = wrote(await call('replace_block', { date: DATE, version: day.version, entry: nine, block: '## 09:00 · Morning', text: '## 09:05 · Morning' }));
		const line = read().split('\n').find((l) => l.startsWith('## 09:05'))!;
		assert.match(line, /<!-- id:/);
		w = wrote(await call('insert_after', { date: DATE, version: w.version, entry: nine, block: line, text: 'Under the heading.' }));
		assert.ok(withoutIds(read()).includes('## 09:05 · Morning\n\nUnder the heading.\n\nOne.'));
		// A marker is a heading's alone: a paragraph that ends like one is matched by its whole text.
		w = wrote(await call('replace_block', { date: DATE, version: w.version, entry: nine, block: 'One.', text: 'One. <!-- id:0badc0de-0 -->' }));
		wrote(await call('delete_block', { date: DATE, version: w.version, entry: nine, block: 'One. <!-- id:0badc0de-0 -->' }));
		assert.ok(!read().includes('One.'));
	});
});

describe('refusals', () => {
	it('every refusal is a result with its code, never a throw', async (t) => {
		const { call, read, dir, snapshot } = toolsOn(t);
		writeDay(dir, '2026-11-05', '# Thursday 5 November 2026\n\nWriting outside an entry.\n');
		writeDay(dir, '2026-11-06', `${dateHeading('2026-11-06')}\n\n## 09:00\n\n${'w'.repeat(MAX_DAY_BYTES)}\n`);
		writeDay(dir, '2026-11-09', `${dateHeading('2026-11-09')}\n\n## 09:00\n\n${'w'.repeat(MAX_DAY_BYTES - 100)}\n`);
		writeDay(dir, '2026-11-08', '# Sunday 8 November 2026\n\n## 09:00\n\nOne.\n\n## 09:00\n\nTwo.\n');
		const v = (date = DATE) => version(read(date));
		const at = (time: string, block: string, date = DATE) => ({ date, version: v(date), entry: idAt(read(date), time), block });
		const cases: [string, string, Record<string, unknown>][] = [
			['input', 'read_days', { from: '2026-10-01', to: 'tomorrow' }],
			['dates', 'read_days', { from: '2026-10-05', to: '2026-10-01' }],
			['dates', 'read_days', { from: '2026-01-01', to: '2026-03-01' }],
			['stale', 'insert_after', { ...at('06:50', blockAt(read(), 2).text), version: '0123456789abcdef', text: 'x' }],
			['no-page', 'delete_block', { date: '2026-11-07', version: null, entry: '0badc0de-0', block: 'x' }],
			['no-entry', 'delete_block', { ...at('06:50', 'x'), entry: '0badc0de-0' }],
			['untimed', 'add_entry', { date: DATE, text: 'No time and no title.' }],
			['untimed', 'add_entry', { date: DATE, title: '9:30 tea', text: 'A title that reads as a time.' }],
			['no-block', 'delete_block', at('06:50', 'Not on the page.')],
			['not-empty', 'delete_block', at('06:50', '## 06:50')],
			['no-writing', 'replace_entry', { date: DATE, version: v(), entry: idAt(read(), '06:50'), text: '## 07:10 · Up early' }],
			['no-entry', 'replace_entry', { date: DATE, version: v(), entry: '0badc0de-0', text: 'x' }],
			['no-entry', 'delete_entry', { date: DATE, version: v(), entry: '0badc0de-0' }],
			['stale', 'delete_entry', { date: DATE, version: '0123456789abcdef', entry: idAt(read(), '06:50') }],
			['no-page', 'replace_entry', { date: '2026-11-07', version: null, entry: '0badc0de-0', text: 'x' }],
			['heading', 'replace_entry', { date: DATE, version: v(), entry: idAt(read(), '06:50'), text: 'One.\n\n## 07:00\n\nTwo.' }],
			['heading', 'replace_entry', { date: DATE, version: v(), entry: idAt(read(), '06:50'), text: '# Not an entry\n\nTwo.' }],
			['entry-exists', 'replace_entry', { date: DATE, version: v(), entry: idAt(read(), '06:50'), text: '## 13:15\n\nTwo.' }],
			['rules', 'replace_entry', { date: DATE, version: v(), entry: idAt(read(), '06:50'), text: '```\ncode\n```' }],
			['entry-exists', 'add_entry', { date: DATE, time: '13:15', text: 'x' }],
			['entry-exists', 'replace_block', { ...at('06:50', '## 06:50'), text: '## 13:15' }],
			['heading', 'insert_after', { ...at('06:50', blockAt(read(), 2).text), text: '## 07:00' }],
			['heading', 'add_entry', { date: DATE, time: '07:00', text: 'x\n\n# A heading' }],
			['heading', 'replace_block', { ...at('06:50', '## 06:50'), text: 'Not a heading.' }],
			['date-heading', 'delete_block', at('06:50', '# Thursday 1 October 2026')],
			['rules', 'insert_after', { ...at('06:50', blockAt(read(), 2).text), text: '```\ncode\n```' }],
			['rules', 'replace_block', { ...at('06:50', blockAt(read(), 2).text), text: 'A <b>tag</b>.' }],
			['malformed', 'add_entry', { date: '2026-11-05', time: '10:00', text: 'x' }],
			['too-big', 'add_entry', { date: '2026-11-06', time: '10:00', text: 'x' }],
			['too-big', 'add_entry', { date: '2026-11-09', time: '10:00', text: 'w'.repeat(200) }],
			['tool', 'write_file', { path: 'x' }],
		];
		const seen = new Set<string>();
		for (const [code, name, input] of cases) {
			const before = snapshot();
			const r = await call(name, input);
			assert.equal(refusal(r), code, `${name} ${JSON.stringify(input).slice(0, 120)}: ${text(r)}`);
			assert.equal(r.content.length, 1);
			assert.ok(!/\{\w+\}/.test(text(r)), `every placeholder is filled: ${text(r)}`);
			assert.deepEqual(snapshot(), before, `${code} wrote nothing`);
			seen.add(code);
		}
		// A failure to read is a refusal and a warning, never a throw.
		const { call: call2, dir: dir2, warned } = toolsOn(t);
		chmodSync(join(dir2, '2026/10'), 0o000);
		const failed = await call2('read_days', { from: DATE }).finally(() => chmodSync(join(dir2, '2026/10'), 0o755));
		assert.equal(refusal(failed), 'failed');
		assert.equal(warned.length, 1);
		seen.add('failed');
		assert.deepEqual([...seen].sort(), [
			'date-heading', 'dates', 'entry-exists', 'failed', 'heading', 'input', 'malformed', 'no-block', 'no-entry',
			'no-page', 'no-writing', 'not-empty', 'rules', 'stale', 'too-big', 'tool', 'untimed',
		], 'every code is reached (ambiguous has its own test)');
	});

	it('an input outside its schema is refused input', async (t) => {
		const { call, read, snapshot } = toolsOn(t);
		const ok = { date: DATE, version: version(read()), entry: idAt(read(), '06:50'), block: blockAt(read(), 2).text, text: 'x' };
		const bad: [string, string, unknown][] = [
			['date', 'read_days', { to: DATE }],
			['extra', 'read_days', { from: DATE, extra: 1 }],
			['from', 'read_days', { from: 20261001 }],
			['from', 'read_days', { from: '2026-02-30' }],
			['input', 'read_days', null],
			['input', 'read_days', [DATE]],
			['version', 'replace_block', { ...ok, version: 'ABC' }],
			['version', 'replace_block', { ...ok, version: undefined }],
			['nth', 'replace_block', { ...ok, nth: 0 }],
			['nth', 'replace_block', { ...ok, nth: 1.5 }],
			['text', 'replace_block', { ...ok, text: '' }],
			['text', 'replace_block', { ...ok, text: '  \n ' }],
			['text', 'insert_after', { ...ok, text: 'w'.repeat(20001) }],
			['text', 'replace_entry', { date: DATE, version: ok.version, entry: ok.entry, text: ' \n ' }],
			['text', 'replace_entry', { date: DATE, version: ok.version, entry: ok.entry }],
			['block', 'replace_entry', { ...ok }],
			['entry', 'delete_entry', { date: DATE, version: ok.version, entry: '06:50' }],
			['version', 'delete_entry', { date: DATE, entry: ok.entry }],
			['time', 'add_entry', { date: DATE, time: '24:00', text: 'x' }],
			['title', 'add_entry', { date: DATE, time: '10:00', title: 'Two\nlines', text: 'x' }],
			['title', 'add_entry', { date: DATE, time: '10:00', title: 't'.repeat(81), text: 'x' }],
			['date', 'add_entry', { date: '2026-02-30', time: '10:00', text: 'x' }],
		];
		const before = snapshot();
		for (const [field, name, input] of bad) {
			const r = await call(name, input as Record<string, unknown>);
			assert.equal(refusal(r), 'input', `${name} ${JSON.stringify(input)?.slice(0, 80)}`);
			// `read_days` without `from` names it; a non-object names the input.
			const named = field === 'date' && name === 'read_days' ? 'from' : field;
			assert.ok(text(r).includes(named), `${text(r)} names ${named}`);
		}
		assert.deepEqual(snapshot(), before);
	});
});

describe('the list', () => {
	it('lists the seven tools, the first five as they were, each with a closed object schema, and says the instructions', async (t) => {
		const { dir, done } = scratch(true);
		t.after(done);
		const engine = createEngine({ dir, name: () => 'A bot', warn: () => {}, flags: {} });
		const listed = engine.tools.list();
		assert.deepEqual(listed.map((l) => l.name), ['read_days', 'add_entry', 'replace_block', 'delete_block', 'insert_after', 'replace_entry', 'delete_entry']);
		// What may change or remove the person's writing says so (MCP's `destructiveHint`).
		assert.deepEqual(listed.filter((l) => l.annotations?.destructiveHint).map((l) => l.name), ['replace_block', 'delete_block', 'replace_entry', 'delete_entry']);
		for (const l of listed) {
			assert.equal(l.inputSchema.type, 'object');
			assert.equal(l.inputSchema.additionalProperties, false);
			assert.equal(l.annotations?.readOnlyHint, l.name === 'read_days');
			for (const p of Object.values(l.inputSchema.properties as Record<string, { description?: string }>)) assert.ok(p.description, l.name);
		}
		assert.ok(engine.tools.instructions?.includes('read_days'));
	});
});
