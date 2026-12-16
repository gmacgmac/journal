// A stand-in for the app's pane header (nclite `docs/plugins.md` § Panes), so the dev page shows the Journal in a host
// that gives `header` as well as in one that does not. It follows what § Panes says the header does, not nclite's
// component: one row of one height that never wraps; the plugin's name, its controls, a short divider, Add to chat
// (unless the list turns it off) and the cog; short of room, a control with an icon drops its words, the last first,
// then a control's detail stacks under its label in the same height (nclite's More list is not stood in for). A panel
// opens a pop-up under its control with an empty element for the view to fill, one at a time; Esc (unless the view took
// the key), a press outside, a second press on its control, or the view's own `close` shuts it, and the view is told
// `close` and the element emptied, once. The cog's pop-up stands in for the pane's settings, then holds the plugin's own
// part when its list asks for one (`HEADER_OPTIONS_ID`). Never shipped.
import { HEADER_OPTIONS_ID, type HeaderEvent, type HeaderItem, type HeaderSpec, type PluginHeader } from '../src/vendor/plugin-host/plugin-host.ts';

const SVG = 'http://www.w3.org/2000/svg';
/** The app's own two icons this stand-in draws: Add to chat's and the cog's (nclite's set has its own; any will do here). */
const ADD = 'M12 5v14M5 12h14';
const COG = 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1';

