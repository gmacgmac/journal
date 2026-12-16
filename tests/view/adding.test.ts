// Adding and editing in place (GM, 2026-12-15), on the whole mount: the line under a day and what it offers, an entry
// put between two others, a time given to an entry that has none, Add to chat on an entry and by a date, and that every
// way in leaves nothing empty behind. What needs a real browser (hover, the strengths, where each control stands) is
// the stylesheet's: its rules are held as rules, in the tests at the foot that say so.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { before, describe, it } from 'node:test';
import { createResolve } from '../../src/engine/resolve.ts';
import { word } from '../../src/engine/words.ts';
import { addDays, CHIP_TEXT_CHARS, dateTitle, dayPath, entriesOf } from '../../src/format/index.ts';
import { manifestOf } from '../../src/manifest.ts';
import { CHIP_LIMITS } from '../../src/vendor/plugin-host/plugin-host.ts';
import { dayMonth, shortDate, snippet } from '../../src/view/dates.ts';
import { tellTime } from '../../src/view/days.ts';
import type { BlockNode } from '../../src/view/session.ts';
import { say } from '../../src/view/words.ts';
import { scratch } from '../fixtures/days.ts';
import { inside, readStylesheet, valuesOf, withoutComments } from './css.ts';
import { fire, installDom, settle, type FakeElement } from './fake-dom.ts';
import { fileOf, mounted, recent } from './fake-host.ts';

type Mounted = Awaited<ReturnType<typeof mounted>>;
const q = (root: unknown, sel: string) => (root as HTMLElement).querySelector(sel) as unknown as FakeElement;
const all = (root: unknown, sel: string) => [...(root as HTMLElement).querySelectorAll(sel)] as unknown as FakeElement[];
const dayOn = (m: Mounted, date: string) => q(m.root, `.day[data-date="${date}"]`);
const heads = (m: Mounted, date: string) => all(dayOn(m, date), '.entry-head');
const textOf = (n: FakeElement) => (n as unknown as BlockNode)._text;
const toast = (m: Mounted) => q(q(m.root, '.toast'), 'span').textContent;
const active = () => document.activeElement as unknown as FakeElement;
const TIME = /^\d\d:\d\d$/;

/** Writes a title, words, or both into the new entry open on the page. */
function write(m: Mounted, title: string | null, words: string | null): void {
	const draft = q(m.root, '.entry-draft');
	if (title !== null) q(draft, '.title').replaceChildren(title);
	if (words !== null) q(q(draft, '.entry-body'), 'p').replaceChildren(words);
}

async function done(m: Mounted): Promise<void> {
	fire(q(m.root, '[data-act="done"]'), 'click');
	await settle();
}

