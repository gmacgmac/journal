// Writing that is not in the file yet. A draft is drawn where its writing will land, in the same columns, so saving
// it moves nothing; it is saved only once it has words, and an empty draft simply goes away.
//   paragraph  under an entry heading that has no writing yet; saved as an insert
//   entry      at the end of a day, its time filled in with now; the title is optional (Add title in the bar), and the
//              time can be taken off (No time: the title then holds the entry); saved as an entry, which also starts the
//              day's page when it has none. Or in front of another entry (`before`), with no time: saved there
// EVERY WAY IN LEAVES NOTHING EMPTY BEHIND (GM, 2026-12-15): a draft is on the page only, so one closed with no words,
// by Esc, Done or focus leaving it, saves nothing and is taken off again (`read` answers no edit, `restore` removes it).
import { entryHeading, entryOf } from '../format/index.ts';
import { bodyMarkdown, startSession } from './editor.ts';
import { el } from './render.ts';
import type { BlockNode, Page, Session } from './session.ts';
import { headingMarkdown, timeNow, timeSwitch } from './specs.ts';
import { say } from './words.ts';

const blank = () => el('p', [el('br')], { 'data-placeholder': say('journal.view.write.placeholder') });

/** A new paragraph after `anchor`, an existing block. */
export function draftAfter(anchor: BlockNode, host: Page): Session {
	const node: BlockNode = el('div', [blank()], { class: 'block draft', 'data-date': anchor.dataset.date! });
	anchor.after(node);
	return startSession(node, host, {
		kind: 'draft',
		editables: () => [node],
		read() {
			const r = bodyMarkdown(node);
			if ('problem' in r) return r;
			const { date, start, end } = anchor.dataset;
			return { edit: r.md === '' ? null : { op: 'insert', date: date!, start: Number(start), end: Number(end), before: anchor._text ?? '', text: r.md } };
		},
		restore: () => node.remove(),
		landing: ({ edit }) => ('end' in edit ? edit.end + 2 : NaN),
	}, 0);
}

/** Where a new entry goes, and when. */
export interface EntryPlace {
	/** Its time: now when absent; null for none, its title then holding it. */
	time?: string | null;
	/** The entry it goes in front of. Absent, it goes where its time puts it, or at the end of the day. */
	before?: BlockNode | null;
}

/** The first entry saved on the page after `node`, or null at the end of the day. */
function entryAfter(node: Element): BlockNode | null {
	let next = node.nextElementSibling as BlockNode | null;
	while (next !== null && !(next.classList.contains('entry-head') && next._text !== undefined)) next = next.nextElementSibling as BlockNode | null;
	return next;
}

/**
 * The page, for an entry written between two others. Its save names exact bytes (a `range`), which the engine refuses in
 * an undo's words when they have moved; here that refusal says what happened: the page changed round the writing. The
 * page is patched with the refusal, so saving again finds the place as it now is.
 */
const between = (host: Page): Page => ({
	...host,
	async edit(e) {
		const r = await host.edit(e);
		return e.op === 'range' && !r.ok && r.status === 409 ? { ...r, reason: say('journal.view.clash.around') } : r;
	},
});

/**
 * A new entry on `section`'s day: with a time (now, or the one given), or without one, its title then holding it. It is
 * drawn where it will land: at the end of the day, or in front of `before`.
 * IN FRONT OF ANOTHER ENTRY IS ONE EDIT, SO ONE UNDO: the engine's `entry` adds an entry with no time only at the end of
 * the day, and a `move` after it would be a second edit with a second undo. So the entry is sent as exact bytes put in
 * front of the next entry's heading (a `range` that names that heading as it stands on the page): the engine checks the
 * day's rules on it as on any edit, and refuses it when the heading is no longer there. An entry with no time may stand
 * anywhere (`placesFor`, format/entries.ts); once it is given a time its place is its time's, and it is saved as any
 * timed entry is.
 */
