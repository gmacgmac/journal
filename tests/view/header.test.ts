// The app's header (FE_05; nclite `docs/plugins.md` § Panes): where the host gives `header`, the Journal's controls are a
// list the app draws, set again on every change of place, with the Journal's options in the app's cog and Add to chat off
// (D10); each panel is filled in the element the app hands over. Without it, the Journal's own toolbar, as before. How the
// app draws and fits the list needs the app: the dev page's stand-in header and nclite's own checks.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { addDays, localToday } from '../../src/format/index.ts';
import { HEADER_LIMITS, HEADER_OPTIONS_ID, type HeaderItem } from '../../src/vendor/plugin-host/plugin-host.ts';
import { dayMonth } from '../../src/view/dates.ts';
import { headerSpecOf } from '../../src/view/header.ts';
import { say } from '../../src/view/words.ts';
import { fire, installDom, settle, type FakeElement } from './fake-dom.ts';
import { fakeHeader, fileOf, mounted, pickDay, recent } from './fake-host.ts';

const TODAY = '2026-12-16';
const q = (root: HTMLElement, sel: string) => root.querySelector(sel) as unknown as FakeElement;
const dates = (root: HTMLElement) => [...root.querySelectorAll('.day')].map((d) => d.getAttribute('data-date'));
const ids = (items: readonly HeaderItem[]) => items.map((i) => `${i.kind} ${i.id}`);

describe('the header’s list, from the place', () => {
	it('in Journal: the toggle, filled, its word the view shown; Page; PDF when the host can save one; the options in the cog; no Add to chat', () => {
		const spec = headerSpecOf({ view: 'journal', date: null }, TODAY, { pdf: true });
		assert.deepEqual(ids(spec.items), ['button view', 'panel page', 'panel pdf']);
		assert.deepEqual([spec.addToChat, spec.options], [false, true]);
		const [view, page, pdf] = spec.items;
		assert.deepEqual([view!.label, view!.primary, view!.group], [say('journal.view.views.journal'), true, 'view']);
		assert.deepEqual([page!.label, pdf!.label, pdf!.disabled], [say('journal.view.add.short'), say('journal.view.pdf.short'), undefined]);
		assert.deepEqual(ids(headerSpecOf({ view: 'journal', date: null }, TODAY, { pdf: false }).items), ['button view', 'panel page']);
	});

	it('in Day: the day joined to the toggle, its weekday the label and its day and month the part the app may stack', () => {
		const spec = headerSpecOf({ view: 'day', date: '2026-12-14' }, TODAY, { pdf: true });
		assert.deepEqual(ids(spec.items), ['button view', 'panel day', 'panel page', 'panel pdf']);
		assert.equal(spec.items[0]!.label, say('journal.view.views.day'));
		assert.deepEqual(spec.items[1], { kind: 'panel', id: 'day', label: 'Mon', detail: dayMonth('2026-12-14'), group: 'view' });
		assert.equal(headerSpecOf({ view: 'day', date: TODAY }, TODAY, { pdf: true }).items[1]!.label, say('journal.view.today'));
	});

	it('while a PDF is being saved, its control waits', () => {
		const spec = headerSpecOf({ view: 'journal', date: null }, TODAY, { pdf: true, saving: true });
		assert.equal(spec.items.find((i) => i.id === 'pdf')!.disabled, true);
	});

	it('every list is inside the header’s bounds, so the app drops nothing of it', () => {
		const id = new RegExp(HEADER_LIMITS.idPattern);
		for (const place of [{ view: 'journal', date: null }, { view: 'day', date: TODAY }, { view: 'day', date: '2026-09-30' }] as const) {
			const { items } = headerSpecOf(place, TODAY, { pdf: true });
			assert.ok(items.length <= HEADER_LIMITS.items);
			assert.equal(new Set(items.map((i) => i.id)).size, items.length, 'each id once');
			for (const item of items) {
				assert.match(item.id, id);
				if (item.group !== undefined) assert.match(item.group, id);
				assert.ok(item.label.length <= HEADER_LIMITS.labelChars && (item.detail ?? '').length <= HEADER_LIMITS.detailChars, item.id);
				const path = item.icon !== undefined && 'path' in item.icon ? item.icon.path : null;
				if (path === null) continue;
				assert.ok(path.length <= HEADER_LIMITS.pathChars, item.id);
				// The grammar the app reads: a move first, then commands and plain numbers (no exponent, no plus, no tab).
				assert.match(path, /^M[MLHVCSQTAZmlhvcsqtaz0-9 .,-]*$/, item.id);
			}
		}
	});
});