describe('the line under a day (GM, 2026-12-15)', () => {
	before(() => installDom());

	it('holds Entry and an entry timed now, named for the time it gives; Add a page ends it where the next day down is not the day before', async () => {
		const { to } = recent();
		const [a, b] = [addDays(to, -1), addDays(to, -3)];
		const m = await mounted((h) => { for (const d of [a, b]) h.files.set(d, fileOf(d, '## 08:00', 'Then.')); });
		const controls = (date: string) => all(dayOn(m, date), '.add-zone > button')
			.map((x) => [x.className, x.getAttribute('data-timed'), x.textContent, x.getAttribute('aria-label')]);
		const time = q(dayOn(m, a), '.add-entry[data-timed="true"]').getAttribute('data-time')!;
		assert.match(time, TIME);
		assert.deepEqual(controls(a), [
			['add-entry', 'false', say('journal.view.add.entry'), say('journal.view.day.add')],
			['add-entry', 'true', time, say('journal.view.day.addTimed', { time })],
			['gap-add', null, say('journal.view.add.short'), say('journal.view.gap.addOne', { date: dayMonth(addDays(to, -2)) })],
		]);
		assert.deepEqual(controls(to).map((c) => c[1]), ['false', 'true'], 'today with no page: the same two, and no day skipped under it');
		assert.deepEqual(controls(b).map((c) => c[1]), ['false', 'true'], 'the last day shown has no day under it');
		// One day alone: its line, and no page to add.
		fire(q(m.root, '.views'), 'click');
		await settle();
		assert.deepEqual(all(m.root, '.add-zone > button').map((x) => x.getAttribute('data-timed')), ['false', 'true']);
		m.view.unmount();
	});

	it('a page that breaks the rules keeps the line for Add a page alone: nothing is added to it', async () => {
		const { to } = recent();
		const [a, b] = [addDays(to, -1), addDays(to, -3)];
		const m = await mounted((h) => {
			for (const d of [a, b]) h.files.set(d, fileOf(d, '## 08:00', 'Then.'));
			h.problems.set(a, ['A problem.']);
		});
		assert.deepEqual(all(dayOn(m, a), '.add-zone > button').map((x) => x.className), ['gap-add']);
		assert.equal(dayOn(m, a).querySelectorAll('.entries button').length, 0, 'and no control on its entries');
		m.view.unmount();
	});

	it('the timed way in gives the time its label says, told again each time the line is pointed at or focused', async () => {
		const { to } = recent();
		const m = await mounted();
		const zone = q(dayOn(m, to), '.add-zone');
		const timed = q(zone, '.add-entry[data-timed="true"]');
		tellTime(zone as unknown as Element, '07:05');
		assert.deepEqual([timed.textContent, timed.getAttribute('aria-label')], ['07:05', say('journal.view.day.addTimed', { time: '07:05' })]);
		fire(timed, 'click');
		assert.equal(q(q(m.root, '.entry-draft'), '.time').textContent, '07:05');
		await done(m);
		// 99:99 is no time of day, so whatever the clock says now, the label has been told again once it differs.
		for (const told of ['pointerover', 'focusin']) {
			tellTime(zone as unknown as Element, '99:99');
			fire(timed, told);
			assert.match(timed.textContent, TIME, told);
			assert.notEqual(timed.textContent, '99:99', told);
		}
		m.view.unmount();
	});
});

describe('an entry between two others (GM, 2026-12-15)', () => {
	before(() => installDom());
	const TEXTS = ['## 08:00 · Walk', 'Cold.', '## Notes', 'Some.', '## 21:00', 'Late.'];

	it('the plus on an entry adds one with no time in front of it, drawn where it will land: one edit, and one Undo takes it back', async () => {
		const { from } = recent();
		const before = fileOf(from, ...TEXTS);
		const m = await mounted((h) => h.files.set(from, before));
		const [, notes, late] = heads(m, from);
		assert.deepEqual([notes, late].map((h) => q(h, '.entry-insert').getAttribute('aria-label')),
			[say('journal.view.add.before', { entry: 'Notes' }), say('journal.view.add.before', { entry: '21:00' })]);
		fire(q(late, '.entry-insert'), 'click');
		const draft = q(m.root, '.entry-draft');
		assert.equal(draft.nextElementSibling, late, 'in front of the entry whose plus it was');
		assert.ok(q(draft, '.time').hidden && draft.querySelector('.title') !== null, 'no time: its title holds it');
		write(m, 'Supper', 'Soup.');
		await done(m);
		assert.deepEqual(m.calls.edits.map((e) => e.op), ['range'], 'one edit');
		assert.equal(m.written(from), fileOf(from, ...TEXTS.slice(0, 4), '## Supper', 'Soup.', ...TEXTS.slice(4)));
		assert.deepEqual(heads(m, from).map(textOf), ['## 08:00 · Walk', '## Notes', '## Supper', '## 21:00']);
		assert.equal(toast(m), say('journal.view.saved'));
		assert.equal(textOf(active()), 'Soup.', 'focus lands on what was written');
		fire(q(q(m.root, '.toast'), 'button'), 'click');
		await settle();
		assert.equal(m.written(from), before, 'one Undo puts the day back, to the byte');
		assert.deepEqual(m.calls.edits.map((e) => e.op), ['range', 'range']);
		m.view.unmount();
	});

	it('with a title and no writing it is saved all the same, in its place', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, ...TEXTS)));
		fire(q(heads(m, from)[1]!, '.entry-insert'), 'click');
		write(m, 'Between', null);
		await done(m);
		assert.equal(m.written(from), fileOf(from, ...TEXTS.slice(0, 2), '## Between', ...TEXTS.slice(2)));
		assert.equal(textOf(active()), '## Between');
		m.view.unmount();
	});

	it('given a time, it is saved as any timed entry is: its place is its time’s', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, ...TEXTS)));
		fire(q(heads(m, from)[1]!, '.entry-insert'), 'click');
		fire(q(m.root, '[data-act="addtime"]'), 'click');
		q(q(m.root, '.entry-draft'), '.time').replaceChildren('12:30');
		write(m, null, 'Lunch.');
		await done(m);
		assert.deepEqual(m.calls.edits, [{ op: 'entry', date: from, time: '12:30', title: null, text: 'Lunch.' }]);
		assert.deepEqual(heads(m, from).map(textOf), ['## 08:00 · Walk', '## Notes', '## 12:30', '## 21:00']);
		m.view.unmount();
	});

	it('when the page has moved under it, the refusal says so in the page’s own words, and saving again lands in the place as it now is', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, ...TEXTS)));
		fire(q(heads(m, from)[2]!, '.entry-insert'), 'click');
		write(m, 'Supper', 'Soup.');
		// Someone else adds an entry above, and no event has reached the page yet: every place below has moved.
		m.files.set(from, fileOf(from, '## 06:00', 'Early.', ...TEXTS));
		await done(m);
		assert.deepEqual(m.calls.notes, [[say('journal.view.clash.around'), 'error']]);
		assert.ok(q(m.root, '.entry-draft') !== null, 'the words stay');
		await done(m);
		assert.equal(m.written(from), fileOf(from, '## 06:00', 'Early.', ...TEXTS.slice(0, 4), '## Supper', 'Soup.', ...TEXTS.slice(4)));
		assert.equal(m.root.querySelector('.entry-draft'), null);
		m.view.unmount();
	});
});

