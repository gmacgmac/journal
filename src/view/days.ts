// Days as elements, kept live. Each block is one element carrying its file and range (`data-date`, `data-start`,
// `data-end`) and its key; an entry's heading carries the entry's id too (`data-entry`). When a day file changes on disk,
// only blocks whose key changed are added or removed; every other element stays where it is, so the page never jumps.
// Writing in progress is never thrown away: an open editor whose block changed stays (marked stale), and a draft stays
// where it was put.
// A day whose file breaks the rules (spec § The data) is drawn as it is, read only, with its problems over it: no block
// opens, no box ticks, and no entry is added, since the engine refuses every write to it.
import { entryOf, hasWriting, localToday, WEEKDAYS } from '../format/index.ts';
import type { Block, Day } from './wire.ts';
import { shortDate } from './dates.ts';
import { icon } from './icons.ts';
import { entryName } from './move.ts';
import { el, parseMarkdown, renderMarkdown } from './render.ts';
import { entryHeadOf, isEditing, type BlockNode } from './session.ts';
import { timeNow } from './specs.ts';
import { say } from './words.ts';

/** Whether a day's file breaks the rules, so the page shows it read only. */
export const isBroken = (day: Day): boolean => (day.problems ?? []).length > 0;

/** A day's blocks under its date line (the date line is drawn as the page heading; a broken day may not start with one). */
export const writingOf = (day: Day): Block[] => (day.blocks[0]?.text === `# ${day.title}` ? day.blocks.slice(1) : day.blocks);

/**
 * Whether a day has a page to show: a file with writing in it, or one that breaks the rules. A file left with only its
 * date line (its last entry deleted, or the day removed) is shown as a day with no page, with the way to start it (GM,
 * 2026-11-19: not "Nothing written").
 */
export const hasPage = (day: Day): boolean => day.exists && (isBroken(day) || hasWriting(day.blocks));

export function setRange(node: BlockNode, date: string, b: Block): void {
	node.dataset.date = date;
	node.dataset.start = String(b.start);
	node.dataset.end = String(b.end);
	node.dataset.key = b.key;
	// An entry's heading: the id its entry keeps through every change, which its key (its words) does not. What the
	// entry's chip names it by (`entryChips`); every edit still names the heading by its key.
	if (b.id !== undefined) node.dataset.entry = b.id;
	node._text = b.text;
}

/**
 * A small control on an entry or by a date: a button, named for a reader of the page and hinted for a pointer, never part
 * of the writing round it. The stylesheet shows it only while its place is pointed at, or it is focused.
 */
const mark = (name: string, drawn: (Node | string)[], label: string): HTMLElement =>
	el('button', drawn, { type: 'button', class: name, contenteditable: 'false', 'aria-label': label, title: label });

/** One block, pointing at its mount's writing hint (`hintId`). */
export function blockElement(date: string, b: Block, hintId: string): BlockNode {
	const node: BlockNode = el('div', [], { class: 'block', tabindex: '0', 'aria-describedby': hintId });
	setRange(node, date, b);
	const entry = entryOf(b.text);
	if (entry !== null) {
		node.classList.add('entry-head');
		const name = entryName(entry);
		// In the gutter, between this entry and the one above it: a new entry there (`entryDraft`, drafts.ts). An entry with
		// no time may stand anywhere (`placesFor`), so every such place is offered; the stylesheet draws none over a day's first.
		node.append(mark('entry-insert', [icon('plus')], say('journal.view.add.before', { entry: name })));
		// An entry with no time keeps the time's place, empty and hidden, so its title sits where every title sits.
		const time = el('span', entry.time === null ? [] : [entry.time], { class: 'time' });
		if (entry.time === null) {
			time.hidden = true;
			node.classList.add('no-time');
		}
		node.append(time);
		// The handle to drag the entry to another place (drag.ts), in the margin; never part of the heading's text. Only an
		// entry with no time has one: a timed entry's place is its time (GM, 2026-11-19).
		if (entry.time === null) {
			node.append(el('button', [icon('grip')], {
				type: 'button', class: 'drag-handle', contenteditable: 'false', 'aria-label': say('journal.view.move.handle', { entry: entry.title ?? '' }),
			}));
		}
		if (entry.title !== null) {
			node.classList.add('has-title');
			node.append(el('span', [...renderMarkdown(entry.title)[0]!.childNodes], { class: 'title' }));
		}
		// At the end of the entry's line: Add to chat, then, where the entry has no time, the way to give it one.
		node.append(mark('to-chat', [icon('send')], say('journal.view.chat.entry', { entry: name })));
		if (entry.time === null) {
			node.append(mark('add-time', [icon('plus'), say('journal.view.add.time')], say('journal.view.add.timeLabel', { entry: name })));
		}
		// Compact days (`options.ts`): last on the line, the one way to open the entry and close it again (`markOpen` says
		// whether it is open, and whether it has more to show; the stylesheet draws it only then).
		const toggle = mark('entry-open', [icon('chevron')], say('journal.view.entry.whole', { entry: name }));
		toggle.setAttribute('aria-expanded', 'false');
		node.append(toggle);
	} else {
		node.dataset.kind = parseMarkdown(b.text)[0]?.kind ?? 'paragraph';
		node.append(...renderMarkdown(b.text));
	}
	return node;
}