function glyph(d: string): SVGSVGElement {
	const svg = document.createElementNS(SVG, 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('aria-hidden', 'true');
	const path = document.createElementNS(SVG, 'path');
	path.setAttribute('d', d);
	svg.append(path);
	return svg;
}

function h(tag: string, cls: string, children: (Node | string)[] = []): HTMLElement {
	const e = document.createElement(tag);
	e.className = cls;
	e.append(...children);
	return e;
}

export interface StandInDeps {
	/** The header row, at the top of the pane. */
	bar: HTMLElement;
	/** The pane: pop-ups are placed in it, under their control. */
	pane: HTMLElement;
	name: string;
	log(kind: string, text: string): void;
	/** The header's Add to chat: the view's `pageChip()`. */
	add(): void;
}

export function standInHeader(d: StandInDeps): PluginHeader {
	const listeners = new Set<(e: HeaderEvent) => void>();
	let spec: HeaderSpec = { items: [] };
	let pending: HeaderSpec | null = null;
	let open: { id: string; pop: HTMLElement; slot: HTMLElement } | null = null;

	const send = (e: HeaderEvent) => {
		if (e.kind !== 'open') d.log('header', e.kind === 'choose' ? `choose ${e.id} ${e.option}` : `${e.kind} ${e.id}`);
		else d.log('header', `open ${e.id}`);
		for (const l of listeners) {
			try { l(e); } catch (err) { console.error(err); }
		}
	};
	const controlOf = (id: string) => d.bar.querySelector<HTMLElement>(`[data-header-id="${CSS.escape(id)}"]`);

	/** Shuts the pop-up open now: the view is told, the element emptied, and focus given back when it was inside. */
	function close(): void {
		if (open === null) return;
		const { id, pop, slot } = open;
		open = null;
		const hadFocus = pop.contains(document.activeElement);
		pop.remove();
		controlOf(id)?.setAttribute('aria-expanded', 'false');
		send({ kind: 'close', id });
		slot.replaceChildren();
		if (hadFocus) controlOf(id)?.focus();
	}

	/** Under its control, found by id each time (a list set again draws the control anew), as tall as the pane leaves. */
	function place(): void {
		if (open === null) return;
		const control = controlOf(open.id);
		if (control === null) return close();
		const c = control.getBoundingClientRect();
		const p = d.pane.getBoundingClientRect();
		const left = Math.max(8, Math.min(c.left - p.left, p.width - open.pop.offsetWidth - 8));
		open.pop.style.left = `${left}px`;
		open.pop.style.top = `${c.bottom - p.top + 6}px`;
		open.pop.style.maxHeight = `${p.bottom - c.bottom - 14}px`;
	}

	function openPanel(id: string): void {
		const again = open?.id === id;
		close();
		if (again) return;
		const slot = h('div', 'dev-slot');
		const parts: HTMLElement[] = [];
		if (id === HEADER_OPTIONS_ID) {
			// The pane's own settings, stood in for: nclite's are its light or dark and its colours, the dev bar's switches here.
			parts.push(h('div', 'dev-pop-name', ['Pane settings']), h('p', 'dev-pop-note', ['Light or dark and the colours: the dev bar’s switches stand in for them.']));
			if (spec.options === true) parts.push(h('div', 'dev-pop-name', [d.name]), slot);
		} else parts.push(slot);
		const pop = h('div', 'dev-pop', parts);
		pop.setAttribute('role', 'dialog');
		pop.addEventListener('keydown', (e) => {
			if (e.key !== 'Escape' || e.defaultPrevented) return;
			e.preventDefault();
			close();
		});
		d.pane.append(pop);
		open = { id, pop, slot };
		controlOf(id)?.setAttribute('aria-expanded', 'true');
		place();
		if (id !== HEADER_OPTIONS_ID || spec.options === true) send({ kind: 'open', id, root: slot, close: () => void (open?.slot === slot && close()) });
		place();
	}

	// A press anywhere but the pop-up and its control shuts it.
	document.addEventListener('pointerdown', (e) => {
		if (open === null) return;
		const t = e.target as Node;
		if (open.pop.contains(t) || controlOf(open.id)?.contains(t)) return;
		close();
	}, { capture: true });

	function control(item: HeaderItem): HTMLElement {
		const b = h('button', `dev-hc${item.primary ? ' primary' : ''}`) as HTMLButtonElement;
		b.type = 'button';
		b.dataset.headerId = item.id;
		b.title = item.label;
		b.setAttribute('aria-label', item.detail === undefined ? item.label : `${item.label} ${item.detail}`);
		if (item.icon !== undefined) b.append('path' in item.icon ? glyph(item.icon.path) : h('span', 'dev-hc-name', [item.icon.name]));
		b.append(h('span', 'dev-hc-words', [h('span', 'dev-hc-label', [item.label]), ...(item.detail === undefined ? [] : [h('span', 'dev-hc-detail', [item.detail])])]));
		if (item.icon !== undefined) b.dataset.icon = '';
		if (item.detail !== undefined) b.dataset.detail = '';
		b.disabled = item.disabled === true;
		if (item.kind !== 'button') b.setAttribute('aria-haspopup', 'dialog');
		b.addEventListener('click', () => (item.kind === 'button' ? send({ kind: 'press', id: item.id }) : openPanel(item.id)));
		return b;
	}

	/** Short of room: words go from the controls with an icon, the last first; then details stack, the last first. */
	function fit(): void {
		const all = [...d.bar.querySelectorAll<HTMLElement>('.dev-hc')];
		for (const b of all) delete b.dataset.fit;
		const over = () => d.bar.scrollWidth > d.bar.clientWidth;
		for (const b of all.filter((x) => x.dataset.icon !== undefined).reverse()) {
			if (!over()) return;
			b.dataset.fit = 'icon';
		}
		for (const b of all.filter((x) => x.dataset.detail !== undefined).reverse()) {
			if (!over()) return;
			b.dataset.fit = 'stacked';
		}
	}

	function draw(): void {
		const row: HTMLElement[] = [];
		for (const item of spec.items) {
			const b = control(item);
			const last = row.at(-1);
			if (item.group !== undefined && last?.dataset.group === item.group) last.append(b);
			else if (item.group === undefined) row.push(b);
			else {
				// Neighbours of one group touch, as one control.
				const group = h('span', 'dev-hc-group', [b]);
				group.dataset.group = item.group;
				row.push(group);
			}
		}
		const add = h('button', 'dev-hc dev-add', [glyph(ADD)]) as HTMLButtonElement;
		add.type = 'button';
		add.title = 'Add to chat';
		add.setAttribute('aria-label', 'Add to chat');
		add.hidden = spec.addToChat === false;
		add.addEventListener('click', d.add);
		const cog = h('button', 'dev-hc dev-cog', [glyph(COG)]) as HTMLButtonElement;
		cog.type = 'button';
		cog.title = 'Pane settings';
		cog.setAttribute('aria-label', 'Pane settings');
		cog.dataset.headerId = HEADER_OPTIONS_ID;
		cog.addEventListener('click', () => openPanel(HEADER_OPTIONS_ID));
		d.bar.replaceChildren(h('span', 'dev-head-name', [d.name]), h('span', 'dev-head-items', row), h('span', 'dev-head-rule'), add, cog);
		if (open !== null && open.id !== HEADER_OPTIONS_ID && !spec.items.some((i) => i.id === open!.id)) close();
		fit();
		place();
	}

	new ResizeObserver(() => (fit(), place())).observe(d.bar);
	draw();

	return {
		set(next) {
			// Coalesced, as the host's: the latest list in a microtask.
			const first = pending === null;
			pending = next;
			if (!first) return;
			queueMicrotask(() => {
				spec = pending!;
				pending = null;
				d.log('header.set', spec.items.map((i) => (i.detail === undefined ? i.label : `${i.label} ${i.detail}`)).join(' · ') + (spec.addToChat === false ? ' (no Add to chat)' : ''));
				draw();
			});
		},
		on(listener) {
			listeners.add(listener);
			return () => void listeners.delete(listener);
		},
	};
}