describe('a time for an entry that has none (GM, 2026-12-15)', () => {
	before(() => installDom());

	it('+ time opens the entry’s heading with the time now in its place, ready to be typed over; saved, the entry has its time and no handle', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, '## Notes', 'Some.', '## 21:00 · Late', 'Bed.')));
		const [notes, late] = heads(m, from);
		assert.equal(q(notes, '.add-time').textContent, say('journal.view.add.time'));
		assert.equal(q(notes, '.add-time').getAttribute('aria-label'), say('journal.view.add.timeLabel', { entry: 'Notes' }));
		assert.ok(notes!.querySelector('.drag-handle') !== null);
		assert.equal(late!.querySelector('.add-time'), null, 'an entry with a time is offered none');
		const { start, end } = m.dayOf(from).blocks[1]!;
		fire(q(notes, '.add-time'), 'click');
		const time = q(notes, '.time');
		assert.ok(notes!.classList.contains('editing') && !time.hidden && !notes!.classList.contains('no-time'));
		assert.match(time.textContent, TIME);
		assert.equal(time.getAttribute('contenteditable'), 'true', 'a field, as any time open for writing is');
		assert.equal(active(), time, 'and the caret is in it');
		time.replaceChildren('06:15');
		await done(m);
		assert.deepEqual(m.calls.edits, [{ op: 'replace', date: from, start, end, before: '## Notes', after: '## 06:15 · Notes' }]);
		const timed = heads(m, from).find((h) => textOf(h) === '## 06:15 · Notes')!;
		assert.ok(timed.querySelector('.drag-handle') === null && timed.querySelector('.add-time') === null, 'its place is its time now');
		m.view.unmount();
	});

	it('the bar’s Add time, on a heading already open, shows the time as a field with the caret in it, and what is typed there is saved', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, '## Notes', 'Some.')));
		const [notes] = heads(m, from);
		const { start, end } = m.dayOf(from).blocks[1]!;
		fire(notes!, 'keydown', { key: 'Enter' });
		const time = q(notes, '.time');
		assert.ok(notes!.classList.contains('editing') && time.hidden && time.getAttribute('contenteditable') !== 'true', 'open, its time’s place hidden');
		fire(q(m.root, '[data-act="addtime"]'), 'click');
		assert.ok(!time.hidden && !notes!.classList.contains('no-time'));
		assert.match(time.textContent, TIME);
		assert.equal(time.getAttribute('contenteditable'), 'true', 'a field, as any time open for writing is');
		assert.equal(active(), time, 'and the caret is in it');
		// A key in it is heard once: Enter goes on to the title, and saves nothing by itself.
		fire(time, 'keydown', { key: 'Enter' });
		assert.equal(active(), q(notes, '.title'));
		assert.deepEqual(m.calls.edits, []);
		time.replaceChildren('07:45');
		await done(m);
		assert.deepEqual(m.calls.edits, [{ op: 'replace', date: from, start, end, before: '## Notes', after: '## 07:45 · Notes' }]);
		assert.equal(m.root.querySelector('[contenteditable="true"]'), null, 'closed, no field is left behind');
		m.view.unmount();
	});
});