/**
 * A day's date, drawn both ways it can stand, the stylesheet showing one (`data-dates`, sheet.css): in the margin, the
 * day's number over its weekday; over the day, one line (`Mon 14 Dec`). Today's weekday reads Today in the margin, and
 * Today follows the line. The heading's name, for a reader of the page, is the whole date either way.
 */
function dayHeading(day: Day, isToday: boolean): HTMLElement {
	const weekday = WEEKDAYS[new Date(`${day.date}T00:00:00Z`).getUTCDay()]!.slice(0, 3);
	const today = say('journal.view.today');
	const rail = el('span', [
		el('span', [String(Number(day.date.slice(8)))], { class: 'day-num' }),
		el('span', [isToday ? today : weekday], { class: 'day-wd' }),
	], { class: 'day-rail', 'aria-hidden': 'true' });
	const line = el('span', isToday ? [shortDate(day.date), el('span', [today], { class: 'today-mark' })] : [shortDate(day.date)], {
		class: 'day-line', 'aria-hidden': 'true',
	});
	return el('h2', [rail, line], { 'aria-label': isToday ? say('journal.view.day.todayTitle', { date: day.title }) : day.title });
}

export function daySection(day: Day, hintId: string, today = localToday()): HTMLElement {
	const head = el('header', [dayHeading(day, day.date === today)]);
	const section = el('section', [head], { class: 'day', 'data-date': day.date });
	if (day.date === today) section.classList.add('today');
	if (isBroken(day)) {
		section.classList.add('broken');
		const problems = el('ul', day.problems.map((p) => el('li', [p])));
		section.append(el('div', [el('p', [say('journal.view.day.broken')]), problems], { class: 'problems', role: 'note' }));
		section.append(el('div', [], { class: 'entries' }), addZone(false));
		place(day, section, null, hintId);
		return section;
	}
	if (!hasPage(day)) {
		// A day with no page is one line: its date, and the way to start it.
		section.classList.add('gap');
		const start = day.date === today ? 'journal.view.day.startToday' : 'journal.view.day.start';
		head.append(el('button', [say(start)], { type: 'button', class: 'add-entry', 'data-timed': 'false' }));
		section.append(addZone(true));
		return section;
	}
	// By the date, shown only while the date is pointed at, and moving nothing (GM, 2026-11-19): Add this day to chat, and
	// Remove this day.
	head.append(el('div', [
		mark('to-chat', [icon('send')], say('journal.view.chat.day', { date: day.title })),
		el('button', [icon('trash'), el('span', [say('journal.view.day.remove')])], {
			type: 'button', class: 'day-remove', 'aria-label': say('journal.view.day.removeLabel', { date: day.title }),
		}),
	], { class: 'day-marks' }));
	section.append(el('div', [], { class: 'entries' }), addZone(true));
	// A first drawing is not a change, so nothing is marked.
	place(day, section, null, hintId);
	return section;
}

