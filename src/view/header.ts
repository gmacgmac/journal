// THE APP'S HEADER (D11, GM 2026-12-14; nclite `docs/plugins.md` § Panes): where the host gives `header`, the Journal's
// controls are a list it hands the host, which draws them in the pane's header in its own controls, and the Journal draws
// no toolbar of its own. The list is the toolbar's (`controlsOf`), so both hosts offer the same controls in the same
// controls, set again whenever the place changes. The order differs from the toolbar's in one place (D26): the app's row
// ends at the right (BotVolt, GM 2026-12-16), so the day grows leftward, to the toggle's left, and the toggle, Page and
// PDF stay where they are between Journal and Day. The toolbar's own order (D12) is `controlsOf`'s and is unchanged:
//   day    in Day only, first, joined to the toggle: the weekday, and the day and month as its second part, which the app
//          stacks under it when room is short (D13); a panel the Journal fills with Day's panel (`createDayPicker`'s `day`)
//   view   a button, filled: its word the view on show; a press shows the other (D12)
//   page   a panel with the calendar, to ask which day gets a page
//   pdf    a panel with Save as PDF's choices, only when the host can save one; it waits while a PDF is being saved
// The Journal's own options are the part of the app's cog the app keeps for the plugin (`HEADER_OPTIONS_ID`), and Add to
// chat is turned off, since an entry and a day offer it on the page (D10). A panel opens in the element the host hands
// over (a `Slot`), filled on `open` and forgotten on `close`; what each control does is the toolbar's `ToolbarActions`.
import { HEADER_OPTIONS_ID, type HeaderEvent, type HeaderItem, type HeaderSpec, type PluginHeader } from '../vendor/plugin-host/plugin-host.ts';
import type { Slot } from './day-picker.ts';
import { iconPath } from './icons.ts';
import type { Place } from './place.ts';
import { controlsOf, other, pageAsk, type Controls, type ToolbarActions } from './toolbar.ts';
import { say } from './words.ts';

/** The header's list for `place` on `today`: the toolbar's controls, as the host's items, the day moved ahead of the toggle (D26). */
export function headerSpecOf(place: Place, today: string, can: { pdf: boolean; saving?: boolean }): HeaderSpec {
	const items: HeaderItem[] = [];
	for (const c of controlsOf(place, today, can)) {
		// The toggle's word changes with the view, so it asks for the width of the widest one (D26) and is heard by what a press does (D28).
		if (c.kind === 'view') items.push({ kind: 'button', id: 'view', label: c.word, ariaLabel: c.name, possibleLabels: [say('journal.view.views.journal'), say('journal.view.views.day')], icon: { path: iconPath('swap') }, primary: true, group: 'view' });
		else if (c.kind === 'day') items.push({ kind: 'panel', id: 'day', label: c.weekday, detail: c.dayMonth, group: 'view' });
		else if (c.kind === 'page') items.push({ kind: 'panel', id: 'page', label: c.word, ariaLabel: c.name, icon: { path: iconPath('plus') } });
		else if (c.kind === 'pdf') items.push({ kind: 'panel', id: 'pdf', label: c.word, ariaLabel: c.name, icon: { path: iconPath('pdf') }, ...(can.saving ? { disabled: true } : {}) });
	}
	// Both keep the one `group`, so the app draws them joined, in this order.
	const at = items.findIndex((i) => i.id === 'day');
	if (at > 0) items.unshift(...items.splice(at, 1));
	return { items, addToChat: false, options: true };
}

/**
 * The Journal's controls in the app's header: the list set now and on every change of place, and what the person does
 * there handed to `actions`. `live.on` false: the view is gone, and the header is never set again (the contract: never
 * from `unmount` or after it).
 */
export function createHeader(header: PluginHeader, actions: ToolbarActions, live: { readonly on: boolean }): Controls & { dispose(): void } {
	let place: Place = { view: 'journal', date: null };
	let today = '';
	let saving = false;
	/** The pop-ups open now, by their control's id: forgotten, and emptied, when the host says each closed. */
	const slots = new Map<string, Slot>();

	const set = () => void (live.on && header.set(headerSpecOf(place, today, { pdf: actions.pdf !== undefined, saving })));

	function opened(e: Extract<HeaderEvent, { kind: 'open' }>): void {
		const slot: Slot = { root: e.root as HTMLElement, close: () => e.close() };
		slots.set(e.id, slot);
		if (e.id === 'day' && place.view === 'day') actions.day(slot, place.date, (d) => actions.go(d));
		else if (e.id === 'page') actions.pick(slot, pageAsk(today), (d) => actions.add(d));
		else if (e.id === 'pdf') actions.pdf?.(slot);
		else if (e.id === HEADER_OPTIONS_ID) actions.options(slot);
	}

	const off = header.on((e) => {
		if (!live.on) return;
		if (e.kind === 'press' && e.id === 'view') actions.view(other(place.view));
		else if (e.kind === 'open') opened(e);
		else if (e.kind === 'close') {
			slots.get(e.id)?.root.replaceChildren();
			slots.delete(e.id);
		}
	});

	// Set from the start: a first read that fails never gives the controls a place.
	set();
	return {
		show(p, t) {
			place = p;
			today = t;
			set();
		},
		saving(on) {
			saving = on;
			set();
		},
		dispose: off,
	};
}
