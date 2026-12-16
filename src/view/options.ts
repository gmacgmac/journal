// THE JOURNAL'S OWN OPTIONS (GM, 2026-12-15): the face the page is set in, where a day's date stands, and whether days
// are compact. Kept per bot on this device through the host's `store`, as the place is (`place.ts`): a convenience the
// store may lose, and then the defaults answer. The page wears them as three attributes on its root, which the
// stylesheet reads (`src/view/css/root.css`, `sheet.css`), so a change shows at once and nothing is drawn again.
// The panel that offers them is the Journal's own: under its toolbar's cog, or, where the app's header has a cog of its
// own, in the part of that cog's pop-up the app keeps for the Journal (`header.ts`). The app offers plugins no choice
// menu of its own, so the choices are drawn here either way.
import type { PluginStore } from '../vendor/plugin-host/plugin-host.ts';
import type { At, DayPicker } from './day-picker.ts';
import { el } from './render.ts';
import { say, type ViewWord } from './words.ts';

/** The faces on offer, in the order they are offered; the first is the default. Each has its rule in `root.css`. */
export const FACES = ['figtree', 'bricolage', 'literata', 'app'] as const;
export type Face = (typeof FACES)[number];
/** Where a day's date stands: in the margin beside its entries, or as a line over them. */
export const DATE_PLACES = ['margin', 'over'] as const;
export type DatePlace = (typeof DATE_PLACES)[number];
/** Days open, each entry in full, or compact, each entry its heading and two lines until it is opened. */
export const DENSITIES = ['open', 'compact'] as const;
export type Density = (typeof DENSITIES)[number];

export interface Options {
	face: Face;
	date: DatePlace;
	days: Density;
}

export const DEFAULT_OPTIONS: Options = { face: 'figtree', date: 'margin', days: 'open' };

const KEY = 'options';
const among = <T extends string>(values: readonly T[], kept: unknown, otherwise: T): T => (values.includes(kept as T) ? (kept as T) : otherwise);

/** The options kept for this bot; a value that is missing, lost or not one on offer answers its default. */
export function readOptions(store: PluginStore): Options {
	let kept: Record<string, unknown> = {};
	try {
		const raw: unknown = JSON.parse(store.get(KEY) || '{}');
		if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) kept = raw as Record<string, unknown>;
	} catch {
		// Lost or unreadable: the defaults.
	}
	return {
		face: among(FACES, kept.face, DEFAULT_OPTIONS.face),
		date: among(DATE_PLACES, kept.date, DEFAULT_OPTIONS.date),
		days: among(DENSITIES, kept.days, DEFAULT_OPTIONS.days),
	};
}

export function keepOptions(store: PluginStore, options: Options): void {
	try {
		store.set(KEY, JSON.stringify(options));
	} catch {
		// The store may refuse; the options are a convenience.
	}
}

/** Sets on `root` what the stylesheet reads: `data-face`, `data-dates`, `data-days`. */
export function wearOptions(root: HTMLElement, options: Options): void {
	root.dataset.face = options.face;
	root.dataset.dates = options.date;
	root.dataset.days = options.days;
}

const FACE_WORDS: Record<Face, ViewWord> = {
	figtree: 'journal.view.options.fonts.figtree', bricolage: 'journal.view.options.fonts.bricolage',
	literata: 'journal.view.options.fonts.literata', app: 'journal.view.options.fonts.app',
};
const DATE_WORDS: Record<DatePlace, ViewWord> = { margin: 'journal.view.options.dates.margin', over: 'journal.view.options.dates.over' };
const DAYS_WORDS: Record<Density, ViewWord> = { open: 'journal.view.options.density.open', compact: 'journal.view.options.density.compact' };

let panels = 0;

export interface OptionsDeps {
	store: PluginStore;
	/** The Journal's root, which wears the options. */
	root: HTMLElement;
	picker: DayPicker;
}

/** This mount's options: read and worn at once, and the panel that changes them, each change worn and kept as it is made. */
export function createOptions(d: OptionsDeps) {
	let now = readOptions(d.store);
	wearOptions(d.root, now);
	/** This mount's own ids for the panel's section names. */
	const id = `journal-options-${(panels += 1)}`;

	/** One option as a radio group under its name: arrows move the choice, as a radio group's do. */
	function group<K extends keyof Options>(key: K, name: ViewWord, values: readonly Options[K][], words: Record<Options[K], ViewWord>): HTMLElement {
		const choose = (value: Options[K]) => {
			now = { ...now, [key]: value };
			wearOptions(d.root, now);
			keepOptions(d.store, now);
			for (const b of choices.querySelectorAll<HTMLElement>('[data-value]')) {
				b.setAttribute('aria-checked', String(b.dataset.value === value));
				b.tabIndex = b.dataset.value === value ? 0 : -1;
			}
		};
		const choices = el('div', values.map((v) => el('button', [say(words[v])], {
			type: 'button', role: 'radio', 'data-value': v, 'aria-checked': String(v === now[key]), tabindex: v === now[key] ? '0' : '-1',
		})), { class: 'options-choices', role: 'radiogroup', 'aria-labelledby': `${id}-${key}` });
		choices.addEventListener('click', (e) => {
			const value = (e.target as Element).closest<HTMLElement>('[data-value]')?.dataset.value;
			if (value !== undefined) choose(value as Options[K]);
		});
		choices.addEventListener('keydown', (e) => {
			if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
			e.preventDefault();
			const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
			const next = values[(values.indexOf(now[key]) + step + values.length) % values.length]!;
			choose(next);
			choices.querySelector<HTMLElement>(`[data-value="${next}"]`)?.focus();
		});
		return el('div', [el('div', [say(name)], { class: 'options-section', id: `${id}-${key}` }), choices]);
	}

	return {
		get now(): Options { return now; },
		/** The panel at `at` (the toolbar's cog, or the app's cog's part for the Journal): Font, Date and Days. */
		open(at: At): void {
			const menu = el('div', [
				group('face', 'journal.view.options.font', FACES, FACE_WORDS),
				group('date', 'journal.view.options.date', DATE_PLACES, DATE_WORDS),
				group('days', 'journal.view.options.days', DENSITIES, DAYS_WORDS),
			], { class: 'options-menu' });
			d.picker.panel(at, menu, say('journal.view.options.button'), () => menu.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
		},
	};
}

export type JournalOptions = ReturnType<typeof createOptions>;