/**
 * Compact days (`options.ts`): opens the entry `node` is in, when it is closed, and says whether it did. An open entry's
 * heading and blocks wear `open`, which the compact rules read (sheet.css); with days open the mark changes nothing.
 * HOW A PRESS TO OPEN DIFFERS FROM A PRESS TO WRITE: on a closed entry a press, or Enter, only opens it and writes
 * nothing, so reading never starts an editor by accident; once open, a press writes there as it does everywhere else.
 * A box in the two lines shown still ticks, and a link still opens. The entry's own control (`.entry-open`) and Esc
 * close it again (`closeEntry`).
 */
export function openEntry(node: BlockNode): boolean {
	return setOpen(node, true);
}

/** Closes the entry `node` is in, when it is open, and says whether it did. */
export function closeEntry(node: BlockNode): boolean {
	return setOpen(node, false);
}

function setOpen(node: BlockNode, open: boolean): boolean {
	const head = entryHeadOf(node);
	if (head === null || head.classList.contains('open') === open) return false;
	head.classList.toggle('open', open);
	markOpen(head.parentElement!);
	return true;
}

/**
 * Each block wears its entry's `open`, read from the heading above it: a block that joins an open entry is open. Each
 * heading says so on its control (`aria-expanded`), and wears `has-more` when compact days would put part of its entry
 * away (`hidesMore`).
 */
function markOpen(entries: Element): void {
	let open = false;
	for (const node of entries.children) {
		if (!node.classList.contains('entry-head')) {
			node.classList.toggle('open', open);
			continue;
		}
		open = node.classList.contains('open');
		node.classList.toggle('has-more', hidesMore(node));
		node.querySelector(':scope > .entry-open')?.setAttribute('aria-expanded', String(open));
	}
}

/**
 * Whether compact days put part of the entry headed by `head` away: a block past its first, or past the first part of
 * that block, or a first part longer than the two lines shown. The last is a measure, so it is taken again whenever the
 * page's width or type may have changed it (`markEntries`); with nothing laid out, as in a test, it is never so.
 */
function hidesMore(head: Element): boolean {
	const blocks: Element[] = [];
	for (let n = head.nextElementSibling; n !== null && !n.classList.contains('entry-head'); n = n.nextElementSibling) {
		if (!n.classList.contains('draft')) blocks.push(n);
	}
	if (blocks.length > 1 || (blocks[0]?.children.length ?? 0) > 1) return true;
	const lead = blocks[0]?.firstElementChild;
	if (lead == null || typeof getComputedStyle !== 'function') return false;
	return lead.scrollHeight > 2 * parseFloat(getComputedStyle(lead).lineHeight) + 1;
}

/** Every day on `sheet` marked again (`markOpen`): after the page's width or type changed what two lines hold. */
export function markEntries(sheet: Element): void {
	for (const entries of sheet.querySelectorAll(':scope > .day > .entries')) markOpen(entries);
}

/**
 * The line under a day (GM, 2026-12-15): what can be added to the day stands on the line itself and takes no room. At
 * rest the stylesheet shows one faint plus; pointing at the line, or focusing into it, shows Entry (no time: its title
 * holds it) and an entry timed now, whose label is the time itself (`tellTime`). Add a page, for days skipped under this
 * one, joins it at the line's end (`layout`, feed.ts). A day that takes no writing (`writable` false: its page breaks
 * the rules) keeps the line for that alone.
 */
function addZone(writable: boolean): HTMLElement {
	if (!writable) return el('div', [], { class: 'add-zone' });
	const entry = el('button', [icon('plus'), el('span', [say('journal.view.add.entry')], { class: 'add-label' })], {
		type: 'button', class: 'add-entry', 'data-timed': 'false', 'aria-label': say('journal.view.day.add'),
	});
	const timed = el('button', [icon('plus'), el('span', [], { class: 'add-label' })], { type: 'button', class: 'add-entry', 'data-timed': 'true' });
	const zone = el('div', [entry, timed], { class: 'add-zone' });
	tellTime(zone);
	return zone;
}

/**
 * The timed way to add says the time it gives, and gives the time it says (`data-time`). Told again each time the line
 * is pointed at or focused (journal.ts), so the time is the minute the person looked at it, never the minute of the draw.
 */
export function tellTime(zone: Element, time = timeNow()): void {
	const timed = zone.querySelector<HTMLElement>('.add-entry[data-timed="true"]');
	if (timed === null || timed.dataset.time === time) return;
	timed.dataset.time = time;
	timed.querySelector('.add-label')!.textContent = time;
	timed.setAttribute('aria-label', say('journal.view.day.addTimed', { time }));
}

