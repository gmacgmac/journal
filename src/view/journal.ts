// The Journal's view: a running journal of days, or one day, on one page, kept live, written in place.
// `mountJournal(root, host)` draws only inside `root` and talks to the world only through `host`, the contract's `PluginHost` (spec § The view):
//   host.api        its own routes, `days`, `pages` and `edit` (`wire.ts`)
//   host.store      the place: the view, and the day in it (`place.ts`); the Journal's own options (`options.ts`)
// and focus.ts marks focus a pointer gave, so the ring shows only for Tab.
//   host.events     `{ date }` when a day file changes, from anyone; `{}` to read every day shown again
//   host.chat.add   a block, as a chip, from the writing bar's Add to chat; an entry or a day, from its own mark on the page
//   host.notify     a refused save, tick or undo, and a reveal it cannot show
//   host.confirm    from `leave()` (`leave.ts`), and before a whole day is removed
//   host.savePdf    Save as PDF…, when the host can save one (`pdf.ts`)
//   host.pageChanged  once the first draw settles, then each time `pageChip()` would answer something else
//   host.header     where given, the controls as a list the app draws in the pane's header (`header.ts`); without it,
//                   the Journal's own toolbar (`toolbar.ts`)
// Inside, the pieces are:
//   views.ts    what is on the sheet: the running journal (feed.ts) or one day, and the place kept (place.ts)
//   toolbar.ts  the view, the day, Add a page, Save as PDF and the options: one list made from the place
//   header.ts   that list in the app's header, the options in the app's cog
//   options.ts  the face, where the date stands, and compact days: kept, and worn by the root for the stylesheet
//   days.ts     draws days and patches only what changed
//   editor.ts   writing in place, with specs.ts (blocks) and drafts.ts (new writing)
//   undo.ts     the undo stack and its toast
//   bar.ts      the writing bar
// and `page` below is what every writing session talks to. Everything a mount knows lives in this call: two mounts in
// one page share nothing, and once unmounted nothing that answers late acts.
import { entryOf, isDate, localToday } from '../format/index.ts';
import { blocksMarkdown } from '../vendor/markdown/index.ts';
import type { PluginHost, PluginView } from '../vendor/plugin-host/plugin-host.ts';
import { createBar } from './bar.ts';
import { createDayPicker } from './day-picker.ts';
import { placeCaret } from './caret.ts';
import { blockChip, canStage, daysChip, entryChips } from './chips.ts';
import { readBlocks } from './dom-tree.ts';
import { draftAfter, entryDraft, type EntryPlace } from './drafts.ts';
import { closeEntry, markEntries, openEntry, tellTime, writingOf } from './days.ts';
import { createDrag } from './drag.ts';
import { createOptions } from './options.ts';
import { createSavePdf, pdfSaverOf, type PdfSaver } from './pdf.ts';
import { drawView } from './draw.ts';
import { trackFocusSource } from './focus.ts';
import { isEditing, startSession } from './editor.ts';
import { createLeave } from './leave.ts';
import { readReveal } from './reveal.ts';
import { entryHeadOf, type BlockNode, type Page } from './session.ts';
import { bodySpec, headingSpec, timeNow } from './specs.ts';
import { createHeader } from './header.ts';
import { createToolbar, type ToolbarActions } from './toolbar.ts';
import { createUndo } from './undo.ts';
import { createViews } from './views.ts';
import { createRoutes } from './wire.ts';
import { say } from './words.ts';

