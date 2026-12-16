// The bar over the page: one row of one height at every width, in Journal and in Day (D13). Which view, one filled toggle
// whose word is the view shown (a press swaps Journal and Day); in Day, the day shown beside it, which opens a panel with
// the day picker, the days either side and Today (`createDayPicker`'s `day`); Add a page (a plus and "Page"), which asks
// which day; Save as PDF…, when the host can save one; and the Journal's own options (`options.ts`), a cog. Short of room,
// Page and PDF drop their words and the day stacks its weekday over its date, inside its own height (phone.css).
// THE CONTROLS ARE ONE LIST MADE FROM THE PLACE (`controlsOf`): the same list goes to the app's header where the host
// has one (`header.ts`), and then this bar is not drawn at all. Each
// control is drawn once, and `show` brings it in line with the list: a control never leaves the bar while the person may
// be on it, and none changes height when another comes or goes. The bar says what the person asked for through `actions`
// and decides nothing itself.
import { WEEKDAYS } from '../format/index.ts';
import { dayMonth } from './dates.ts';
import type { At } from './day-picker.ts';
import { icon } from './icons.ts';
import type { Place, View } from './place.ts';
import { el } from './render.ts';
import { say, type ViewWord } from './words.ts';

/** What the person asked for, from this bar or from the app's header: each panel opens `at` the control's own place. */
export interface ToolbarActions {
	view(view: View): void;
	go(date: string): void;
	add(date: string): void;
	/** Save as PDF's choices; absent when the host cannot save a PDF, and then no control is drawn. */
	pdf?(at: At): void;
	/** The Journal's own options (font, date, days). */
	options(at: At): void;
	/** Asks for a day (Add a page), then does `then` with it. */
	pick(at: At, ask: { value: string; max?: string; align: 'start' | 'end' }, then: (date: string) => void): void;
	/** Day's panel: the day picker, the days either side of `value` and Today; `then` goes to the one chosen. */
	day(at: At, value: string, then: (date: string) => void): void;
}

/** One control of the bar, as the place makes it: what it shows and what a reader of the page hears. */
export type ToolbarControl =
	| { kind: 'view'; view: View; word: string; name: string }
	| { kind: 'day'; date: string; weekday: string; dayMonth: string; hint: string }
	| { kind: 'page' | 'pdf'; word: string; name: string }
	| { kind: 'options'; name: string };

/** The Journal's controls, wherever they are drawn: told the place each time it changes. */
export interface Controls {
	show(place: Place, today: string): void;
	/** A PDF is being saved: its control waits. */
	saving(on: boolean): void;
}

export interface Toolbar extends Controls {
	el: HTMLElement;
}

const VIEW_WORDS: Record<View, ViewWord> = { journal: 'journal.view.views.journal', day: 'journal.view.views.day' };
export const other = (view: View): View => (view === 'journal' ? 'day' : 'journal');

/** Add a page asks for a day up to today: the bot may write ahead, the person's Add a page does not. */
export const pageAsk = (today: string) => ({ value: today, max: today, align: 'end' as const });

/** The bar's controls, in order, for `place` on `today`: the day only in Day, Save as PDF only when the host can save one. */
export function controlsOf(place: Place, today: string, can: { pdf: boolean }): ToolbarControl[] {
	const now = say(VIEW_WORDS[place.view]);
	const list: ToolbarControl[] = [
		{ kind: 'view', view: place.view, word: now, name: say('journal.view.views.switch', { now, other: say(VIEW_WORDS[other(place.view)]) }) },
	];
	if (place.view === 'day') {
		const date = place.date;
		const weekday = date === today ? say('journal.view.today') : WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]!.slice(0, 3);
		list.push({ kind: 'day', date, weekday, dayMonth: dayMonth(date), hint: say('journal.view.nav.pick') });
	}
	list.push({ kind: 'page', word: say('journal.view.add.short'), name: say('journal.view.add.page') });
	if (can.pdf) list.push({ kind: 'pdf', word: say('journal.view.pdf.short'), name: say('journal.view.pdf.button') });
	list.push({ kind: 'options', name: say('journal.view.options.button') });
	return list;
}

export function createToolbar(actions: ToolbarActions): Toolbar {
	const viewWord = el('span', [], { class: 'view-word' });
	const views = el('button', [icon('swap'), viewWord], { type: 'button', class: 'views' });
	const weekday = el('span', [], { class: 'pick-wd' });
	const date = el('span', [], { class: 'pick-dm' });
	const day = el('button', [el('span', [weekday, date], { class: 'day-name' }), icon('chevron')], {
		type: 'button', class: 'day-pick', 'data-nav': 'pick', 'aria-haspopup': 'dialog', hidden: '',
	});
	const add = el('button', [icon('plus'), el('span', [], { class: 'add-words' })], { type: 'button', 'data-add': '', class: 'add-page', 'aria-haspopup': 'dialog' });
	// Save as PDF…: only when the host can save one; no disabled button and no hint when it cannot (nclite's handover).
	const pdf = actions.pdf === undefined ? null : el('button', [icon('pdf'), el('span', [], { class: 'add-words' })], {
		type: 'button', 'data-pdf': '', class: 'pdf', 'aria-haspopup': 'dialog',
	});
	const options = el('button', [icon('cog')], { type: 'button', 'data-options': '', class: 'options', 'aria-haspopup': 'dialog' });
	const bar = el('nav', pdf === null ? [views, day, add, options] : [views, day, add, pdf, options], {
		class: 'toolbar', 'aria-label': say('journal.view.toolbar.label'),
	});
	const named = (b: HTMLElement, name: string) => (b.setAttribute('aria-label', name), b.setAttribute('title', name));

	let place: Place = { view: 'journal', date: null };
	let today = '';

	bar.addEventListener('click', (e) => {
		const t = (e.target as Element).closest<HTMLElement>('button');
		if (t === views) return actions.view(other(place.view));
		if (t === day && place.view === 'day') return actions.day(day, place.date, (d) => actions.go(d));
		if (t === pdf && pdf !== null) return actions.pdf?.(pdf);
		if (t === options) return actions.options(options);
		if (t === add) actions.pick(add, pageAsk(today), (d) => actions.add(d));
	});

	const api: Toolbar = {
		el: bar,
		show(p, t) {
			place = p;
			today = t;
			day.hidden = true;
			for (const c of controlsOf(p, t, { pdf: pdf !== null })) {
				if (c.kind === 'view') {
					// The view a press shows.
					views.dataset.view = other(c.view);
					viewWord.textContent = c.word;
					views.setAttribute('aria-label', c.name);
				} else if (c.kind === 'day') {
					day.hidden = false;
					weekday.textContent = c.weekday;
					date.textContent = c.dayMonth;
					day.title = c.hint;
				} else if (c.kind === 'options') named(options, c.name);
				else {
					const b = c.kind === 'page' ? add : pdf!;
					named(b, c.name);
					b.querySelector('.add-words')!.textContent = c.word;
				}
			}
		},
		saving(on) {
			if (pdf !== null) pdf.disabled = on;
		},
	};
	// Named from the start: a first read that fails never gives the bar a place.
	api.show(place, today);
	return api;
}
