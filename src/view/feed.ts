// The running journal's sheet: days newest first. Today is always on it, as one line with the way to start it when it has
// no page; every other day is on it only when it has a page (GM, 2026-11-09: no row per empty day), the recent days read
// at once and the older a batch at a time. Where the next day down is not the day before, the line under a day offers,
// at its end, to add a page in the days skipped; over the first day of each month shown, a line names
// the month; at the foot, Earlier
// pages while there are more. All of it is laid out from the sections on the sheet, so a day put in or taken out anywhere
// only needs `layout` again.
import { addDays, MONTHS } from '../format/index.ts';
import { dayMonth } from './dates.ts';
import { icon } from './icons.ts';
import { el } from './render.ts';
import { say } from './words.ts';

/** How many older pages one read asks for. */
export const PAGE_BATCH = 10;

export const sectionsOf = (sheet: HTMLElement): HTMLElement[] => [...sheet.querySelectorAll<HTMLElement>(':scope > .day')];

/** Puts `section` on the sheet in its place, newest first. */
export function placeSection(sheet: HTMLElement, section: HTMLElement): void {
	const date = section.dataset.date!;
	const older = sectionsOf(sheet).find((s) => s.dataset.date! < date) ?? sheet.querySelector(':scope > .feed-end');
	sheet.insertBefore(section, older);
}

/** `2026-12`, the month `date` is in. */
const monthOf = (date: string): string => date.slice(0, 7);

/** The line over a month's first day on the sheet: `December 2026`. The year is written here and nowhere else on the page. */
export function monthLine(date: string): HTMLElement {
	return el('div', [`${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`], { class: 'month-line', 'data-month': monthOf(date) });
}

/**
 * Add a page, for the days skipped between `newer` and `older` (`data-from` to `data-to`); null when they are next to
 * each other. Only the way to add one: how many days lie between is not worth saying (GM, 2026-11-09). One day skipped
 * is named, and its page is added at once; more open the days to pick from (journal.ts).
 */
export function gapAdd(newer: string, older: string): HTMLElement | null {
	const from = addDays(older, 1);
	const to = addDays(newer, -1);
	if (from > to) return null;
	const one = from === to;
	const name = one ? say('journal.view.gap.addOne', { date: dayMonth(from) }) : say('journal.view.gap.add', { from: dayMonth(from), to: dayMonth(to) });
	return el('button', [icon('plus'), el('span', [say('journal.view.add.short')], { class: 'add-label' })], {
		type: 'button', class: 'gap-add', 'aria-label': name, title: name, 'data-from': from, 'data-to': to, ...(one ? {} : { 'aria-haspopup': 'dialog' }),
	});
}

/**
 * Lays the sheet out again. A day with no page goes, unless it is today, is being written in, or the person just put it
 * there to write in (`placed`); Add a page ends the line under every day whose next day down is not the day before
 * (`.add-zone`, days.ts); a month line
 * goes over the first day and over each day in another month than the day above it; and the foot offers Earlier pages
 * while `more`. Answers the dates taken off.
 */
export function layout(sheet: HTMLElement, opts: { today: string; more: boolean }): string[] {
	const gone: string[] = [];
	for (const s of sectionsOf(sheet)) {
		const keep = !s.classList.contains('gap') || s.dataset.date === opts.today || s.classList.contains('drafting') || s.classList.contains('placed');
		if (!keep) {
			gone.push(s.dataset.date!);
			s.remove();
		}
	}
	// An Add a page that is already right stays (focus on it, or its open strip of days, is kept); the rest are made again
	// or taken off.
	const list = sectionsOf(sheet);
	list.forEach((s, i) => {
		const zone = s.querySelector(':scope > .add-zone');
		const there = zone?.querySelector<HTMLElement>('.gap-add') ?? null;
		const add = i + 1 < list.length ? gapAdd(s.dataset.date!, list[i + 1]!.dataset.date!) : null;
		if (add !== null && there !== null && there.dataset.from === add.dataset.from && there.dataset.to === add.dataset.to) return;
		there?.remove();
		if (add !== null) zone?.append(add);
	});
	// A month line that is already right stays, as an Add a page does; it stands straight over its day.
	const kept = new Set<Element>();
	let month = '';
	for (const s of list) {
		const date = s.dataset.date!;
		if (monthOf(date) !== month) {
			const there = s.previousElementSibling as HTMLElement | null;
			if (there?.classList.contains('month-line') === true && there.dataset.month === monthOf(date)) kept.add(there);
			else {
				const line = monthLine(date);
				s.before(line);
				kept.add(line);
			}
		}
		month = monthOf(date);
	}
	for (const m of sheet.querySelectorAll(':scope > .month-line')) if (!kept.has(m)) m.remove();
	const foot = sheet.querySelector(':scope > .feed-end');
	if (!opts.more) foot?.remove();
	else if (foot === null) sheet.append(el('div', [el('button', [say('journal.view.more')], { type: 'button', class: 'feed-more' })], { class: 'feed-end' }));
	return gone;
}
