// WRITING IN PLACE. A block becomes editable where it stands, in its own type and its own box, so nothing on the page
// moves when an editor opens, and bold shows as bold. On Done, Esc, ⌘↵, Enter or leaving the block, what is on screen
// is read back as a tree (`dom-tree.ts`), written as Markdown (the vendored serializer), checked to read back the
// same, and sent as one edit. Every saved edit can be undone (`undo.ts`).
//
// One session at a time per mount, held on the mount's page (`host.sessions`), never in this module. A session is
// the same whether it edits a block, a new paragraph or a new entry; only its spec differs (`session.ts` § Spec).
import { blocksMarkdown, parseMarkdown } from '../vendor/markdown/index.ts';
import type { Block, Day, Edit, EditResult } from './wire.ts';
import { warn } from './bar.ts';
import { placeCaret, placeCaretAtPoint, selection } from './caret.ts';
import { readBlocks, same } from './dom-tree.ts';
import { onBeforeInput, onInput, onKeyDown, toTodo } from './editor-keys.ts';
import type { BlockNode, Page, Session, Spec, Then, Where } from './session.ts';
import { say } from './words.ts';

export { isEditing } from './session.ts';

/** The writing under `root` as Markdown, or why it can't be saved as it looks. */
export function bodyMarkdown(root: Node): { md: string } | { problem: string } {
	const blocks = readBlocks(root);
	if (blocks.length === 0) return { md: '' };
	const md = blocksMarkdown(blocks);
	return same(parseMarkdown(md), blocks) ? { md } : { problem: say('journal.view.write.inexact') };
}

/**
 * The prompt ("Write…", "Title") shows only while the writing it sits in holds no text at all: on the writing itself, or on
 * its first line. A line the browser leaves holding a stray break after a join, or a new line made by Enter, never shows
 * it. Kept by the editor as the person types (`data-blank`), since a stylesheet cannot tell text from a break.
 */
export function markBlank(editable: HTMLElement): void {
	const empty = (editable.textContent ?? '') === '';
	for (const p of [editable, ...editable.querySelectorAll<HTMLElement>('[data-placeholder]')]) {
		if (!p.hasAttribute('data-placeholder')) continue;
		if (empty && (p === editable || p === editable.firstElementChild)) p.setAttribute('data-blank', '');
		else p.removeAttribute('data-blank');
	}
}

