// Stored entry ids and the page (GM, 2026-12-15). The page is never sent a marker: a heading's block is its words
// (`blocksOf`, format/blocks.ts), so nothing here strips one. These tests hold what follows from that: no marker is shown,
// staged or printed; a heading written in the editor keeps its line's id in the file; and the caret still lands where it
// should after the one save that stores a day's ids and so moves every place under them.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { createResolve } from '../../src/engine/resolve.ts';
import { entriesOf, entrySpans, localToday, withIds } from '../../src/format/index.ts';
import { writeDay } from '../../src/store/index.ts';
import type { PdfAsk } from '../../src/vendor/plugin-host/plugin-host.ts';
import { writingOf } from '../../src/view/days.ts';
import { moveEditOf } from '../../src/view/move.ts';
import type { BlockNode } from '../../src/view/session.ts';
import { scratch } from '../fixtures/days.ts';
import { fire, installDom, settle, type FakeElement } from './fake-dom.ts';
import { fileOf, mounted, recent } from './fake-host.ts';

type Mounted = Awaited<ReturnType<typeof mounted>>;
const q = (root: unknown, sel: string) => (root as HTMLElement).querySelector(sel) as unknown as FakeElement;
const all = (root: unknown, sel: string) => [...(root as HTMLElement).querySelectorAll(sel)] as unknown as FakeElement[];
const blocks = (m: Mounted, date: string) => all(q(m.root, `.day[data-date="${date}"]`), '.block');
const textOf = (n: FakeElement) => (n as unknown as BlockNode)._text;
const active = () => document.activeElement as unknown as FakeElement;
const MARKER = /<!--|id:/;

const WALK = '0a1b2c3d-0';
const NOTES = '4e5f6a7b-3';
/** A day as a save leaves it: each entry's heading line ends in its marker. */
const saved = (date: string) => fileOf(date, `## 08:00 · Walk <!-- id:${WALK} -->`, 'Out early.', `## Notes <!-- id:${NOTES} -->`, 'A note.');
const idsOf = (m: Mounted, date: string) => entriesOf(m.files.get(date)!).map((e) => e.id);

async function done(m: Mounted): Promise<void> {
	fire(q(m.root, '[data-act="done"]'), 'click');
	await settle();
}