export function mountJournal(root: HTMLElement, host: PluginHost): PluginView {
	const saver = pdfSaverOf(host);
	const live = { on: true };
	const actions: ToolbarActions = {
		view: (v) => void (v === views.place.view ? undefined : v === 'journal' ? views.showJournal() : views.showDay(views.place.date ?? localToday())),
		go: (date) => void views.showDay(date),
		add: (date) => void addPage(date),
		pick: (at, ask, then) => picker.calendar(at, { ...ask, onPick: then }),
		day: (at, value, then) => picker.day(at, value, then),
		...(saver === null ? {} : { pdf: (at) => pdf!.open(at) }),
		options: (at) => options.open(at),
	};
	// The app's header, where the host gives one: then the Journal draws no toolbar row of its own.
	const header = host.header === undefined ? null : createHeader(host.header, actions, live);
	const toolbar = header === null ? createToolbar(actions) : null;
	const controls = header ?? toolbar!;
	const parts = drawView(root, toolbar?.el ?? null);
	const { paper, sheet, hintId } = parts;
	const routes = createRoutes(host.api);
	const picker = createDayPicker(root, paper, routes, localToday);
	const options = createOptions({ store: host.store, root, picker });
	const notify = (text: string, tone: 'info' | 'error' = 'error') => void (live.on && host.notify(text, tone));
	// The marks that add an entry or a day to the chat are drawn on every page; the stylesheet shows them only on a root
	// that wears this, so a host with nowhere to stage a chip offers none.
	if (canStage(host)) root.setAttribute('data-chat', '');

	const page: Page = {
		edit: (e) => routes.edit(e),
		patch(day, fresh = true) {
			if (live.on) views.patch(day, fresh);
		},
		async refresh(date) {
			const r = await routes.days(date, date);
			if (r.ok && r.days[0] !== undefined) page.patch(r.days[0]);
		},
		undo: (u, label) => undo.push(u, label),
		relayout: () => void (live.on && views.relayout()),
		blockAt: (date, start) => sheet.querySelector<BlockNode>(`.block[data-date="${date}"][data-start="${start}"]:not(.draft)`),
		// Focus is never left on nothing: the block, else the last one of its day before it, else the day, else the sheet.
		focusAt(date, start) {
			const day = sheet.querySelector<HTMLElement>(`.day[data-date="${date}"]`);
			const earlier = day === null ? [] : [...day.querySelectorAll<BlockNode>('.block:not(.draft)')].filter((b) => Number(b.dataset.start) < start);
			const target = page.blockAt(date, start) ?? earlier.at(-1) ?? day ?? sheet;
			if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
			target.focus();
		},
		open(node, at = 'end') {
			if (node.classList.contains('draft')) return null;
			return startSession(node, page, node.classList.contains('entry-head') ? headingSpec(node) : bodySpec(node), at);
		},
		draftAfter: (anchor) => draftAfter(anchor, page),
		/** "Add to chat" in the writing bar: this block, as a chip the host resolves when it is sent. */
		ask(node) {
			if (node._text === undefined) return notify(say('journal.view.chip.unsaved'), 'info');
			host.chat.add(blockChip(node, node._text));
		},
		notify,
		bar: createBar(parts.bar),
		sessions: { current: null },
		hintId,
	};
	/** The chip for the days on show: the recent days or the one day, never counting an older page below them; null before any. */
	function pageChip() {
		const { range } = views;
		if (range === null) return null;
		return daysChip(range, [...views.shown.values()].filter((d) => d.date >= range.from && d.date <= range.to));
	}
	/**
	 * What `pageChip()` answered when the host was last told, as JSON; undefined until the first draw settles. Views say a
	 * change to what is on show often (every patch, every scroll that moves the place); the host is told only when the
	 * chip is not what it was, so its Add to chat follows the chip and nothing else.
	 */
	let toldChip: string | undefined;
	function chipMayHaveChanged(): void {
		if (!live.on || toldChip === undefined) return;
		const now = JSON.stringify(pageChip());
		if (now === toldChip) return;
		toldChip = now;
		host.pageChanged();
	}
	const views = createViews({ paper, sheet, routes, page, controls, store: host.store, live, notify, onShow: chipMayHaveChanged });
	const undo = createUndo(page, parts.toast, root);
	/**
	 * A saved PDF is set in the face the page wears: the element for paper is given the root's `data-face`, which its
	 * rules read as the page's do (`src/view/css/print.css`), and the host's own face, which black on white is not
	 * otherwise given (only a print in the theme carries the host's properties, `printContent`).
	 */
	const inFace = (save: PdfSaver): PdfSaver => (ask) => {
		const paged = ask.content as HTMLElement;
		paged.dataset.face = options.now.face;
		const hostFace = typeof getComputedStyle === 'function' ? getComputedStyle(root).getPropertyValue('--host-font').trim() : '';
		if (hostFace !== '') paged.style.setProperty('--host-font', hostFace);
		return save(ask);
	};
	const pdf = saver === null ? null : createSavePdf({
		saver: inFace(saver), routes, picker, live, notify, store: host.store, source: root,
		dayOnScreen: () => views.place.date ?? localToday(),
		today: localToday,
		busy: (on) => controls.saving(on),
	});
	const drag = createDrag({ root, paper, sheet, page, day: (date) => views.shown.get(date), undo: (u, label) => undo.push(u, label), live });
	const offFocus = trackFocusSource(root);
	const { unsaved, leave } = createLeave(page, (ask) => host.confirm(ask), live);

	/** A day's blocks as saved, in order: what a draft is not. */
	const writtenIn = (entries: Element) => [...entries.children].filter((n) => n.classList.contains('block') && !n.classList.contains('draft'));

	/** Ticking a to-do outside the editor saves at once, read back from the page like any edit. */
	async function tick(box: HTMLInputElement): Promise<void> {
		const node = box.closest<BlockNode>('.block')!;
		const after = blocksMarkdown(readBlocks(node));
		const { date, start, end } = node.dataset;
		const at = [...node.querySelectorAll('input.todo')].indexOf(box);
		// The block is found again by its place among its day's blocks, not by its offset: the first save of a day that
		// holds no stored ids writes them (`idShift`, editor.ts, counts the same move for the caret), and a tick adds no block.
		const entries = node.parentElement!;
		const nth = writtenIn(entries).indexOf(node);
		const r = await page.edit({ op: 'replace', date: date!, start: Number(start), end: Number(end), before: node._text ?? '', after });
		if (r.day) page.patch(r.day, false);
		// The block is drawn again, so the box that had focus is a new one: focus goes to the one at its place.
		const same = writtenIn(entries)[nth]?.querySelectorAll<HTMLInputElement>('input.todo')[at];
		if (same !== undefined) same.focus();
		else page.focusAt(date!, Number(start));
		if (r.ok) undo.push(r.undo, say(box.checked ? 'journal.view.ticked' : 'journal.view.unticked'));
		else {
			box.checked = !box.checked;
			notify(r.reason);
		}
	}

	/**
	 * Removes every entry on `date`, after the person says yes on the pane: the page keeps only its date line, which shows as
	 * a day with no page. One edit, so one Undo puts the whole day back.
	 */
	async function removeDay(date: string): Promise<void> {
		const day = views.shown.get(date);
		const writing = day === undefined ? [] : writingOf(day);
		if (day === undefined || writing.length === 0) return;
		const count = writing.filter((b) => entryOf(b.text) !== null).length;
		const yes = await host.confirm({
			heading: say('journal.view.day.removeHeading', { date: day.title }),
			body: say('journal.view.day.removeBody', { count: count === 1 ? say('journal.view.day.entry') : say('journal.view.day.entries', { count }) }),
			confirm: say('journal.view.day.removeConfirm'),
		});
		if (!yes || !live.on) return;
		// Writing open on the page is saved first, so the day removed is the day as it is.
		if (page.sessions.current !== null && (await page.sessions.current.finish({ then: 'stay' })) !== null) return;
		const now = views.shown.get(date) ?? day;
		// The engine clears the day it was shown: with no version to name there is nothing to clear.
		if (writingOf(now).length === 0 || now.version === null) return;
		// The day stays on the sheet as one with no page, so Undo's patch finds it and the journal does not close up round it.
		const section = () => sheet.querySelector<HTMLElement>(`.day[data-date="${date}"]`);
		section()?.classList.add('placed');
		const r = await page.edit({ op: 'clear', date, version: now.version });
		if (r.day) page.patch(r.day, false);
		if (r.ok) undo.push(r.undo, say('journal.view.day.removed'));
		else {
			// Refused: the day keeps its page, so it is no placed gap.
			if (!section()?.classList.contains('gap')) section()?.classList.remove('placed');
			notify(r.reason);
		}
	}

	/** A new entry on `date`'s page (made when it has none), wherever the day is. */
	async function addPage(date: string): Promise<void> {
		const section = await views.reach(date);
		if (section === null || section.classList.contains('broken')) return;
		section.scrollIntoView({ block: 'start', behavior: 'smooth' });
		entryDraft(section, page, { time: null });
	}

	/** A new entry in `day`, from one of the day's own ways to add; the day's controls, shown by a press, are put away. */
	function addEntry(day: HTMLElement, place: EntryPlace): void {
		day.classList.remove('revealed');
		entryDraft(day, page, place);
	}

	/**
	 * + time: the entry's heading opens for writing with the time now in the time's place, the caret in it, so it is
	 * right at once or put right; it is saved as any change to a heading is. The time's place was hidden when the
	 * session armed its fields, so it is armed here.
	 */
	function giveTime(head: BlockNode): void {
		const session = page.open(head);
		const time = head.querySelector<HTMLElement>('.time');
		if (session === null || time === null) return;
		session.act('addtime');
		session.arm(time);
		time.focus({ preventScroll: true });
		placeCaret(time, 'end');
	}

	/**
	 * Add to chat, from an entry's mark or a day's: writing open on the page is saved first, so what is staged is what
	 * the file holds; then the entry's chips (`entryChips`), or the day's one, go to the host. More than a message
	 * carries is said, never staged in part.
	 */
	async function stage(mark: HTMLElement): Promise<void> {
		if (page.sessions.current !== null && (await page.sessions.current.finish({ then: 'stay' })) !== null) return;
		if (!live.on || !mark.isConnected) return;
		const head = mark.closest<BlockNode>('.entry-head');
		const date = mark.closest<HTMLElement>('.day')!.dataset.date!;
		const day = views.shown.get(date);
		const chips = head !== null ? entryChips(head) : day === undefined ? [] : [daysChip({ from: date, to: date }, [day])];
		if (chips === null || chips.includes(null)) return notify(say('journal.view.chip.tooMuch'), 'info');
		for (const chip of chips) if (chip !== null) host.chat.add(chip);
	}

	sheet.addEventListener('click', (e) => {
		const t = e.target as Element;
		// The drag handle is the drag's alone (drag.ts): a press on it never opens the heading.
		if (t.closest('.drag-handle') !== null) return;
		const gap = t.closest<HTMLElement>('.gap-add');
		if (gap !== null) {
			const { from, to } = gap.dataset as { from: string; to: string };
			gap.closest('.day')?.classList.remove('revealed');
			// One day skipped: that is the day. More: the days skipped, to pick one.
			if (from === to) return void addPage(from);
			return picker.strip(gap, from, to, (date) => void addPage(date));
		}
		if (t.closest('.feed-more') !== null) return void views.readOlder();
		// WHERE NOTHING CAN HOVER, A PRESS SHOWS A DAY'S CONTROLS (`revealed`; sheet.css, writing.css): on its date line, or
		// on the line under it. One day at a time, and a press there again puts them away.
		const bare = t.closest('button') === null ? t.closest<HTMLElement>('.day:not(.gap) > header, .day > .add-zone') : null;
		if (bare !== null) {
			const day = bare.parentElement!;
			const show = !day.classList.contains('revealed');
			for (const other of sheet.querySelectorAll('.day.revealed')) other.classList.remove('revealed');
			day.classList.toggle('revealed', show);
			return;
		}
		const remove = t.closest<HTMLElement>('.day-remove');
		if (remove !== null) return void removeDay(remove.closest<HTMLElement>('.day')!.dataset.date!);
		const chat = t.closest<HTMLElement>('.to-chat');
		if (chat !== null) return void stage(chat);
		// In Day, a day with no page is a blank page: a press anywhere on it starts writing.
		if (views.place.view === 'day' && t.closest('button, a, input') === null) {
			const blank = sheet.querySelector<HTMLElement>('.day.gap:not(.drafting)');
			if (blank !== null && (t === sheet || blank.contains(t))) return void entryDraft(blank, page, { time: null });
		}
		// A page that breaks the rules is read only: the engine would refuse every write to it.
		if (t.closest('.day.broken') !== null) return;
		// The line under a day: an entry with no time, or one at the time its label says (`tellTime`).
		const add = t.closest<HTMLElement>('.add-entry');
		if (add !== null) return addEntry(add.closest<HTMLElement>('.day')!, { time: add.dataset.timed === 'true' ? add.dataset.time ?? timeNow() : null });
		const insert = t.closest<HTMLElement>('.entry-insert');
		if (insert !== null) return addEntry(insert.closest<HTMLElement>('.day')!, { time: null, before: insert.closest<BlockNode>('.entry-head') });
		const addTime = t.closest<HTMLElement>('.add-time');
		if (addTime !== null) return giveTime(addTime.closest<BlockNode>('.entry-head')!);
		// Compact days: the entry's own control opens it, or closes it again.
		const toggle = t.closest<HTMLElement>('.entry-open');
		if (toggle !== null) {
			const head = toggle.closest<BlockNode>('.entry-head')!;
			return void (closeEntry(head) || openEntry(head));
		}
		const node = t.closest<BlockNode>('.block');
		if (node === null || isEditing(node) || t.closest('a') !== null) return;
		if (t.matches('input.todo')) return void tick(t as HTMLInputElement);
		// Compact days: a press on a closed entry opens it and writes nothing (`openEntry`).
		if (options.now.days === 'compact' && openEntry(node)) return;
		page.open(node, { x: e.clientX, y: e.clientY });
	});
	sheet.addEventListener('keydown', (e) => {
		const t = e.target as BlockNode;
		if (drag.busy || t.closest?.('.drag-handle') != null) return;
		// Compact days: Esc closes the open entry focus is in, when nothing is being written; focus goes to its control, since
		// what had it may now be put away.
		if (e.key === 'Escape' && !e.defaultPrevented && options.now.days === 'compact' && page.sessions.current === null) {
			const block = t.closest?.<BlockNode>('.block');
			if (block == null || !closeEntry(block)) return;
			e.preventDefault();
			const head = entryHeadOf(block)!;
			(head.classList.contains('has-more') ? head.querySelector<HTMLElement>(':scope > .entry-open')! : head).focus();
			return;
		}
		// A key the writing already took (its Enter can close this very block) is not a request to open it.
		if (e.defaultPrevented || e.key !== 'Enter' || !t.classList?.contains('block') || isEditing(t)) return;
		if (t.closest('.day.broken') !== null) return;
		e.preventDefault();
		if (options.now.days === 'compact' && openEntry(t)) return;
		page.open(t);
	});
	sheet.addEventListener('animationend', (e) => (e.target as Element).classList.remove('fresh'));
	/**
	 * The entry the pointer is on: its heading wears `pointed` while the pointer is on any of its blocks, so its marks
	 * show. The plus over an entry is not the entry: it stands between two.
	 */
	let pointed: BlockNode | null = null;
	function point(to: BlockNode | null): void {
		if (to === pointed) return;
		pointed?.classList.remove('pointed');
		to?.classList.add('pointed');
		pointed = to;
	}
	sheet.addEventListener('pointerover', (e) => {
		const t = e.target as Element;
		const block = t.closest('.entry-insert') === null ? t.closest<BlockNode>('.block') : null;
		point(block === null ? null : entryHeadOf(block));
		const zone = t.closest('.add-zone');
		if (zone !== null) tellTime(zone);
	});
	sheet.addEventListener('pointerleave', () => point(null));
	sheet.addEventListener('focusin', (e) => {
		const zone = (e.target as Element).closest('.add-zone');
		if (zone !== null) tellTime(zone);
	});
	const onScroll = () => views.scrolled();
	paper.addEventListener('scroll', onScroll, { passive: true });
	// What two lines hold changes with the page's width and type: each entry's `has-more` is measured again (`markEntries`).
	const resized = typeof ResizeObserver === 'function' ? new ResizeObserver(() => markEntries(sheet)) : null;
	resized?.observe(sheet);

	const offEvents = host.events(({ ref }) => {
		if (Object.keys(ref).length === 0) return void views.reread();
		if (typeof ref.date === 'string' && isDate(ref.date)) void views.changed(ref.date);
	});

	/** Shows what `ref` names and marks it: the block with its key, the entry by its heading, or the day when that is gone. */
	async function reveal(ref: unknown): Promise<void> {
		const r = readReveal(ref);
		if (r === null) return notify(say('journal.view.reveal.unknown'), 'info');
		const one = 'from' in r ? (r.from === r.to ? r.from : null) : r.date;
		const section = one !== null ? await views.reach(one) : await views.reachRange(r as { from: string; to: string });
		if (section === null) return;
		const [attr, id] = 'entry' in r ? ['entry', r.entry] : 'key' in r && r.key !== null ? ['key', r.key] : [null, null];
		const block = attr !== null ? sheet.querySelector<BlockNode>(`.block[data-date="${one}"][data-${attr}="${id}"]`) : null;
		// Under compact days the block may be put away: its entry opens, so there is something to show.
		if (block !== null) openEntry(block);
		const target = block ?? section;
		target.scrollIntoView({ block: 'center', behavior: 'smooth' });
		target.classList.add('fresh');
	}

	// The host is told once the first draw settles, read or refused, and from then on whenever the chip changes.
	void views.open().finally(() => {
		if (!live.on) return;
		toldChip = JSON.stringify(pageChip());
		host.pageChanged();
	});

	return {
		unmount() {
			// Never asks and never saves (the host called `leave()` first): open writing is closed as it was.
			live.on = false;
			header?.dispose();
			picker.close();
			page.sessions.current?.discard();
			offEvents();
			undo.dispose();
			drag.dispose();
			views.dispose();
			offFocus();
			paper.removeEventListener('scroll', onScroll);
			resized?.disconnect();
			root.replaceChildren();
			root.classList.remove('journal');
			root.removeAttribute('data-chat');
		},
		unsaved,
		leave,
		pageChip,
		reveal: (ref) => void reveal(ref),
	};
}