export function startSession(node: BlockNode, host: Page, spec: Spec, at: Where = 'end'): Session {
	const { bar, sessions } = host;
	const open = sessions.current;
	if (open !== null && open.node !== node) void open.finish({ then: 'stay' });
	const listening = new AbortController();
	const s: Session = {
		node, host, spec, kind: spec.kind, root: spec.root ?? node, busy: false, saving: null,
		canTitle: () => spec.addTitle !== undefined && spec.canTitle?.() === true,
		timed: () => (spec.setTimed === undefined ? null : spec.timed?.() ?? null),
		focus(where = 'end') {
			if (typeof where === 'object') {
				const { x, y } = where;
				const hit = spec.editables().find((e) => e.contains(document.elementFromPoint(x, y)));
				if (hit !== undefined) {
					hit.focus({ preventScroll: true });
					if (placeCaretAtPoint(x, y, hit)) return;
				}
				where = 'end';
			}
			const first = spec.focusTarget?.() ?? (where === 0 ? spec.editables()[0] : spec.editables().at(-1));
			if (first === undefined) return;
			first.focus({ preventScroll: true });
			placeCaret(first, where);
		},
		act, arm, finish, save, remove, stale,
		discard() {
			close();
			spec.restore();
		},
	};
	node._editor = s;
	sessions.current = s;
	node.classList.add('editing');
	for (const e of spec.editables()) arm(e);
	node.addEventListener('focusout', (e) => {
		if (!(e.relatedTarget instanceof Node && node.contains(e.relatedTarget)) && !bar.inBar(e.relatedTarget)) void finish({ then: 'stay' });
	}, { signal: listening.signal });
	bar.showBar(s);
	s.focus(at);
	// Keep the writing clear of the bar, without moving the page when it already is.
	node.scrollIntoView({ block: 'nearest' });
	return s;

	function arm(e: HTMLElement): void {
		// Once: a field shown later is armed by whoever shows it, and a second arming would hear every key twice.
		if (e.getAttribute('contenteditable') === 'true') return;
		markBlank(e);
		e.contentEditable = 'true';
		e.setAttribute('role', 'textbox');
		e.setAttribute('aria-multiline', String(e === s.root && s.kind !== 'heading'));
		e.addEventListener('keydown', (ev) => onKeyDown(ev, s), { signal: listening.signal });
		e.addEventListener('beforeinput', (ev) => onBeforeInput(ev, s), { signal: listening.signal });
		e.addEventListener('input', (ev) => {
			onInput(ev as InputEvent, s);
			markBlank(e);
		}, { signal: listening.signal });
	}

	function close(): void {
		listening.abort();
		for (const e of [node, ...node.querySelectorAll('[contenteditable=true]')].filter((x) => x.getAttribute('contenteditable') === 'true')) {
			e.removeAttribute('contenteditable');
			e.removeAttribute('role');
			e.removeAttribute('aria-multiline');
		}
		node.classList.remove('editing', 'stale', 'busy');
		node._editor = null;
		if (sessions.current === s) sessions.current = null;
		bar.hideBar(s);
	}

	function act(name: string, restore = () => {}): void {
		const target = spec.editables().find((e) => e.contains(selection().anchorNode)) ?? spec.editables().at(-1);
		target?.focus({ preventScroll: true });
		restore();
		if (name === 'bold' || name === 'italic') document.execCommand(name);
		else if (name === 'link') link();
		else if (name === 'todo') toTodo(s);
		else if (name === 'title') {
			spec.addTitle?.();
			bar.showBar(s);
		}
		else if (name === 'notime' || name === 'addtime') {
			spec.setTimed?.(name === 'addtime');
			bar.showBar(s);
		}
		else if (name === 'ask') host.ask(node);
		else if (name === 'remove') remove();
		else if (name === 'done') void finish({ then: 'self' });
	}

	function link(): void {
		const sel = selection();
		const inLink = sel.anchorNode?.parentElement?.closest('a, [data-href]');
		if (inLink && node.contains(inLink)) return void document.execCommand('unlink');
		if (sel.isCollapsed) return bar.say(warn(say('journal.view.write.linkSelect')));
		bar.askLink((url) => {
			if (!/^(https?:\/\/\S+|mailto:\S+)$/.test(url)) return bar.say(warn(say('journal.view.write.linkAddress')));
			document.execCommand('createLink', false, url);
		});
	}

	/**
	 * Save what is on screen; `then` says where the person goes next. Resolves null once nothing is left unsaved (saved,
	 * or nothing to save), else why not; a save already on its way is waited for, never sent twice.
	 */
	async function finish({ then = 'stay' }: { then?: Then } = {}): Promise<string | null> {
		if (node._editor !== s) return null;
		if (s.saving !== null) return s.saving;
		const r = spec.read();
		if ('problem' in r) {
			bar.say(warn(r.problem));
			return r.problem;
		}
		if (r.edit === null) {
			close();
			spec.restore();
			land(then, Number(node.dataset.start));
			return null;
		}
		return save(r.edit, then);
	}

	function save(edit: Edit, then: Then, landing: number | null = null): Promise<string | null> {
		s.busy = true;
		node.classList.add('busy');
		s.saving = host.edit(edit).then((res) => {
			s.busy = false;
			s.saving = null;
			node.classList.remove('busy');
			// Discarded while it was on its way (`leave()`, `unmount()`): the answer is recorded, nothing reopens.
			const open = node._editor === s;
			if (res.ok) {
				// The places this edit names are the page's as it stood: read where the save put them before the page is patched.
				const moved = idShift(node.parentElement, res.day);
				const placed = 'start' in edit ? { ...edit, start: moved(edit.start), end: moved(edit.end) } : edit;
				if (open) close();
				node.remove();
				host.patch(res.day, false);
				host.undo(res.undo, say(edit.op === 'remove' || ('after' in edit && edit.after === '') ? 'journal.view.deleted' : 'journal.view.saved'));
				if (open) land(then, landing === null ? spec.landing({ edit: placed, res }) : moved(landing));
				return null;
			}
			if (res.day) host.patch(res.day);
			if (open) refused(res);
			return res.reason;
		});
		return s.saving;
	}

	function land(then: Then, start: number): void {
		const here = Number.isNaN(start) ? null : host.blockAt(node.dataset.date!, start);
		const next = here?.nextElementSibling as BlockNode | null | undefined;
		if (then === 'self') here?.focus();
		// After a heading: its first paragraph, or a new one when the entry has none.
		else if (then === 'next' && next?.classList.contains('block') && !next.classList.contains('entry-head')) host.open(next, 0);
		else if (then === 'next' && here !== null) host.draftAfter(here);
		else if (then === 'prevEnd' && s.prev?.isConnected) host.open(s.prev, 'end');
		else if (typeof then === 'number' && here !== null) host.open(here, then);
	}

	function remove(): void {
		const above = node.previousElementSibling;
		s.prev = above?.classList.contains('block') ? above as BlockNode : null;
		if (spec.remove) return spec.remove(s);
		s.root.replaceChildren();
		void finish({ then: 'prevEnd' });
	}

	function refused(res: Extract<EditResult, { ok: false }>): void {
		sessions.current = s;
		bar.showBar(s);
		s.focus();
		if (res.status !== 409 || spec.rebase === undefined) return host.notify(res.reason, 'error');
		const now = blockAtStart(res.day, node);
		bar.clash(res.reason, now, () => rebase(now, 'mine'), () => rebase(now, 'theirs'));
	}

	/** The block changed on disk while open: the words stay, and the person chooses. */
	function stale(day: Day): void {
		node.classList.add('stale');
		if (spec.rebase === undefined) return bar.say(warn(say('journal.view.clash.around')));
		const now = blockAtStart(day, node);
		bar.clash(say('journal.view.clash.changed'), now, () => rebase(now, 'mine'), () => rebase(now, 'theirs'));
	}

	function rebase(now: Block | null, which: 'mine' | 'theirs'): void {
		// The proof's own behaviour: the choice is offered only with a block to rebase onto (`clash` draws no buttons otherwise).
		if (now === null) return;
		node.parentElement?.querySelector(`.block[data-key="${now.key}"]:not(.editing)`)?.remove();
		spec.rebase?.(now, which);
		node.classList.remove('stale');
		bar.say();
		s.focus();
	}
}

