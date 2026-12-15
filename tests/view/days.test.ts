// Days as elements, patched by key: what stays is the same element in the same place, so the page never jumps.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { installDom } from './fake-dom.ts';
import type { Block, Day } from '../../src/view/wire.ts';
import { blockElement, daySection, openEntry, patchDay } from '../../src/view/days.ts';
import type { BlockNode } from '../../src/view/session.ts';

const HINT = 'hint-a';

/** A day from its block texts, laid out the way the engine lays out a file: blocks a blank line apart. The first text
 *  is its date line, `# <title>`, as the engine's title and the file's first line always agree. */
function dayOf(date: string, texts: string[], problems: string[] = []): Day {
	let at = 0;
	const blocks: Block[] = texts.map((text) => {
		const b = { start: at, end: at + text.length, text, key: `k:${text}` };
		at = b.end + 2;
		return b;
	});
	return { date, title: texts[0]!.replace(/^# /, ''), exists: true, version: null, blocks, problems };
}

const keysOf = (section: Element) => [...section.querySelector('.entries')!.children].map((n) => (n as BlockNode).dataset.key);

describe('days as elements', () => {
	before(() => installDom());

	it('draws an entry heading with its time and title, and a body block with its kind', () => {
		const head = blockElement('2026-10-01', { start: 0, end: 20, text: '## 21:30 · Evening', key: 'h' }, HINT);
		assert.ok(head.classList.contains('entry-head') && head.classList.contains('has-title'));
		assert.equal(head.querySelector('.time')!.textContent, '21:30');
		assert.equal(head.querySelector('.title')!.textContent, 'Evening');
		const body = blockElement('2026-10-01', { start: 22, end: 30, text: '- a\n- b', key: 'b' }, HINT);
		assert.equal(body.dataset.kind, 'list');
		assert.equal(body._text, '- a\n- b');
		assert.equal(body.getAttribute('aria-describedby'), HINT);
	});

	it('draws a missing day as a gap with a way to start it', () => {
		const s = daySection({ date: '2026-10-03', title: 'Saturday', exists: false, version: null, blocks: [], problems: [] }, HINT);
		assert.ok(s.classList.contains('gap'));
		assert.equal(s.querySelector('.add-entry')!.textContent, 'Start this page');
	});

	it('a patch keeps unchanged blocks as the same elements and marks only new ones fresh', () => {
		const date = '2026-10-01';
		const first = dayOf(date, ['# Thursday 1 October 2026', '## 08:00', 'Morning.', 'Coffee.']);
		const section = daySection(first, HINT);
		const before = new Map([...section.querySelectorAll('.block')].map((n) => [(n as BlockNode).dataset.key, n]));
		const next = dayOf(date, ['# Thursday 1 October 2026', '## 08:00', 'Morning rewritten.', 'Coffee.']);
		const stats = patchDay(next, section, true, HINT);
		assert.deepEqual(stats, { date, kept: 2, added: 1, removed: 1, moved: 0 });
		assert.deepEqual(keysOf(section), next.blocks.slice(1).map((b) => b.key));
		assert.equal(section.querySelector('.block[data-key="k:Coffee."]'), before.get('k:Coffee.'));
		assert.equal((section.querySelector('.block[data-key="k:Coffee."]') as BlockNode).dataset.start, String(next.blocks[3]!.start));
		assert.ok(section.querySelector('.block[data-key="k:Morning rewritten."]')!.classList.contains('fresh'));
		assert.ok(!section.querySelector('.block[data-key="k:Coffee."]')!.classList.contains('fresh'));
	});

	it('the person’s own save is not marked fresh', () => {
		const date = '2026-10-01';
		const section = daySection(dayOf(date, ['# D', '## 08:00']), HINT);
		patchDay(dayOf(date, ['# D', '## 08:00', 'New.']), section, false, HINT);
		assert.ok(!section.querySelector('.block[data-key="k:New."]')!.classList.contains('fresh'));
	});

	it('a draft stays where it was put through a patch', () => {
		const date = '2026-10-01';
		const section = daySection(dayOf(date, ['# D', '## 08:00', 'One.']), HINT);
		const entries = section.querySelector('.entries')!;
		const draft = document.createElement('div');
		draft.className = 'block draft';
		entries.querySelector('.block[data-key="k:## 08:00"]')!.after(draft);
		patchDay(dayOf(date, ['# D', '## 08:00', 'One.', 'Two.']), section, true, HINT);
		const order = [...entries.children].map((n) => (n.classList.contains('draft') ? 'draft' : (n as BlockNode).dataset.key));
		assert.deepEqual(order, ['k:## 08:00', 'draft', 'k:One.', 'k:Two.']);
	});

	it('a day that comes into being replaces its gap', () => {
		const date = '2026-10-03';
		const page = document.createElement('article');
		const gap = daySection({ date, title: 'Saturday', exists: false, version: null, blocks: [], problems: [] }, HINT);
		page.append(gap);
		assert.deepEqual(patchDay(dayOf(date, ['# D', '## 09:00']), gap, true, HINT), { date, replacedDay: true });
		assert.ok(!page.querySelector('.day')!.classList.contains('gap'));
		assert.equal(patchDay(dayOf(date, ['# D']), null, true, HINT), null);
	});

	it('a day that breaks the rules is drawn as it is, read only, with its problems over it', () => {
		const date = '2026-10-01';
		const problems = ['The first line should be the date.'];
		const section = daySection(dayOf(date, ['## 08:00', '- [ ] water the plants'], problems), HINT);
		assert.ok(section.classList.contains('broken'));
		assert.deepEqual([...section.querySelector('.problems')!.querySelectorAll('li')].map((li) => li.textContent), problems);
		// Every block is drawn, the first too, since it is not the date line; none takes focus or ticks.
		assert.deepEqual(keysOf(section), ['k:## 08:00', 'k:- [ ] water the plants']);
		assert.ok([...section.querySelectorAll('.block')].every((n) => !n.hasAttribute('tabindex') && !n.hasAttribute('aria-describedby')));
		assert.equal((section.querySelector('input.todo') as HTMLInputElement).disabled, true);
		assert.equal(section.querySelector('.add-entry'), null);
	});

	it('a day that starts or stops breaking the rules is drawn anew', () => {
		const date = '2026-10-01';
		const page = document.createElement('article');
		const good = daySection(dayOf(date, ['# D', '## 08:00']), HINT);
		page.append(good);
		assert.deepEqual(patchDay(dayOf(date, ['# D', '## 8:00'], ['bad heading']), good, true, HINT), { date, replacedDay: true });
		const broken = page.querySelector('.day')!;
		assert.ok(broken.classList.contains('broken'));
		assert.deepEqual(patchDay(dayOf(date, ['# D', '## 08:00']), broken, true, HINT), { date, replacedDay: true });
		assert.ok(!page.querySelector('.day')!.classList.contains('broken'));
	});

	it('a day with no page, patched while it still has none, stays as it is', () => {
		const date = '2026-10-03';
		const gap = daySection({ date, title: 'Saturday', exists: false, version: null, blocks: [], problems: [] }, HINT);
		const none = { date, title: 'Saturday', exists: false, version: null, blocks: [], problems: [] };
		assert.deepEqual(patchDay(none, gap, true, HINT), { date, kept: 0, added: 0, removed: 0, moved: 0 });
		assert.ok(gap.classList.contains('gap'));
	});

	it('a page left with only its date line shows as a day with no page, with the way to start it (GM, 2026-11-19)', () => {
		const section = daySection(dayOf('2026-10-01', ['# D']), HINT);
		assert.ok(section.classList.contains('gap'));
		assert.ok(section.querySelector('.add-entry') !== null);
		assert.equal(section.querySelector('.day-remove'), null, 'nothing to remove');
	});
});

describe('adding entries (GM, 2026-11-19)', () => {
	before(installDom);

	it('Add an entry comes back once a new entry is saved: the day is no longer drafting', () => {
		const date = '2026-10-01';
		const section = daySection(dayOf(date, ['# D', '## 08:00', 'One.']), HINT);
		const draft = document.createElement('div');
		draft.className = 'block draft entry-draft';
		section.querySelector('.entries')!.append(draft);
		section.classList.add('drafting');
		patchDay(dayOf(date, ['# D', '## 08:00', 'One.']), section, false, HINT);
		assert.ok(section.classList.contains('drafting'), 'still writing');
		draft.remove();
		patchDay(dayOf(date, ['# D', '## 08:00', 'One.', '## 09:00', 'Two.']), section, false, HINT);
		assert.ok(!section.classList.contains('drafting'));
	});

	it('a day with writing offers to remove it; one emptied becomes a day with no page', () => {
		const date = '2026-10-01';
		const section = daySection(dayOf(date, ['# D', '## 08:00', 'One.']), HINT);
		assert.ok(section.querySelector('.day-remove') !== null);
		const parent = document.createElement('div');
		parent.append(section);
		patchDay(dayOf(date, ['# D']), section, false, HINT);
		assert.ok(parent.firstElementChild!.classList.contains('gap'));
	});
});

describe('the drag handle (GM, 2026-11-19)', () => {
	before(installDom);

	it('only an entry with no time has one: a timed entry keeps its place by its time', () => {
		const section = daySection(dayOf('2026-10-01', ['# D', '## 08:00 · Timed', 'One.', '## Untimed', 'Two.']), HINT);
		const heads = [...section.querySelectorAll('.entry-head')];
		assert.deepEqual(heads.map((h) => h.querySelector('.drag-handle') !== null), [false, true]);
	});
});

describe('a day’s date (GM, 2026-12-15)', () => {
	before(installDom);

	it('is drawn both ways, in the margin and as one line, and named in full for a reader of the page', () => {
		const s = daySection(dayOf('2026-12-05', ['# Saturday 5 December 2026', '## 08:00', 'One.']), HINT, '2026-12-15');
		const h2 = s.querySelector('header h2')!;
		assert.equal(h2.getAttribute('aria-label'), 'Saturday 5 December 2026');
		assert.equal(h2.querySelector('.day-rail .day-num')!.textContent, '5');
		assert.equal(h2.querySelector('.day-rail .day-wd')!.textContent, 'Sat');
		assert.equal(h2.querySelector('.day-line')!.textContent, 'Sat 5 Dec');
		// The two drawings are for the eye: a reader hears the heading's name once.
		assert.deepEqual([...h2.children].map((c) => c.getAttribute('aria-hidden')), ['true', 'true']);
		assert.equal(s.querySelector('.today-mark'), null);
	});

	it('today’s weekday reads Today in the margin, Today follows its line, and its name says so', () => {
		const s = daySection(dayOf('2026-12-15', ['# Tuesday 15 December 2026', '## 08:00', 'One.']), HINT, '2026-12-15');
		assert.ok(s.classList.contains('today'));
		assert.equal(s.querySelector('.day-wd')!.textContent, 'Today');
		assert.equal(s.querySelector('.day-line .today-mark')!.textContent, 'Today');
		assert.equal(s.querySelector('h2')!.getAttribute('aria-label'), 'Today, Tuesday 15 December 2026');
	});
});

describe('compact days: which entries are open (GM, 2026-12-15)', () => {
	before(installDom);
	const open = (section: Element) => [...section.querySelectorAll('.block.open')].map((n) => (n as BlockNode).dataset.key);

	it('a first drawing opens nothing; an entry the person’s own change adds is open with its blocks; the bot’s is not', () => {
		const date = '2026-10-01';
		const section = daySection(dayOf(date, ['# D', '## 08:00', 'One.']), HINT);
		assert.deepEqual(open(section), []);
		patchDay(dayOf(date, ['# D', '## 08:00', 'One.', '## 09:00 · Mine', 'Two.']), section, false, HINT);
		assert.deepEqual(open(section), ['k:## 09:00 · Mine', 'k:Two.']);
		patchDay(dayOf(date, ['# D', '## 08:00', 'One.', '## 09:00 · Mine', 'Two.', '## 10:00 · Theirs', 'Three.']), section, true, HINT);
		assert.deepEqual(open(section), ['k:## 09:00 · Mine', 'k:Two.']);
		assert.ok(section.querySelector('.block[data-key="k:Three."]')!.classList.contains('fresh'));
	});

	it('openEntry opens a closed entry from any of its blocks, once; a block that joins an open entry is open', () => {
		const date = '2026-10-01';
		const texts = ['# D', '## 08:00 · A', 'One.', 'Two.', '## 09:00 · B', 'Three.'];
		const section = daySection(dayOf(date, texts), HINT);
		const two = section.querySelector('.block[data-key="k:Two."]') as BlockNode;
		assert.equal(openEntry(two), true);
		assert.deepEqual(open(section), ['k:## 08:00 · A', 'k:One.', 'k:Two.']);
		assert.equal(openEntry(two), false, 'already open: the press is to write');
		patchDay(dayOf(date, [...texts.slice(0, 4), 'More.', ...texts.slice(4)]), section, true, HINT);
		assert.deepEqual(open(section), ['k:## 08:00 · A', 'k:One.', 'k:Two.', 'k:More.']);
	});

	it('a page the person’s own change brings is drawn with its entries open; one the bot brings is not', () => {
		const date = '2026-10-03';
		const none = { date, title: 'Saturday', exists: false, version: null, blocks: [], problems: [] };
		for (const [fresh, opened] of [[false, ['k:## 09:00', 'k:One.']], [true, []]] as const) {
			const page = document.createElement('article');
			page.append(daySection(none, HINT));
			patchDay(dayOf(date, ['# D', '## 09:00', 'One.']), page.querySelector('.day'), fresh, HINT);
			assert.deepEqual(open(page.querySelector('.day')!), opened, `fresh ${fresh}`);
		}
	});
});
