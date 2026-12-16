// The Journal's way to ask for a day, over the date-pick package (`src/ui/date-pick/`): a month calendar for Add a page,
// Day's panel (the calendar under the day before, Today and the day after), and a strip of the days in a gap between
// pages. One panel at a time per mount: under one of the Journal's own controls, inside the view's root, where a second
// press on the button that opened it closes it; or in a slot, the element of a pop-up the app's header opened for the
// Journal to fill (`header.ts`), which the app places, closes on Esc or a press outside, and gives focus back from.
// The calendar dots the days that have a page, read a month at a time through the Journal's own route. The package takes
// every word from here (`words.json`).
import { createCalendar, createDayStrip, openPopover, type Calendar, type CloseReason } from '../ui/date-pick/index.ts';
import { addDays, daysBetween } from '../format/index.ts';
import type { Routes } from './wire.ts';
import { hasPage } from './days.ts';
import { el } from './render.ts';
import { say, type ViewWord } from './words.ts';

/** The days a gap's strip offers before it offers another day from the calendar. */
export const STRIP_DAYS = 7;
/** The names of months and weekdays, as the Journal's dates are written. */
const LOCALE = 'en-GB';

/**
 * A pop-up the app's header opened (`HeaderEvent` `open`): the element to fill, and how to shut it. A panel shown in it
 * fills it in place of what it held, so a step (a day either side, a range's second day) stays in the one pop-up.
 */
export interface Slot {
	root: HTMLElement;
	close(): void;
}

/** Where a panel opens: under one of the Journal's own controls, or in a slot. */
export type At = HTMLElement | Slot;

/** A slot is no node: an element always is. */
export const isSlot = (at: At): at is Slot => !('nodeType' in at);

/** A panel on show: a popover of the Journal's own, or what fills a slot. */
interface Shown {
	readonly open: boolean;
	close(reason?: CloseReason): void;
}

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
	calendar(at: At, ask: CalendarAsk): void;
	/**
	 * Day's panel: the day before `value`, Today and the day after, over the calendar. A step goes there and keeps the
	 * panel open on the new day, so the days can be walked; a day picked in the calendar goes there and closes it.
	 */
	day(at: At, value: string, onPick: (date: string) => void): void;
	/** Any content of the Journal's own (Save as PDF's choices, the options) in the same kind of panel. */
	panel(at: At, content: HTMLElement, label: string, focus: () => void): void;
	/** The days `from`..`to` (a gap), newest first, `STRIP_DAYS` at most, then the calendar for the rest. */
	strip(anchor: HTMLElement, from: string, to: string, onPick: (date: string) => void): void;
	close(): void;
}

export function createDayPicker(boundary: HTMLElement, scroller: HTMLElement, routes: Routes, today: () => string): DayPicker {
	let open: { shown: Shown; at: At } | null = null;

	/**
	 * Closes what is open; true when it was opened by `at`'s own button (a press on it only closes it). A slot is never
	 * toggled: the app's header closes its own pop-up, and a panel shown in the slot open now takes its place.
	 */
	function toggled(at: At): boolean {
		if (open === null || !open.shown.open) return false;
		const same = open.at === at;
		if (same && isSlot(at)) return false;
		open.shown.close(same ? 'toggle' : 'api');
		return same;
	}

	/**
	 * Fills a slot: the content in the Journal's scope (`.journal`, so its sheet reaches it in the app's pop-up), in place of
	 * what was there. It is open while it is what the slot holds. A close waits a microtask and shuts the pop-up only if
	 * nothing took the slot meanwhile: a pick, a step or a choice that leads to the next panel shows it in the same pop-up.
	 */
	function fill(slot: Slot, content: HTMLElement, label: string): Shown {
		const box = el('div', [el('div', [content], { class: 'journal-inset' })], { class: 'journal journal-panel', role: 'group', 'aria-label': label });
		slot.root.replaceChildren(box);
		const shown: Shown = {
			get open() { return box.parentNode === slot.root; },
			close() {
				queueMicrotask(() => void (shown.open && slot.close()));
			},
		};
		return shown;
	}

	function show(at: At, content: HTMLElement, align: CalendarAsk['align'], focus: () => void, label = say('journal.view.add.pick')): Shown {
		const shown = isSlot(at) ? fill(at, content, label) : openPopover({ anchor: at, content, boundary, scroller, align, label, className: 'journal-dp' });
		open = { shown, at };
		focus();
		return shown;
	}

	function calendar(at: At, ask: CalendarAsk): void {
		if (toggled(at)) return;
		let popover: Shown | null = null;
		const cal = createCalendar({
			value: ask.value, min: ask.min, max: ask.max, today: today(), locale: LOCALE,
			labels: { prev: say('journal.view.pick.prev'), next: say('journal.view.pick.next'), marked: say('journal.view.pick.marked') },
			onPick(date) {
				popover?.close('pick');
				ask.onPick(date);
			},
			onMonth: (first, last) => marks(first, last, () => (popover?.open ? cal : null)),
		});
		popover = show(at, cal.el, ask.align, () => cal.focus(), ask.label);
	}

	/** Dots the days of the month shown that have a page, read through the Journal's own route, once read: `open` is its
	 * calendar while its panel is still open. */
	function marks(first: string, last: string, open: () => Calendar | null): void {
		void routes.days(first, last).then((r) => {
			if (r.ok) open()?.mark(r.days.filter(hasPage).map((d) => d.date));
		});
	}

	function day(at: At, value: string, onPick: (date: string) => void, stepped?: string): void {
		if (stepped === undefined && toggled(at)) return;
		const now = today();
		const step = (to: string, name: ViewWord, which: string) => {
			const b = el('button', [say(name)], { type: 'button', 'data-nav': which });
			b.disabled = to === value;
			b.addEventListener('click', () => {
				open?.shown.close('api');
				onPick(to);
				day(at, to, onPick, which);
			});
			return b;
		};
		const steps = el('div', [
			step(addDays(value, -1), 'journal.view.nav.before', 'prev'),
			step(now, 'journal.view.today', 'today'),
			step(addDays(value, 1), 'journal.view.nav.after', 'next'),
		], { class: 'day-steps' });
		let popover: Shown | null = null;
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
		popover = show(at, el('div', [steps, cal.el], { class: 'day-panel' }), 'start', focus, say('journal.view.nav.pick'));
	}

	function panel(at: At, content: HTMLElement, label: string, focus: () => void): void {
		if (toggled(at)) return;
		show(at, content, 'end', focus, label);
	}

	function strip(anchor: HTMLElement, from: string, to: string, onPick: (date: string) => void): void {
		if (toggled(anchor)) return;
		const count = Math.min(daysBetween(from, to), STRIP_DAYS);
		const dates = Array.from({ length: count }, (_, i) => addDays(to, -i));
		let popover: Shown | null = null;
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

	return { calendar, day, strip, panel, close: () => open?.shown.close('api') };
}