const blockAtStart = (day: Day | null, node: BlockNode): Block | null =>
	day?.blocks.find((b) => b.start === Number(node.dataset.start)) ?? null;

/**
 * Where a save put the places of a day's file that the page was holding. A save stores the id of each entry that has
 * none, at the end of its heading line, before it makes its change (`withIds`, format/entries.ts): each such line above a
 * place moves it down by the marker written. The page is never sent a marker, so it is counted, not read: what a heading's
 * line holds past its words. `entries` is the day's blocks as drawn before the save, `day` the save's answer.
 */
function idShift(entries: Element | null, day: Day): (offset: number) => number {
	const marker = (b: Pick<Block, 'start' | 'end' | 'text'>) => b.end - b.start - b.text.length;
	const now = new Map(day.blocks.map((b) => [b.key, marker(b)]));
	const grown = ([...(entries?.children ?? [])] as BlockNode[]).filter((n) => n.classList.contains('entry-head') && n._text !== undefined).map((n) => {
		const had = marker({ start: Number(n.dataset.start), end: Number(n.dataset.end), text: n._text! });
		return { end: Number(n.dataset.end), by: (now.get(n.dataset.key!) ?? had) - had };
	});
	return (offset) => grown.reduce((at, g) => (g.end <= offset ? at + g.by : at), offset);
}