export function entryDraft(section: HTMLElement, host: Page, { time: at = timeNow(), before = null }: EntryPlace = {}): Session {
	let entries = section.querySelector<HTMLElement>('.entries');
	if (entries === null) {
		entries = el('div', [], { class: 'entries' });
		section.querySelector('header')!.after(entries);
	}
	const time = el('span', [at ?? timeNow()], { class: 'time', 'aria-label': say('journal.view.write.time') });
	const body = el('div', [blank()], { class: 'entry-body', 'aria-label': say('journal.view.write.entry') });
	// The title, once added, sits above the writing and outside it, as a heading's title does.
	const column = el('div', [body], { class: 'entry-column' });
	const node: BlockNode = el('div', [time, column], { class: 'block draft entry-draft', 'data-date': section.dataset.date! });
	entries.insertBefore(node, before);
	section.classList.add('drafting');
	let title: HTMLElement | null = null;
	function addTitle(): void {
		title = el('span', [el('br')], { class: 'title', 'data-placeholder': say('journal.view.write.title') });
		column.prepend(title);
		node._editor?.arm(title);
		title.focus();
	}
	const timing = timeSwitch(node, time, () => title, addTitle);
	/**
	 * Whether focus was still in the entry when it was last read to be saved: it was closed from inside (Esc, or Done,
	 * which keeps the writing's focus), not by focus going elsewhere. Read then, because closing the writing drops its
	 * focus before `restore` runs.
	 */
	let held = false;
	const session = startSession(node, before === null ? host : between(host), {
		kind: 'entry',
		root: body,
		editables: () => [time, title, body].filter((e): e is HTMLElement => e !== null && !e.hidden),
		focusTarget: () => body,
		read() {
			held = node.contains(document.activeElement);
			const r = bodyMarkdown(body);
			if ('problem' in r) return r;
			// Nothing written, not even a title: nothing to save, with a time or without.
			if (r.md === '' && (title === null || (title.textContent ?? '').trim() === '')) return { edit: null };
			const h = headingMarkdown(time, title);
			if ('problem' in h) return h;
			if (r.md === '' && h.title === null) return { edit: null };
			const next = before === null || h.time !== null ? null : entryAfter(node);
			if (next !== null) {
				const heading = entryHeading(null, h.title);
				const entry = r.md === '' ? heading : `${heading}\n\n${r.md}`;
				const text = next._text!;
				return { edit: { op: 'range', date: section.dataset.date!, start: Number(next.dataset.start), end: Number(next.dataset.end), before: text, after: `${entry}\n\n${text}` } };
			}
			return { edit: { op: 'entry', date: section.dataset.date!, time: h.time, title: h.title, text: r.md } };
		},
		restore() {
			// Closed from inside with nothing written: focus goes to the writing just above, or to the day's way to start,
			// so a keyboard keeps its place on the page. Focus that had already gone elsewhere is left where it went.
			const back = held ? (node.previousElementSibling ?? section.querySelector('.add-entry')) : null;
			const [sheet, after, before] = [section.parentElement, section.nextElementSibling, section.previousElementSibling];
			node.remove();
			// A day put on the journal only to write in, left unwritten, goes again (GM, 2026-11-09).
			section.classList.remove('drafting', 'placed');
			host.relayout();
			if (!held) return;
			// The day may be gone with its draft: focus then goes to the nearest day, and never to a node taken off the page.
			const control = (day: Element | null) => (day?.isConnected ? day.querySelector<HTMLElement>('button, [tabindex]') : null);
			const target = (back?.isConnected ? (back as HTMLElement) : null) ?? control(section) ?? control(after) ?? control(before) ?? sheet;
			if (target === null || !target.isConnected) return;
			if (target === sheet && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
			target.focus({ preventScroll: true });
		},
		landing({ edit, res }) {
			const blocks = res.day.blocks;
			if (edit.op === 'range') {
				// Its heading now starts where the next entry's did; its writing, when it has any, is the block after.
				const head = blocks.findIndex((b) => b.start === edit.start);
				const under = blocks[head + 1];
				return (under !== undefined && entryOf(under.text) === null ? under : blocks[head])?.start ?? NaN;
			}
			if (edit.op !== 'entry') return NaN;
			const heading = entryHeading(edit.time, edit.title);
			// With no time the new entry went at the end: the last with that heading.
			const at = edit.time === null ? blocks.findLastIndex((b) => b.text === heading) : blocks.findIndex((b) => b.text === heading);
			return (edit.text === '' ? blocks[at] : blocks[at + 1])?.start ?? NaN;
		},
		enter(target) {
			if (target === body) return false;
			(target === time && title !== null ? title : body).focus();
			return true;
		},
		canTitle: () => title === null,
		addTitle,
		timed: timing.timed,
		setTimed: timing.setTimed,
	}, 0);
	if (at === null) session.act('notime');
	return session;
}