describe('nothing empty is left behind (GM, 2026-12-15)', () => {
	before(() => installDom());
	const { to } = recent();
	const [day, older] = [addDays(to, -1), addDays(to, -3)];
	/** Each way to start a new entry or page, as the control pressed for it. */
	const WAYS: [string, (m: Mounted) => FakeElement][] = [
		['Entry, on the line under a day', (m) => q(dayOn(m, day), '.add-zone > .add-entry[data-timed="false"]')],
		['the entry timed now, on the line under a day', (m) => q(dayOn(m, day), '.add-zone > .add-entry[data-timed="true"]')],
		['the plus between two entries', (m) => q(heads(m, day)[1]!, '.entry-insert')],
		['Add a page, at the end of the line', (m) => q(dayOn(m, day), '.gap-add')],
		['Start today’s page, on a day with no page', (m) => q(q(dayOn(m, to), 'header'), '.add-entry')],
	];
	const LEAVES: [string, (m: Mounted) => void][] = [
		['Esc', () => void fire(active(), 'keydown', { key: 'Escape' })],
		['Done', (m) => void fire(q(m.root, '[data-act="done"]'), 'click')],
		['focus leaving it', (m) => void fire(q(m.root, '.entry-draft'), 'focusout', { relatedTarget: null })],
	];

	for (const [way, control] of WAYS) {
		it(`${way}: left with no words, it goes away by Esc, by Done and when focus leaves it, and nothing is saved`, async () => {
			for (const [leave, go] of LEAVES) {
				const m = await mounted((h) => {
					h.files.set(day, fileOf(day, '## 08:00 · Walk', 'Cold.', '## Notes', 'Some.'));
					h.files.set(older, fileOf(older, '## 08:00', 'Then.'));
				});
				const days = () => all(m.root, '.day').map((d) => d.getAttribute('data-date'));
				const [shown, files] = [days(), new Map(m.files)];
				fire(control(m), 'click');
				await settle();
				assert.equal(m.root.querySelectorAll('.entry-draft').length, 1, `${leave}: a new entry is open`);
				go(m);
				await settle();
				assert.equal(m.root.querySelector('.entry-draft'), null, `${leave}: the entry is gone`);
				assert.equal(m.root.querySelector('.day.drafting'), null, `${leave}: its day is as it was`);
				assert.deepEqual(days(), shown, `${leave}: no page is left on the journal`);
				assert.deepEqual([m.calls.edits, new Map(m.files)], [[], files], `${leave}: nothing was saved`);
				m.view.unmount();
			}
		});
	}

	for (const [way, control] of WAYS) {
		it(`${way}: Esc on it with no words leaves focus on a control of a day that remains`, async () => {
			const m = await mounted((h) => {
				h.files.set(day, fileOf(day, '## 08:00 · Walk', 'Cold.', '## Notes', 'Some.'));
				h.files.set(older, fileOf(older, '## 08:00', 'Then.'));
			});
			fire(control(m), 'click');
			await settle();
			fire(active(), 'keydown', { key: 'Escape' });
			await settle();
			assert.ok(m.root.contains(active() as unknown as Node), 'focus is on the page, not on a node taken off it');
			assert.notEqual(active(), m.root);
			m.view.unmount();
		});
	}

	it('left by the keys, focus goes back to the writing just above, or to the day’s way to start: a keyboard keeps its place; focus that went elsewhere stays there', async () => {
		const m = await mounted((h) => h.files.set(day, fileOf(day, '## 08:00 · Walk', 'Cold.', '## Notes', 'Some.')));
		fire(q(heads(m, day)[1]!, '.entry-insert'), 'click');
		fire(active(), 'keydown', { key: 'Escape' });
		assert.equal(textOf(active()), 'Cold.');
		fire(q(q(dayOn(m, to), 'header'), '.add-entry'), 'click');
		fire(active(), 'keydown', { key: 'Escape' });
		assert.equal(active(), q(q(dayOn(m, to), 'header'), '.add-entry'));
		// The person presses something else on the page: focus is already there when the entry closes.
		fire(q(heads(m, day)[1]!, '.entry-insert'), 'click');
		const elsewhere = q(m.root, '.views');
		elsewhere.focus();
		fire(q(m.root, '.entry-draft'), 'focusout', { relatedTarget: elsewhere });
		await settle();
		assert.equal(m.root.querySelector('.entry-draft'), null);
		assert.equal(active(), elsewhere);
		m.view.unmount();
	});
});