describe('stored entry ids on the page (GM, 2026-12-15)', () => {
	before(() => installDom());

	it('no marker is on the page: not in what is shown, nor in what a block holds as its text', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, saved(from)));
		assert.deepEqual(blocks(m, from).map(textOf), ['## 08:00 · Walk', 'Out early.', '## Notes', 'A note.']);
		assert.doesNotMatch(m.root.textContent ?? '', MARKER);
		assert.equal(q(blocks(m, from)[0], '.title').textContent, 'Walk');
		assert.equal(m.root.querySelector('.day.broken'), null, 'a day with markers keeps the rules');
		m.view.unmount();
	});

	it('a heading retimed and retitled in the editor is saved onto its own line: the marker is not the editor’s to lose or to type over', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, saved(from)));
		const [walk] = blocks(m, from);
		const { start, end } = m.dayOf(from).blocks[1]!;
		fire(walk!, 'keydown', { key: 'Enter' });
		assert.doesNotMatch(walk!.textContent ?? '', MARKER, 'open for writing, it holds its words alone');
		q(walk, '.time').replaceChildren('09:15');
		q(walk, '.title').replaceChildren('Run');
		await done(m);
		assert.deepEqual(m.calls.edits, [{ op: 'replace', date: from, start, end, before: '## 08:00 · Walk', after: '## 09:15 · Run' }]);
		assert.equal(m.files.get(from), saved(from).replace('## 08:00 · Walk', '## 09:15 · Run'), 'nothing but the words changed');
		// A marker typed as the title's last words is not an id: the entry is the one it was.
		fire(blocks(m, from)[0]!, 'keydown', { key: 'Enter' });
		q(blocks(m, from)[0], '.title').replaceChildren('Run <!-- id:ffffffff-0 -->');
		await done(m);
		assert.deepEqual(idsOf(m, from), [WALK, NOTES]);
		assert.equal(m.files.get(from)!.match(/<!-- id:/g)!.length, 2, 'one marker to an entry');
		m.view.unmount();
	});

	it('writing changed under a heading leaves every marker as it was, to the byte', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, saved(from)));
		fire(blocks(m, from)[3]!, 'keydown', { key: 'Enter' });
		q(blocks(m, from)[3], 'p').replaceChildren('A longer note.');
		await done(m);
		assert.equal(m.files.get(from), saved(from).replace('A note.', 'A longer note.'));
		m.view.unmount();
	});

	it('a move sent as the page names it (moveEditOf) takes each entry’s id with it', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, `## Notes <!-- id:${NOTES} -->`, 'A note.', `## Later <!-- id:${WALK} -->`, 'More.')));
		const edit = moveEditOf(from, entrySpans(writingOf(m.dayOf(from))), 0, 2)!;
		assert.equal((m.knobs.edit(edit) as Response).status, 200);
		assert.equal(m.files.get(from), fileOf(from, `## Later <!-- id:${WALK} -->`, 'More.', `## Notes <!-- id:${NOTES} -->`, 'A note.'));
		m.view.unmount();
	});

	it('an entry staged for the chat names itself by its stored id and shows no marker, and it resolves to words alone', async (t) => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, `## 08:00 · Walk <!-- id:${WALK} -->`, 'Out early.', `## Alone <!-- id:${NOTES} -->`)));
		for (const head of all(q(m.root, `.day[data-date="${from}"]`), '.entry-head')) fire(q(head, '.to-chat'), 'click');
		await settle();
		assert.deepEqual(m.calls.chips.map((c) => [c.kind, c.ref]), [['entry', { date: from, entry: WALK }], ['entry', { date: from, entry: NOTES }]]);
		for (const chip of m.calls.chips) assert.doesNotMatch(`${chip.label} ${chip.detail}`, MARKER);
		const { dir, done: clean } = scratch(true);
		t.after(clean);
		writeDay(dir, from, m.files.get(from)!);
		const resolve = createResolve(dir, () => {});
		for (const chip of m.calls.chips) {
			const answer = resolve(chip.kind, chip.ref) as { where: string; text: string };
			assert.doesNotMatch(`${answer.where} ${answer.text}`, MARKER, chip.label);
		}
		assert.deepEqual(m.calls.chips.map((c) => (resolve(c.kind, c.ref) as { text: string }).text), ['## 08:00 · Walk\n\nOut early.', '## Alone']);
		m.view.unmount();
	});

	it('a saved PDF holds no marker', async () => {
		const today = localToday();
		const asks: PdfAsk[] = [];
		const m = await mounted((h) => {
			h.host.savePdf = async (ask) => void asks.push(ask!);
			h.files.set(today, saved(today));
		});
		fire(q(m.root, '[data-pdf]'), 'click');
		fire(q(m.root, '[data-choice="day"]'), 'click');
		await settle();
		await settle();
		assert.equal(asks.length, 1);
		const paper = (asks[0]!.content as HTMLElement).textContent ?? '';
		assert.match(paper, /Walk[\s\S]*A note\./);
		assert.doesNotMatch(paper, MARKER);
		m.view.unmount();
	});

	it('the save that stores a day’s ids moves every place under them, and the caret still lands on what was written', async () => {
		const { from } = recent();
		// A day written by hand: no entry has a marker, so this save writes two above the block it changes.
		const m = await mounted((h) => h.files.set(from, fileOf(from, '## 08:00 · Walk', 'Out early.', '## Notes', 'A note.')));
		fire(blocks(m, from)[3]!, 'keydown', { key: 'Enter' });
		q(blocks(m, from)[3], 'p').replaceChildren('A longer note.');
		await done(m);
		assert.equal(m.files.get(from), withIds(fileOf(from, '## 08:00 · Walk', 'Out early.', '## Notes', 'A longer note.')));
		assert.equal(textOf(active()), 'A longer note.');
		assert.deepEqual(blocks(m, from).map((b) => [b.getAttribute('data-start'), textOf(b)]), m.dayOf(from).blocks.slice(1).map((b) => [String(b.start), b.text]));
		m.view.unmount();
	});

	it('a first paragraph written under a heading that had no id lands on itself: its place is past the marker its heading was given', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, '## 08:00 · Walk', 'Out early.', '## Alone')));
		const alone = blocks(m, from)[2]!;
		fire(alone, 'keydown', { key: 'Enter' });
		fire(q(alone, '.title'), 'keydown', { key: 'Enter' });
		await settle();
		const draft = q(m.root, '.block.draft');
		q(draft, 'p').replaceChildren('First words.');
		await done(m);
		assert.equal(m.files.get(from), withIds(fileOf(from, '## 08:00 · Walk', 'Out early.', '## Alone', 'First words.')));
		assert.equal(textOf(active()), 'First words.');
		m.view.unmount();
	});
});
