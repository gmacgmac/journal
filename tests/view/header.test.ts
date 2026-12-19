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
import { controlsOf } from '../../src/view/toolbar.ts';
import { say } from '../../src/view/words.ts';
import { standInHeader } from '../../dev/header.ts';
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

	it('in Day: the day first, joined to the toggle on its left, its weekday the label and its day and month the part the app may stack (D26)', () => {
		const spec = headerSpecOf({ view: 'day', date: '2026-12-14' }, TODAY, { pdf: true });
		assert.deepEqual(ids(spec.items), ['panel day', 'button view', 'panel page', 'panel pdf']);
		assert.equal(spec.items[1]!.label, say('journal.view.views.day'));
		assert.deepEqual(spec.items[0], { kind: 'panel', id: 'day', label: 'Mon', detail: dayMonth('2026-12-14'), group: 'view' });
		assert.equal(spec.items[1]!.group, 'view', 'the same group, so the app still draws them joined');
		assert.equal(headerSpecOf({ view: 'day', date: TODAY }, TODAY, { pdf: true }).items[0]!.label, say('journal.view.today'));
	});

	it('the Journal’s own toolbar keeps D12’s order: the toggle, then the day (D26 moves the header’s list only)', () => {
		const kinds = (view: 'journal' | 'day') => controlsOf(view === 'day' ? { view, date: TODAY } : { view, date: null }, TODAY, { pdf: true }).map((c) => c.kind);
		assert.deepEqual(kinds('journal'), ['view', 'page', 'pdf', 'options']);
		assert.deepEqual(kinds('day'), ['view', 'day', 'page', 'pdf', 'options']);
	});

	it('the toggle, Page and PDF are heard by what they do, as the Journal’s own toolbar names them, in Journal and in Day (D28)', () => {
		const names = (place: Parameters<typeof headerSpecOf>[0]) => Object.fromEntries(headerSpecOf(place, TODAY, { pdf: true }).items.map((i) => [i.id, i.ariaLabel]));
		const journal = say('journal.view.views.journal');
		const dayWord = say('journal.view.views.day');
		const page = say('journal.view.add.page');
		const pdf = say('journal.view.pdf.button');
		assert.deepEqual(names({ view: 'journal', date: null }), { view: say('journal.view.views.switch', { now: journal, other: dayWord }), page, pdf });
		assert.deepEqual(names({ view: 'day', date: TODAY }), { day: undefined, view: say('journal.view.views.switch', { now: dayWord, other: journal }), page, pdf });
		assert.equal(headerSpecOf({ view: 'journal', date: null }, TODAY, { pdf: true }).items[0]!.label, journal, 'what shows does not change');
	});

	it('the toggle asks for the width of its widest word, Journal and Day, in both views (D26)', () => {
		const words = [say('journal.view.views.journal'), say('journal.view.views.day')];
		for (const place of [{ view: 'journal', date: null }, { view: 'day', date: TODAY }] as const) {
			const toggle = headerSpecOf(place, TODAY, { pdf: true }).items.find((i) => i.id === 'view')!;
			assert.deepEqual(toggle.possibleLabels, words);
			assert.ok(toggle.possibleLabels!.length <= HEADER_LIMITS.possibleLabels);
		}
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
				assert.ok((item.ariaLabel ?? '').length <= HEADER_LIMITS.ariaLabelChars, item.id);
				assert.ok((item.possibleLabels ?? []).every((l) => l.length <= HEADER_LIMITS.labelChars), item.id);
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
		assert.deepEqual(ids(m.app.last.items), ['panel day', 'button view', 'panel page']);
		assert.deepEqual([m.app.last.items[0]!.label, m.app.last.items[0]!.detail], [say('journal.view.today'), dayMonth(localToday())]);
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
		assert.equal(m.app.last.items[0]!.detail, dayMonth(addDays(today, -1)));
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
		const selectedFace = q(pop.root, '[data-value="figtree"]');
		assert.equal(document.activeElement, selectedFace);
		assert.ok(fire(selectedFace, 'keydown', { key: 'ArrowLeft' }).defaultPrevented);
		const lastFace = q(pop.root, '[data-value="app"]');
		assert.equal(document.activeElement, lastFace);
		assert.equal(lastFace.getAttribute('aria-checked'), 'true');
		assert.equal(lastFace.tabIndex, 0);
		assert.equal(selectedFace.tabIndex, -1);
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

describe('the dev page’s stand-in header keeps a control that is still in the list', () => {
	before(() => {
		installDom();
		const g = globalThis as Record<string, unknown>;
		g.CSS = { escape: (s: string) => s };
		g.ResizeObserver = class { observe(): void {} };
	});

	const standIn = () => {
		const bar = document.createElement('div') as unknown as HTMLElement;
		const pane = document.createElement('div') as unknown as HTMLElement;
		document.body.append(bar as never, pane as never);
		const header = standInHeader({ bar, pane, name: 'Journal', log: () => {}, add: () => {} });
		const control = (id: string) => bar.querySelector(`[data-header-id="${id}"]`) as unknown as FakeElement | null;
		return { bar, pane, header, control };
	};
	const day = (label: string): HeaderItem => ({ kind: 'panel', id: 'day', label, detail: '14 Dec', group: 'view' });
	const view: HeaderItem = { kind: 'button', id: 'view', label: 'Day', primary: true, group: 'view' };

	it('after a day is picked in the day panel, focus is on the day control and its element is the one it was', async () => {
		const s = standIn();
		let shut: (() => void) | null = null;
		s.header.on((e) => void (e.kind === 'open' && (shut = e.close)));
		s.header.set({ items: [day('Mon'), view] });
		await settle();
		const before = s.control('day')!;
		fire(before, 'click');
		const inside = document.createElement('button') as unknown as FakeElement;
		(s.pane.querySelector('.dev-slot') as unknown as FakeElement).append(inside);
		inside.focus();
		// What the view does on a pick: the panel closes, and the list is set again with the day changed.
		shut!();
		s.header.set({ items: [day('Tue'), view] });
		await settle();
		assert.equal(s.control('day'), before, 'the same element, updated in place');
		assert.equal(before.querySelector('.dev-hc-label')!.textContent, 'Tue');
		assert.equal(document.activeElement, before, 'focus is where the pick left it: on the day control');
	});

	it('draws only a new control, and removes only one that is gone', async () => {
		const s = standIn();
		s.header.set({ items: [view] });
		await settle();
		const toggle = s.control('view')!;
		s.header.set({ items: [day('Mon'), view] });
		await settle();
		assert.equal(s.control('view'), toggle, 'the toggle is the same element');
		assert.ok(s.control('day'));
		assert.deepEqual([...s.bar.querySelectorAll('.dev-hc-group > .dev-hc')].map((b) => b.getAttribute('data-header-id')), ['day', 'view'], 'joined, the day on the left');
		const day1 = s.control('day')!;
		s.header.set({ items: [view] });
		await settle();
		assert.equal(s.control('day'), null);
		assert.equal(s.control('view'), toggle);
		assert.notEqual(s.control('day'), day1);
	});

	it('speaks an item’s ariaLabel, keeps its label as the tooltip, and holds a control at the widest of its possibleLabels', async () => {
		const s = standIn();
		const toggle: HeaderItem = { kind: 'button', id: 'view', label: 'Day', ariaLabel: 'Day. Switch to Journal', possibleLabels: ['Journal', 'Day'], primary: true, icon: { path: 'M1 1' } };
		s.header.set({ items: [toggle] });
		await settle();
		const b = s.control('view')!;
		assert.equal(b.getAttribute('aria-label'), 'Day. Switch to Journal');
		assert.equal((b as unknown as { title: string }).title, 'Day');
		assert.deepEqual([...b.querySelectorAll('.dev-hc-spare')].map((x) => x.textContent).sort(), ['Day', 'Journal']);
		assert.equal(b.querySelector('.dev-hc-label')!.textContent, 'Day');
		s.header.set({ items: [{ ...toggle, ariaLabel: undefined, possibleLabels: undefined }] });
		await settle();
		assert.equal(b.getAttribute('aria-label'), 'Day', 'left out, the label is spoken');
		assert.equal(b.querySelectorAll('.dev-hc-spare').length, 0);
	});

	/** A bar whose width is the sum of its controls' forms (words 100, stacked 70, icon 30), Add to chat and the cog counted as words too, over `room`. */
	const measured = (room: { px: number }) => {
		const s = standIn();
		Object.defineProperty(s.bar, 'clientWidth', { get: () => room.px });
		const cost: Record<string, number> = { icon: 30, stacked: 70 };
		Object.defineProperty(s.bar, 'scrollWidth', {
			get: () => [...s.bar.querySelectorAll('.dev-hc')].reduce((n, b) => n + (cost[(b as unknown as FakeElement).dataset.fit ?? ''] ?? 100), 0),
		});
		return s;
	};
	const withIcon = (id: string): HeaderItem => ({ kind: 'panel', id, label: id, icon: { path: 'M1 1' } });
	const forms = (s: ReturnType<typeof standIn>) => ['view', 'page', 'pdf'].map((id) => s.control(id)!.dataset.fit ?? 'words');
	const journalList: HeaderItem[] = [{ ...withIcon('view'), kind: 'button' }, withIcon('page'), withIcon('pdf')];
	const dayList: HeaderItem[] = [day('Mon'), ...journalList];

	it('at one width a control never gets a roomier form than the tightest it has had there, and the memory clears when the width changes', async () => {
		const room = { px: 530 };
		const s = measured(room);
		s.header.set({ items: journalList });
		await settle();
		assert.deepEqual(forms(s), ['words', 'words', 'words'], 'the three fit with Add to chat and the cog');
		s.header.set({ items: dayList });
		await settle();
		const inDay = forms(s);
		assert.ok(inDay.includes('icon'), 'the day took room: something dropped its words');
		s.header.set({ items: journalList });
		await settle();
		assert.deepEqual(forms(s), inDay, 'back in Journal, nothing gets its words back');
		room.px = 600;
		s.header.set({ items: journalList });
		await settle();
		assert.deepEqual(forms(s), ['words', 'words', 'words'], 'a new width starts again');
	});
});