describe('Add to chat, on an entry and by a date (GM, 2026-12-15)', () => {
	before(() => installDom());

	it('an entry’s mark stages the entry as one chip, named by its id, and resolve answers it with the whole entry; an entry with no writing is its heading', async (t) => {
		const { from } = recent();
		const text = fileOf(from, '## 21:30 · Walk', 'To the river.', '- a\n- b', '## Alone');
		const m = await mounted((h) => h.files.set(from, text));
		const [walk, alone] = heads(m, from);
		const [walkId, aloneId] = entriesOf(text).map((e) => e.id);
		assert.equal(q(walk, '.to-chat').getAttribute('aria-label'), say('journal.view.chat.entry', { entry: 'Walk' }));
		fire(q(walk, '.to-chat'), 'click');
		await settle();
		assert.deepEqual(m.calls.chips, [{ plugin: 'journal', kind: 'entry', ref: { date: from, entry: walkId }, label: `${shortDate(from)} · 21:30 · Walk`, detail: 'To the river.' }]);
		// The engine's own resolve, over the same day as a file.
		const { dir, done: clear } = scratch(true);
		t.after(clear);
		fs.mkdirSync(path.dirname(path.join(dir, dayPath(from))), { recursive: true });
		fs.writeFileSync(path.join(dir, dayPath(from)), text);
		const resolve = createResolve(dir, () => {});
		const where = (entry: string) => word('journal.chip.where-block', { title: dateTitle(from), entry });
		assert.deepEqual(resolve('entry', m.calls.chips[0]!.ref), { where: where('21:30 · Walk'), text: '## 21:30 · Walk\n\nTo the river.\n\n- a\n- b' });
		fire(q(alone, '.to-chat'), 'click');
		await settle();
		assert.deepEqual(m.calls.chips[1], { plugin: 'journal', kind: 'entry', ref: { date: from, entry: aloneId }, label: `${shortDate(from)} · Alone`, detail: 'Alone' });
		assert.deepEqual(resolve('entry', m.calls.chips[1]!.ref), { where: where('Alone'), text: '## Alone' });
		for (const chip of m.calls.chips) {
			assert.ok(chip.kind.length <= CHIP_LIMITS.kindChars && chip.label.length <= CHIP_LIMITS.labelChars && chip.detail.length <= CHIP_LIMITS.detailChars);
			assert.ok(JSON.stringify(chip.ref).length <= CHIP_LIMITS.refChars);
			assert.ok(manifestOf('0.0.0').chips.some((c) => c.kind === chip.kind), 'a kind the manifest declares');
		}
		m.view.unmount();
	});

	it('writing open on the page is saved before its entry is staged, and the chip names the entry by the id the file then holds', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, '## 21:30 · Walk', 'To the river.')));
		const block = q(m.root, '.block[data-kind="paragraph"]');
		fire(block, 'click');
		q(block, 'p').replaceChildren('To the sea.');
		fire(q(heads(m, from)[0]!, '.to-chat'), 'click');
		await settle();
		assert.deepEqual(m.calls.edits.map((e) => e.op), ['replace']);
		assert.equal(m.written(from), fileOf(from, '## 21:30 · Walk', 'To the sea.'));
		assert.deepEqual(m.calls.chips.map((c) => [c.kind, c.ref, c.detail]), [['entry', { date: from, entry: entriesOf(m.files.get(from)!)[0]!.id }, 'To the sea.']]);
		m.view.unmount();
	});

	it('an entry of many blocks is still one chip; one longer than resolve takes is said, and none of it is staged', async () => {
		const { from, to } = recent();
		const many = Array.from({ length: CHIP_LIMITS.perMessage + 1 }, (_, i) => `Paragraph ${i}.`);
		const m = await mounted((h) => {
			h.files.set(from, fileOf(from, '## 08:00', ...many));
			h.files.set(to, fileOf(to, '## 08:00', 'x'.repeat(CHIP_TEXT_CHARS)));
		});
		fire(q(heads(m, from)[0]!, '.to-chat'), 'click');
		await settle();
		assert.deepEqual([m.calls.chips.map((c) => c.kind), m.calls.notes], [['entry'], []]);
		fire(q(heads(m, to)[0]!, '.to-chat'), 'click');
		await settle();
		assert.deepEqual([m.calls.chips.length, m.calls.notes], [1, [[say('journal.view.chip.tooMuch'), 'info']]]);
		m.view.unmount();
	});

	it('a page sent no entry id stages the entry as the block chips of its writing, in order, or its heading alone; more than one message resolves is said', async () => {
		const { from, to } = recent();
		const many = Array.from({ length: CHIP_LIMITS.perMessage + 1 }, (_, i) => `Paragraph ${i}.`);
		const m = await mounted((h) => {
			h.knobs.ids = false;
			h.files.set(from, fileOf(from, '## 21:30 · Walk', 'To the river.', '- a\n- b', '## Alone'));
			h.files.set(to, fileOf(to, '## 08:00', ...many));
		});
		const [walk, alone] = heads(m, from);
		fire(q(walk, '.to-chat'), 'click');
		fire(q(alone, '.to-chat'), 'click');
		await settle();
		const label = `${shortDate(from)} · 21:30 · Walk`;
		const keys = m.dayOf(from).blocks.slice(2).map((b) => b.key);
		assert.deepEqual(m.calls.chips.map((c) => [c.kind, c.ref, c.label, c.detail]), [
			['block', { date: from, key: keys[0] }, label, 'To the river.'], ['block', { date: from, key: keys[1] }, label, snippet('- a\n- b')],
			['block', { date: from, key: keys[2] }, `${shortDate(from)} · Alone`, 'Alone'],
		]);
		fire(q(heads(m, to)[0]!, '.to-chat'), 'click');
		await settle();
		assert.deepEqual([m.calls.chips.length, m.calls.notes], [3, [[say('journal.view.chip.tooMuch'), 'info']]]);
		m.view.unmount();
	});

	it('the mark by a day’s date stages that day as one days chip, named for the day; a day too long to send is said', async () => {
		const { from, to } = recent();
		const m = await mounted((h) => {
			h.files.set(from, fileOf(from, '## 08:00', 'Morning.'));
			h.files.set(to, fileOf(to, '## 08:00', 'x'.repeat(CHIP_TEXT_CHARS)));
		});
		const mark = (date: string) => q(q(dayOn(m, date), '.day-marks'), '.to-chat');
		assert.equal(mark(from).getAttribute('aria-label'), say('journal.view.chat.day', { date: dateTitle(from) }));
		fire(mark(from), 'click');
		await settle();
		assert.deepEqual(m.calls.chips, [{ plugin: 'journal', kind: 'days', ref: { from, to: from }, label: shortDate(from), detail: say('journal.view.chip.day') }]);
		fire(mark(to), 'click');
		await settle();
		assert.equal(m.calls.chips.length, 1);
		assert.deepEqual(m.calls.notes, [[say('journal.view.chip.tooMuch'), 'info']]);
		m.view.unmount();
	});

	it('the marks are offered only where the host’s chat can take a chip: the root says so, and says nothing once unmounted', async () => {
		const m = await mounted();
		assert.ok(m.root.hasAttribute('data-chat'));
		m.view.unmount();
		assert.ok(!m.root.hasAttribute('data-chat'));
		const none = await mounted((h) => void ((h.host as { chat: unknown }).chat = { ...h.host.chat, add: undefined }));
		assert.ok(!none.root.hasAttribute('data-chat'));
		none.view.unmount();
	});
});