/** A broken day's blocks: nothing to tab to or tick, no control on them, and no hint to write. */
function readOnly(section: Element): void {
	for (const node of section.querySelectorAll('.block')) {
		node.removeAttribute('tabindex');
		node.removeAttribute('aria-describedby');
	}
	for (const box of section.querySelectorAll<HTMLInputElement>('input.todo')) box.disabled = true;
	for (const control of section.querySelectorAll('.entries button')) control.remove();
}

/** Kept through a patch and skipped over when placing: a draft, or an editor whose block changed. */
const pinned = (node: Element) => node.classList.contains('draft') || node.classList.contains('stale');

/** What a patch did; the tests read it. */
export type PatchStats =
	| { date: string; replacedDay: true }
	| { date: string; kept: number; added: number; removed: number; moved: number };

/**
 * Bring one day's elements in line with `day`, touching only what changed.
 * `fresh` marks new blocks for a moment: for the bot's changes, not the person's own. An entry the person's own change
 * put on the page is open instead, so what they have just written is not put away under compact days.
 */
export function patchDay(day: Day, section: Element | null, fresh: boolean, hintId: string): PatchStats | null {
	return place(day, section, fresh ? 'fresh' : 'open', hintId);
}

/** `patchDay`, and a day's first drawing (`mark` null: a drawing is not a change, so nothing is marked). */
function place(day: Day, section: Element | null, mark: 'fresh' | 'open' | null, hintId: string): PatchStats | null {
	if (section === null) return null;
	// A page that appeared or went, or started or stopped breaking the rules, is drawn anew.
	if (section.classList.contains('gap') === hasPage(day) || section.classList.contains('broken') !== isBroken(day)) {
		const drawn = daySection(day, hintId);
		// A day the person removed here stays on the sheet as one with no page, so Undo's patch finds it.
		if (section.classList.contains('placed')) drawn.classList.add('placed');
		// A page the person's own change brought (their first entry on it, or an Undo): its entries are open.
		if (mark === 'open') for (const head of drawn.querySelectorAll<BlockNode>('.entry-head')) openEntry(head);
		section.replaceWith(drawn);
		return { date: day.date, replacedDay: true };
	}
	// Still no page: a gap has nothing to patch.
	if (!hasPage(day)) return { date: day.date, kept: 0, added: 0, removed: 0, moved: 0 };
	const body = section.querySelector('.entries')!;
	const blocks = writingOf(day);
	const wanted = new Set(blocks.map((b) => b.key));
	const old = new Map<string, BlockNode>();
	const stats = { date: day.date, kept: 0, added: 0, removed: 0, moved: 0 };
	// Gone blocks leave first, so nothing that stays is ever moved round them (a move blurs a focused editor).
	for (const node of [...body.children] as BlockNode[]) {
		if (node.classList.contains('draft')) continue;
		if (wanted.has(node.dataset.key!)) old.set(node.dataset.key!, node);
		else if (isEditing(node)) node._editor!.stale(day);
		else {
			node.remove();
			stats.removed += 1;
		}
	}
	let prev: Element | null = null;
	for (const b of blocks) {
		let node = old.get(b.key);
		if (node === undefined) {
			node = blockElement(day.date, b, hintId);
			if (mark === 'fresh' || (mark === 'open' && node.classList.contains('entry-head'))) node.classList.add(mark);
			stats.added += 1;
		} else {
			old.delete(b.key);
			setRange(node, day.date, b);
			stats.kept += 1;
		}
		let next: Element | null = prev === null ? body.firstElementChild : prev.nextElementSibling;
		while (next !== null && next !== node && pinned(next)) next = next.nextElementSibling;
		if (next !== node) {
			if (node.isConnected) stats.moved += 1;
			body.insertBefore(node, next);
		}
		prev = node;
	}
	// Writing a new entry hides Add an entry; once that entry is saved or gone, it is back. Read from the page, since a
	// save patches the day without the draft knowing (GM, 2026-11-19).
	section.classList.toggle('drafting', section.querySelector('.entry-draft') !== null);
	markOpen(body);
	if (isBroken(day)) readOnly(section);
	return stats;
}
