// A stand-in for the app's pane header (nclite `docs/plugins.md` § Panes), so the dev page shows the Journal in a host
// that gives `header` as well as in one that does not. It follows what § Panes says the header does, not nclite's
// component: one row of one height that never wraps; the plugin's name, its controls, a short divider, Add to chat
// (unless the list turns it off) and the cog; short of room, a control with an icon drops its words, the last first,
// then a control's detail stacks under its label in the same height (nclite's More list is not stood in for). A panel
// opens a pop-up under its control with an empty element for the view to fill, one at a time; Esc (unless the view took
// the key), a press outside, a second press on its control, or the view's own `close` shuts it, and the view is told
// `close` and the element emptied, once. The cog's pop-up stands in for the pane's settings, then holds the plugin's own
// part when its list asks for one (`HEADER_OPTIONS_ID`). A list set again keeps a control's element while its id is still
// in the list and changes it in place, drawing only new ones and removing only gone ones, so focus given back to a
// control after a pick stays on it. Never shipped.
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

	/** Under its control, found by id each time, as tall as the pane leaves. */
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

	/** What each control now says; its click reads this, so a list set again changes a control without drawing it anew. */
	const items = new Map<string, HeaderItem>();
	/** The controls drawn, by id, and the joined groups by name: kept while the list still has them, so focus in one stays. */
	const controls = new Map<string, HTMLElement>();
	const groups = new Map<string, HTMLElement>();

	function control(item: HeaderItem): HTMLElement {
		const b = h('button', 'dev-hc') as HTMLButtonElement;
		b.type = 'button';
		b.dataset.headerId = item.id;
		b.addEventListener('click', () => {
			const now = items.get(item.id)!;
			if (now.kind === 'button') send({ kind: 'press', id: now.id });
			else openPanel(now.id);
		});
		return b;
	}

	/** Brings a control to what its item says, in place: its parts drawn again, the button itself kept. */
	function update(b: HTMLElement, item: HeaderItem): void {
		items.set(item.id, item);
		b.className = `dev-hc${item.primary ? ' primary' : ''}`;
		b.title = item.label;
		b.setAttribute('aria-label', item.ariaLabel ?? (item.detail === undefined ? item.label : `${item.label} ${item.detail}`));
		b.replaceChildren();
		if (item.icon !== undefined) b.append('path' in item.icon ? glyph(item.icon.path) : h('span', 'dev-hc-name', [item.icon.name]));
		// In its words, held as wide as the widest word it may show: every word is laid in one grid cell, the others unseen (BotVolt draws copies out of sight the same way).
		const label = h('span', 'dev-hc-label', [item.label]);
		const spares = (item.possibleLabels ?? []).map((w) => {
			const spare = h('span', 'dev-hc-spare', [w]);
			spare.setAttribute('aria-hidden', 'true');
			return spare;
		});
		b.append(h('span', 'dev-hc-words', [spares.length === 0 ? label : h('span', 'dev-hc-held', [label, ...spares]), ...(item.detail === undefined ? [] : [h('span', 'dev-hc-detail', [item.detail])])]));
		for (const [name, on] of [['icon', item.icon !== undefined], ['detail', item.detail !== undefined]] as const) {
			if (on) b.dataset[name] = '';
			else b.removeAttribute(`data-${name}`);
		}
		(b as HTMLButtonElement).disabled = item.disabled === true;
		if (item.kind === 'button') b.removeAttribute('aria-haspopup');
		else b.setAttribute('aria-haspopup', 'dialog');
		if (item.kind === 'button') b.removeAttribute('aria-expanded');
		else b.setAttribute('aria-expanded', String(open?.id === item.id));
	}

	/** Makes `parent`'s children `wanted`, in order, moving only what is out of place (a moved element loses focus). */
	function arrange(parent: HTMLElement, wanted: Node[]): void {
		wanted.forEach((n, i) => {
			if (parent.childNodes[i] !== n) parent.insertBefore(n, parent.childNodes[i] ?? null);
		});
		while (parent.childNodes.length > wanted.length) parent.childNodes[parent.childNodes.length - 1]!.remove();
	}

	/** The tightest form each control has had at this width (BotVolt's rule): by id, forgotten when the width changes. */
	const floors = new Map<string, number>();
	let barWidth = -1;
	const FORMS = ['words', 'stacked', 'icon'];

	/**
	 * Short of room: words go from the controls with an icon, the last first; then details stack, the last first. A control
	 * never gets a roomier form than the tightest it has had at this width, so it does not move when another control
	 * comes or goes (Journal and Day); the order of the steps is unchanged.
	 */
	function fit(): void {
		if (d.bar.clientWidth !== barWidth) (floors.clear(), (barWidth = d.bar.clientWidth));
		const all = [...d.bar.querySelectorAll<HTMLElement>('.dev-hc')];
		for (const b of all) {
			b.removeAttribute('data-fit');
			const floor = floors.get(b.dataset.headerId ?? '') ?? 0;
			if (floor === 2 && b.dataset.icon !== undefined) b.dataset.fit = 'icon';
			else if (floor === 1 && b.dataset.detail !== undefined) b.dataset.fit = 'stacked';
		}
		const over = () => d.bar.scrollWidth > d.bar.clientWidth;
		const steps: [string, (x: HTMLElement) => boolean][] = [['icon', (x) => x.dataset.icon !== undefined], ['stacked', (x) => x.dataset.detail !== undefined]];
		outer: for (const [form, can] of steps) {
			for (const b of all.filter(can).reverse()) {
				if (!over()) break outer;
				if (b.dataset.fit === undefined || form === 'icon') b.dataset.fit = form;
			}
		}
		for (const b of all) {
			const id = b.dataset.headerId;
			if (id !== undefined && b.dataset.fit !== undefined) floors.set(id, Math.max(floors.get(id) ?? 0, FORMS.indexOf(b.dataset.fit)));
		}
	}

	function draw(): void {
		const row: HTMLElement[] = [];
		const members = new Map<string, HTMLElement[]>();
		for (const item of spec.items) {
			let b = controls.get(item.id);
			if (b === undefined) controls.set(item.id, (b = control(item)));
			update(b, item);
			if (item.group === undefined) row.push(b);
			else {
				// Neighbours of one group touch, as one control.
				const last = row.at(-1);
				let group = last?.dataset.group === item.group ? last : undefined;
				if (group === undefined) {
					group = groups.get(item.group) ?? h('span', 'dev-hc-group');
					group.dataset.group = item.group;
					groups.set(item.group, group);
					row.push(group);
					members.set(item.group, []);
				}
				members.get(item.group)!.push(b);
			}
		}
		for (const [name, list] of members) arrange(groups.get(name)!, list);
		for (const id of [...controls.keys()]) if (!spec.items.some((i) => i.id === id)) (controls.delete(id), items.delete(id), floors.delete(id));
		for (const name of [...groups.keys()]) if (!members.has(name)) groups.delete(name);
		add.hidden = spec.addToChat === false;
		arrange(rowOfItems, row);
		if (open !== null && open.id !== HEADER_OPTIONS_ID && !spec.items.some((i) => i.id === open!.id)) close();
		fit();
		place();
	}

	// The fixed parts of the row are drawn once.
	const add = h('button', 'dev-hc dev-add', [glyph(ADD)]) as HTMLButtonElement;
	add.type = 'button';
	add.title = 'Add to chat';
	add.setAttribute('aria-label', 'Add to chat');
	add.addEventListener('click', d.add);
	const cog = h('button', 'dev-hc dev-cog', [glyph(COG)]) as HTMLButtonElement;
	cog.type = 'button';
	cog.title = 'Pane settings';
	cog.setAttribute('aria-label', 'Pane settings');
	cog.dataset.headerId = HEADER_OPTIONS_ID;
	cog.addEventListener('click', () => openPanel(HEADER_OPTIONS_ID));
	const rowOfItems = h('span', 'dev-head-items');
	arrange(d.bar, [h('span', 'dev-head-name', [d.name]), rowOfItems, h('span', 'dev-head-rule'), add, cog]);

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
