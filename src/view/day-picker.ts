// The Journal's way to ask for a day, over the date-pick package (`src/ui/date-pick/`): a month calendar for Add a page,
// Day's panel (the calendar under the day before, Today and the day after), and a strip of the days in a gap between
// pages. One panel at a time per mount, inside the view's root; a second press on the button that opened it closes it.
// The calendar dots the days that have a page, read a month at a time through the Journal's own route. The package takes
// every word from here (`words.json`).
import { createCalendar, createDayStrip, openPopover, type Calendar, type Popover } from '../ui/date-pick/index.ts';
import { addDays, daysBetween } from '../format/index.ts';
import type { Routes } from './wire.ts';
import { hasPage } from './days.ts';
import { el } from './render.ts';
import { say, type ViewWord } from './words.ts';

/** The days a gap's strip offers before it offers another day from the calendar. */
export const STRIP_DAYS = 7;
/** The names of months and weekdays, as the Journal's dates are written. */
const LOCALE = 'en-GB';

export interface CalendarAsk {
	value: string;
	min?: string;
	max?: string;
	align: 'start' | 'end' | 'center';
	/** The panel's name; "Which day?" when left out. */
	label?: string;
	onPick(date: string): void;
}

export interface DayPicker {
	calendar(anchor: HTMLElement, ask: CalendarAsk): void;
	/**
	 * Day's panel: the day before `value`, Today and the day after, over the calendar. A step goes there and keeps the
	 * panel open on the new day, so the days can be walked; a day picked in the calendar goes there and closes it.
	 */
	day(anchor: HTMLElement, value: string, onPick: (date: string) => void): void;
	/** Any content of the Journal's own (Save as PDF's choices) in the same kind of panel, under `anchor`. */
	panel(anchor: HTMLElement, content: HTMLElement, label: string, focus: () => void): void;
	/** The days `from`..`to` (a gap), newest first, `STRIP_DAYS` at most, then the calendar for the rest. */
	strip(anchor: HTMLElement, from: string, to: string, onPick: (date: string) => void): void;
	close(): void;
}

export function createDayPicker(boundary: HTMLElement, scroller: HTMLElement, routes: Routes, today: () => string): DayPicker {
	let open: { popover: Popover; anchor: HTMLElement } | null = null;

	/** Closes what is open; true when it was opened by `anchor` (a press on its own button only closes it). */
	function toggled(anchor: HTMLElement): boolean {
		if (open === null || !open.popover.open) return false;
		const same = open.anchor === anchor;
		open.popover.close(same ? 'toggle' : 'api');
		return same;
	}

	function show(anchor: HTMLElement, content: HTMLElement, align: CalendarAsk['align'], focus: () => void, label = say('journal.view.add.pick')): Popover {
		const popover = openPopover({ anchor, content, boundary, scroller, align, label, className: 'journal-dp' });
		open = { popover, anchor };
		focus();
		return popover;
	}

	function calendar(anchor: HTMLElement, ask: CalendarAsk): void {
		if (toggled(anchor)) return;
		let popover: Popover | null = null;
		const cal = createCalendar({
			value: ask.value, min: ask.min, max: ask.max, today: today(), locale: LOCALE,
			labels: { prev: say('journal.view.pick.prev'), next: say('journal.view.pick.next'), marked: say('journal.view.pick.marked') },
			onPick(date) {
				popover?.close('pick');
				ask.onPick(date);
			},
			onMonth: (first, last) => marks(first, last, () => (popover?.open ? cal : null)),
		});
		popover = show(anchor, cal.el, ask.align, () => cal.focus(), ask.label);
	}

	/** Dots the days of the month shown that have a page, read through the Journal's own route, once read: `open` is its
	 * calendar while its panel is still open. */
	function marks(first: string, last: string, open: () => Calendar | null): void {
		void routes.days(first, last).then((r) => {
			if (r.ok) open()?.mark(r.days.filter(hasPage).map((d) => d.date));
		});
	}

	function day(anchor: HTMLElement, value: string, onPick: (date: string) => void, stepped?: string): void {
		if (stepped === undefined && toggled(anchor)) return;
		const now = today();
		const step = (to: string, name: ViewWord, which: string) => {
			const b = el('button', [say(name)], { type: 'button', 'data-nav': which });
			b.disabled = to === value;
			b.addEventListener('click', () => {
				open?.popover.close('api');
				onPick(to);
				day(anchor, to, onPick, which);
			});
			return b;
		};
		const steps = el('div', [
			step(addDays(value, -1), 'journal.view.nav.before', 'prev'),
			step(now, 'journal.view.today', 'today'),
			step(addDays(value, 1), 'journal.view.nav.after', 'next'),
		], { class: 'day-steps' });
		let popover: Popover | null = null;
		const cal = createCalendar({
			value, today: now, locale: LOCALE,
			labels: { prev: say('journal.view.pick.prev'), next: say('journal.view.pick.next'), marked: say('journal.view.pick.marked') },
			onPick(date) {
				popover?.close('pick');
				onPick(date);
			},
			onMonth: (first, last) => marks(first, last, () => (popover?.open ? cal : null)),
		});
		// After a step, focus stays on the step pressed; on Today, once there, it goes to the calendar.
		const again = steps.querySelector<HTMLButtonElement>(`[data-nav="${stepped}"]`);
		const focus = () => (again !== null && !again.disabled ? again : cal).focus();
		popover = show(anchor, el('div', [steps, cal.el], { class: 'day-panel' }), 'start', focus, say('journal.view.nav.pick'));
	}

	function panel(anchor: HTMLElement, content: HTMLElement, label: string, focus: () => void): void {
		if (toggled(anchor)) return;
		show(anchor, content, 'end', focus, label);
	}

	function strip(anchor: HTMLElement, from: string, to: string, onPick: (date: string) => void): void {
		if (toggled(anchor)) return;
		const count = Math.min(daysBetween(from, to), STRIP_DAYS);
		const dates = Array.from({ length: count }, (_, i) => addDays(to, -i));
		let popover: Popover | null = null;
		const more = daysBetween(from, to) > STRIP_DAYS;
		const days = createDayStrip({
			dates, locale: LOCALE,
			labels: { group: say('journal.view.add.pick'), more: say('journal.view.pick.other') },
			onPick(date) {
				popover?.close('pick');
				onPick(date);
			},
			onMore: more ? () => {
				popover?.close('api');
				calendar(anchor, { value: to, min: from, max: to, align: 'center', onPick });
			} : undefined,
		});
		popover = show(anchor, days.el, 'center', () => days.focus());
	}

	return { calendar, day, strip, panel, close: () => open?.popover.close('api') };
}