describe('reaching the controls: a pointer, a finger, the keys (GM, 2026-12-15)', () => {
	before(() => installDom());
	const { to } = recent();
	const [a, b] = [addDays(to, -1), addDays(to, -2)];
	const two = (h: { files: Map<string, string> }) => { for (const d of [a, b]) h.files.set(d, fileOf(d, '## 08:00 · Walk', 'Cold.', '## Notes', 'Some.')); };
	const revealed = (m: Mounted) => all(m.root, '.day.revealed').map((d) => d.getAttribute('data-date'));

	it('a press on the line under a day shows that day’s controls where nothing hovers, as a press on its date does; again puts them away; one day at a time', async () => {
		const m = await mounted(two);
		const zone = (date: string) => q(dayOn(m, date), '.add-zone');
		fire(zone(a), 'click');
		assert.deepEqual(revealed(m), [a]);
		fire(q(dayOn(m, b), 'header'), 'click');
		assert.deepEqual(revealed(m), [b]);
		fire(zone(b), 'click');
		assert.deepEqual(revealed(m), []);
		// Once one of them is used to start an entry, they are put away again.
		fire(zone(a), 'click');
		fire(q(zone(a), '.add-entry'), 'click');
		assert.deepEqual(revealed(m), []);
		assert.ok(q(dayOn(m, a), '.entry-draft') !== null);
		m.view.unmount();
	});

	it('pointing at any block of an entry marks its heading, so its marks show while the pointer is anywhere on the entry', async () => {
		const m = await mounted(two);
		const pointed = () => all(m.root, '.pointed').map(textOf);
		const [walk, cold, notes] = all(dayOn(m, a), '.block');
		fire(cold!, 'pointerover');
		assert.deepEqual(pointed(), [textOf(walk!)]);
		fire(notes!, 'pointerover');
		assert.deepEqual(pointed(), ['## Notes']);
		fire(q(m.root, '.sheet'), 'pointerleave');
		assert.deepEqual(pointed(), []);
		m.view.unmount();
	});

	it('every control of the line, on an entry and by a date is a button with a spoken name, every placeholder filled', async () => {
		const m = await mounted((h) => (two(h), h.files.set(addDays(to, -5), fileOf(addDays(to, -5), '## 08:00', 'Then.'))));
		const controls = all(m.root, '.add-zone > button, .entry-head > button, .day-marks > button, .day > header > button');
		assert.deepEqual([...new Set(controls.map((c) => c.className))].sort(),
			['add-entry', 'add-time', 'day-remove', 'drag-handle', 'entry-insert', 'entry-open', 'gap-add', 'to-chat']);
		for (const c of controls) {
			assert.deepEqual([c.tagName, c.getAttribute('type')], ['BUTTON', 'button'], c.className);
			const name = c.getAttribute('aria-label') ?? c.textContent;
			assert.ok(name.trim() !== '' && !/[{}]/.test(name), `${c.className}: ${name}`);
		}
		m.view.unmount();
	});
});