describe('the Journal in a host with a header', () => {
	before(() => installDom());

	const withHeader = async (setup: Parameters<typeof mounted>[0] = () => {}) => {
		const app = fakeHeader();
		const m = await mounted((h) => {
			h.host.header = app.header;
			setup(h);
		});
		return { ...m, app };
	};

	it('draws no toolbar row of its own: the app’s header has the list, set from the start', async () => {
		const m = await withHeader();
		assert.equal(m.root.querySelector('.journal-tools'), null);
		assert.equal(m.root.querySelector('.toolbar'), null);
		assert.deepEqual(ids(m.app.last.items), ['button view', 'panel page']);
		assert.equal(m.app.last.addToChat, false, 'Add to chat is on the entries and days (D10)');
		m.view.unmount();
	});

	it('the toggle shows the other view, and the list is set again with the day joined to it, and without it on the way back', async () => {
		const m = await withHeader();
		m.app.press('view');
		await settle();
		assert.deepEqual(dates(m.root), [localToday()]);
		assert.deepEqual(ids(m.app.last.items), ['button view', 'panel day', 'panel page']);
		assert.deepEqual([m.app.last.items[1]!.label, m.app.last.items[1]!.detail], [say('journal.view.today'), dayMonth(localToday())]);
		m.app.press('view');
		await settle();
		assert.deepEqual(ids(m.app.last.items), ['button view', 'panel page']);
		m.view.unmount();
	});

	it('the day’s panel is filled in the app’s pop-up: a step goes there and keeps it open; a day picked goes there and closes it', async () => {
		const today = localToday();
		const m = await withHeader();
		m.app.press('view');
		await settle();
		const pop = m.app.open('day');
		assert.ok(q(pop.root, '.journal.journal-panel .day-panel .dp-calendar'), 'the day picker, in the Journal’s scope');
		assert.equal(m.root.querySelector('.dp-popover'), null, 'no panel of the Journal’s own');
		fire(q(pop.root, '[data-nav="prev"]'), 'click');
		await settle();
		assert.deepEqual(dates(m.root), [addDays(today, -1)]);
		assert.equal(m.app.last.items[1]!.detail, dayMonth(addDays(today, -1)));
		assert.ok(!pop.shut && !q(pop.root, '[data-nav="today"]').disabled, 'still open, on the new day');
		await pickDay(pop.root as unknown as HTMLElement, addDays(today, -3));
		assert.deepEqual(dates(m.root), [addDays(today, -3)]);
		assert.deepEqual(m.app.closed, ['day']);
		assert.equal(pop.root.childNodes.length, 0, 'forgotten on close');
		m.view.unmount();
	});

	it('Page asks which day in its pop-up, closes it, and opens a new entry on that day', async () => {
		const { from } = recent();
		const far = addDays(from, -20);
		const m = await withHeader();
		const pop = m.app.open('page');
		assert.equal(q(pop.root, '.dp-calendar [aria-current="date"]').getAttribute('data-date'), localToday(), 'it opens on today');
		await pickDay(pop.root as unknown as HTMLElement, far);
		assert.deepEqual(m.app.closed, ['page']);
		assert.ok(q(m.root, `.day[data-date="${far}"]`).querySelector('.entry-draft'), 'a new entry, open for writing');
		m.view.unmount();
	});
});

describe('the Journal in a host with a header: PDF, the options, and after unmount', () => {
	before(() => installDom());

	const withHeader = async (setup: Parameters<typeof mounted>[0] = () => {}) => {
		const app = fakeHeader();
		const asks: unknown[] = [];
		const m = await mounted((h) => {
			h.host.header = app.header;
			h.host.savePdf = async (ask) => void asks.push(ask);
			setup(h);
		});
		return { ...m, app, asks };
	};

	it('PDF’s choices fill its pop-up; a range asks its two days in that same pop-up, and saving closes it', async () => {
		const today = localToday();
		const m = await withHeader((h) => h.files.set(addDays(today, -2), fileOf(addDays(today, -2), '## 08:00', 'Then.')));
		assert.deepEqual(ids(m.app.last.items), ['button view', 'panel page', 'panel pdf']);
		const pop = m.app.open('pdf');
		assert.ok(q(pop.root, '.journal-panel .pdf-menu [data-choice="range"]'));
		fire(q(pop.root, '[data-choice="range"]'), 'click');
		await settle();
		assert.ok(!pop.shut && q(pop.root, '.dp-calendar'), 'the first day, in the same pop-up');
		await pickDay(pop.root as unknown as HTMLElement, addDays(today, -5));
		assert.ok(!pop.shut && q(pop.root, '.dp-calendar'), 'then the last');
		await pickDay(pop.root as unknown as HTMLElement, today);
		assert.deepEqual(m.app.closed, ['pdf']);
		assert.equal(m.asks.length, 1, 'saved once');
		assert.equal(m.app.last.items.find((i) => i.id === 'pdf')!.disabled, undefined, 'and the control is ready again');
		m.view.unmount();
	});

	it('the Journal’s own options fill the app’s cog’s part for it: a choice shows at once and is kept; the pop-up stays', async () => {
		const kept = new Map<string, string>();
		const m = await withHeader((h) => h.useStore(kept));
		const pop = m.app.open(HEADER_OPTIONS_ID);
		const names = [...pop.root.querySelectorAll('.journal-panel .options-menu .options-section')].map((n) => n.textContent);
		assert.deepEqual(names, [say('journal.view.options.font'), say('journal.view.options.date'), say('journal.view.options.days')]);
		for (const value of ['literata', 'over', 'compact']) fire(q(pop.root, `[data-value="${value}"]`), 'click');
		await settle();
		assert.deepEqual([m.root.getAttribute('data-face'), m.root.getAttribute('data-dates'), m.root.getAttribute('data-days')], ['literata', 'over', 'compact']);
		assert.deepEqual(JSON.parse(kept.get('options')!), { face: 'literata', date: 'over', days: 'compact' });
		assert.ok(!pop.shut, 'open, to try another');
		pop.close();
		assert.equal(pop.root.childNodes.length, 0);
		m.view.unmount();
	});

	it('once unmounted, the header is never set again and what it sends does nothing', async () => {
		const m = await withHeader();
		m.view.unmount();
		const set = m.app.specs.length;
		assert.equal(m.app.listeners.size, 0, 'its listener is gone');
		m.app.press('view');
		await settle();
		assert.equal(m.app.specs.length, set);
	});
});

describe('the Journal in a host with no header', () => {
	before(() => installDom());

	it('draws its own toolbar, as before: the toggle, Page and the cog', async () => {
		const m = await mounted();
		assert.ok(q(m.root, '.journal-tools .toolbar'));
		assert.ok(q(m.root, '.toolbar .views') && q(m.root, '.toolbar [data-add]') && q(m.root, '.toolbar [data-options]'));
		m.view.unmount();
	});
});