describe('how the controls show (a stylesheet check, read from the source: no browser lays it out here)', () => {
	const CSS = withoutComments(readStylesheet());
	const MARKS = '.entry-head > :is(.to-chat, .add-time, .entry-insert)';
	/** Every rule written for where nothing can hover, from each such block of the sheet. */
	const noHover = [...CSS.matchAll(/@media \(hover: none\)/g)].map((m) => inside(CSS, m.index)).join('\n');
	const px = (v: string | undefined) => Number(/^(-?[\d.]+)px$/.exec(v ?? '')?.[1] ?? NaN);

	it('the line under a day takes no room and sits on the line; at rest only its first control shows, the rest once it is pointed at or focused into', () => {
		const zone = valuesOf(CSS, '.add-zone', 'position').concat(valuesOf(CSS, '.add-zone', 'bottom'), valuesOf(CSS, '.add-zone', 'transform'));
		assert.deepEqual(zone, ['absolute', '0', 'translateY(50%)']);
		assert.deepEqual(valuesOf(CSS, '.add-zone', '--journal-add-on'), ['0']);
		assert.deepEqual(valuesOf(CSS, '.add-zone:is(:hover, :focus-within)', '--journal-add-on'), ['1']);
		assert.deepEqual(valuesOf(CSS, '.add-zone > button', 'opacity'), ['var(--journal-add-on)']);
		assert.deepEqual(valuesOf(CSS, '.add-zone .add-label', 'opacity'), ['var(--journal-add-on)']);
		assert.deepEqual(valuesOf(CSS, '.add-zone > button:first-child', 'opacity'), ['1']);
	});

	it('an entry’s marks are unseen until its heading is pointed (or the day, for the plus between entries), full when pointed at or focused themselves, with the page’s focus ring; none stands over a day’s first entry', () => {
		assert.deepEqual(valuesOf(CSS, MARKS, 'opacity'), ['var(--journal-mark, 0)']);
		assert.deepEqual(valuesOf(CSS, '.entry-head.pointed > :is(.to-chat, .add-time)', '--journal-mark'), ['var(--journal-hint)']);
		assert.deepEqual(valuesOf(CSS, '.day:hover .entry-insert', '--journal-mark'), ['var(--journal-faint)']);
		assert.deepEqual(valuesOf(CSS, `${MARKS}:is(:hover, :focus-visible)`, 'opacity'), ['1']);
		assert.deepEqual(valuesOf(CSS, `${MARKS}:focus-visible`, 'outline'), ['2px solid var(--journal-ring)']);
		assert.deepEqual(valuesOf(CSS, '.entries > .entry-head:first-child > .entry-insert', 'display'), ['none']);
		assert.deepEqual(valuesOf(CSS, '.entry-head > .entry-insert', 'position'), ['absolute'], 'it takes no room in the heading');
	});

	it('Add to chat is not drawn on a root that does not say the host’s chat can take a chip', () => {
		assert.deepEqual(valuesOf(CSS, '&:not([data-chat]) .to-chat', 'display'), ['none']);
	});

	it('Delete’s bin covers nothing: under 808px, while an entry’s heading or its first block is written in, Add to chat goes under the bin and what ended the line moves into its room, which is kept where the host has no chat', () => {
		const corner = inside(CSS, CSS.indexOf('@container journal (max-width: 807px)'));
		assert.match(corner, /\.entry-head:is\(\.editing, :has\(\+ \.block\.editing\)\) > \.to-chat \{ order: 9; visibility: hidden; \}/);
		assert.deepEqual(valuesOf(corner, '.entry-draft .time', 'margin-right'), ['calc(var(--journal-bin) - 4px)']);
		assert.deepEqual(valuesOf(CSS, '&:not([data-chat]) .entry-head > .to-chat', 'visibility'), ['hidden']);
	});

	it('in the running journal the month line stays at the top on the page’s ground, and a day brought to the top stops under it; in Day it scrolls', () => {
		const line = ".sheet[data-view='journal'] > .month-line";
		assert.deepEqual([valuesOf(CSS, line, 'position'), valuesOf(CSS, line, 'background')], [['sticky'], ['var(--journal-page)']]);
		assert.deepEqual(valuesOf(CSS, ".paper:has(> .sheet[data-view='journal'])", 'scroll-padding-top'), ['var(--journal-month-h)']);
		assert.deepEqual(valuesOf(CSS, '.month-line', 'position'), []);
	});

	it('where nothing hovers, a day’s controls show on the day revealed, or under a keyboard’s focus, and take no press until then', () => {
		const hidden = '.day:not(.revealed) > .add-zone:not(:focus-within)';
		assert.deepEqual(valuesOf(noHover, hidden, '--journal-add-on'), ['0']);
		assert.deepEqual(valuesOf(noHover, `${hidden} > button`, 'pointer-events'), ['none']);
		assert.deepEqual(valuesOf(noHover, '.day.revealed > .add-zone', '--journal-add-on'), ['1']);
		assert.deepEqual(valuesOf(noHover, `${MARKS}:not(:focus-visible)`, 'pointer-events'), ['none']);
		assert.deepEqual(valuesOf(noHover, `.day.revealed ${MARKS}`, 'pointer-events'), ['auto']);
		assert.deepEqual(valuesOf(noHover, '.day.revealed > header .day-marks > button', 'pointer-events'), ['auto']);
	});

	it('the handle to move an entry sits wholly inside the room between the date and the writing, as the plus between entries does; the lifted copy is set in the face chosen', () => {
		const gap = px(/--journal-rail-gap:\s*([^;]+);/.exec(CSS)?.[1]);
		for (const selector of ['.drag-handle', '.entry-head > .entry-insert']) {
			const [left, width] = [px(valuesOf(CSS, selector, 'left')[0]), px(valuesOf(CSS, selector, 'width')[0])];
			assert.ok(left < 0 && -left <= gap && left + width <= 0, `${selector}: from ${left}px, ${width}px wide, in a room of ${gap}px`);
		}
		assert.match(valuesOf(CSS, '.drag-ghost', 'font')[0] ?? '', /var\(--journal-face\)$/);
	});
});
