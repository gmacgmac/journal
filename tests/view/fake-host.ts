// A host as nclite gives one to `mount` (the contract's `PluginHost`), with a small Journal engine behind its `api`: day
// files held as text, answered the way the spec's routes answer (a `Response`, whole days and `next`, older pages newest
// first, problems with a status), with real keys and offsets from `src/format/`, and a store held in a map. Every call is
// recorded, and each answer can be changed.
import { word } from '../../src/engine/words.ts';
import { dateHeading, dateTitle, daysBetween, entrySpansOf, keyedBlocks, localToday, withoutIds } from '../../src/format/index.ts';
import type { Block, Day, Edit } from '../../src/seam-types.ts';
import { plan, undoOf, version } from '../../src/store/index.ts';
import type { Chip, ConfirmAsk, HeaderEvent, HeaderSpec, PluginEvent, PluginHeader, PluginHost, Ref } from '../../src/vendor/plugin-host/plugin-host.ts';
import { recentDays } from '../../src/view/dates.ts';
import { mountJournal } from '../../src/view/journal.ts';
import { fire, newRoot, settle, type FakeElement } from './fake-dom.ts';

/** The recent days the running journal opens on: today and the six before it. */
export const recent = () => recentDays(localToday());

/** A day file: its date line, then the texts given, a blank line apart. */
export const fileOf = (date: string, ...texts: string[]) => `${[`# ${dateTitle(date)}`, ...texts].join('\n\n')}\n`;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export function fakeHost() {
	const files = new Map<string, string>();
	/** The host's store for this bot and plugin; a test may share one between mounts. */
	let store = new Map<string, string>();
	const problems = new Map<string, string[]>();
	const calls = {
		gets: [] as string[], edits: [] as Edit[], chips: [] as Chip[], attached: [] as unknown[],
		notes: [] as [string, string | undefined][], asks: [] as ConfirmAsk[],
		/** How many times the view said `pageChanged`. */
		pageChanged: 0,
	};
	const listeners = new Set<(e: PluginEvent) => void>();
	const knobs = {
		/** The engine cannot be reached: every call rejects. */
		down: false,
		/** Days one `GET days` answers before it says `next`. */
		perAnswer: 100,
		/** Answers an edit; the default saves it. Return null to never answer. */
		edit: (e: Edit): Response | null => save(e),
		/** What `confirm` answers. */
		confirm: async (_ask: ConfirmAsk) => false,
		/** Each entry's heading is sent with the entry's id (`Block.id`). False: an engine that sends none. */
		ids: true,
	};

	function dayOf(date: string): Day {
		const text = files.get(date);
		const ids = new Map(text === undefined || !knobs.ids ? [] : entrySpansOf(text).map((e) => [e.blocks[0]!.start, e.id] as const));
		const blocks: Block[] = text === undefined ? [] : keyedBlocks(text).map((b) => (ids.has(b.start) ? { ...b, id: ids.get(b.start)! } : b));
		return { date, title: dateTitle(date), exists: text !== undefined, version: text === undefined ? null : version(text), blocks, problems: problems.get(date) ?? [] };
	}

	/** Saves an edit by the engine's own rules (`plan`), so the view meets the answers and refusals the real one gives. */
	function save(e: Edit): Response {
		const text = files.get(e.date) ?? null;
		const done = plan(e.date, text, e);
		if (!done.ok) return json({ title: word(done.say, done.vars), status: done.status, code: done.code, day: dayOf(e.date) }, done.status);
		files.set(e.date, done.text);
		// A page this edit made is undone back to a bare page, as the store undoes it (`planEdit`).
		return json({ day: dayOf(e.date), undo: undoOf(e.date, text ?? `${dateHeading(e.date)}\n`, done.text) });
	}

	const host: PluginHost = {
		async api(path, init) {
			if (knobs.down) throw new TypeError('fetch failed');
			if (init.method === 'POST' && path === 'edit') {
				const e = JSON.parse(String(init.body)) as Edit;
				calls.edits.push(e);
				const answer = knobs.edit(e);
				return answer ?? new Promise<Response>(() => {});
			}
			calls.gets.push(path);
			const q = new URLSearchParams(path.split('?')[1]);
			if (path.startsWith('pages?')) {
				const before = q.get('before')!;
				const limit = Number(q.get('limit'));
				const dates = [...files.keys()].filter((d) => d < before).sort().reverse();
				const days = dates.slice(0, limit).map(dayOf);
				return json(dates.length > limit ? { days, next: days.at(-1)!.date } : { days });
			}
			const from = q.get('from')!;
			const to = q.get('to')!;
			const days: Day[] = [];
			const n = daysBetween(from, to);
			for (let i = 0; i < Math.min(n, knobs.perAnswer); i += 1) days.push(dayOf(new Date(Date.parse(from) + i * 86400000).toISOString().slice(0, 10)));
			const next = n > knobs.perAnswer ? new Date(Date.parse(from) + knobs.perAnswer * 86400000).toISOString().slice(0, 10) : undefined;
			return json(next === undefined ? { days } : { days, next });
		},
		events: (listener) => (listeners.add(listener), () => void listeners.delete(listener)),
		chat: {
			attach: (key, chip) => void calls.attached.push([key, chip]),
			add: (chip) => void calls.chips.push(chip),
			send: async () => null,
			status: { now: 'idle', on: () => () => {} },
			reveal: () => {},
			hasLine: () => false,
		},
		settings: { get: () => undefined, on: () => () => {} },
		notify: (text, tone) => void calls.notes.push([text, tone]),
		confirm: (ask) => (calls.asks.push(ask), knobs.confirm(ask)),
		store: { get: (key) => store.get(key) ?? null, set: (key, value) => void store.set(key, value) },
		imageRoute: '/image',
		pageChanged: () => void (calls.pageChanged += 1),
	};
	const emit = (ref: Ref) => { for (const fn of listeners) fn({ plugin: 'journal', ref }); };
	/** A day file's writing, the ids a save stores set aside: what a test of the page's edits compares (the ids: ids.test.ts). */
	const written = (date: string): string | undefined => (files.has(date) ? withoutIds(files.get(date)!) : undefined);
	return { host, files, written, problems, calls, listeners, knobs, emit, dayOf, useStore: (m: Map<string, string>) => void (store = m) };
}

/**
 * The app's header as nclite gives one (`PluginHeader`): every list the view sets is kept, and the person's acts are sent
 * as the host sends them. A panel is opened with an empty element of the pane's, and its `close` (the view's, or the
 * person's from the app) says `close` and empties the element, once.
 */
export function fakeHeader() {
	const specs: HeaderSpec[] = [];
	const listeners = new Set<(e: HeaderEvent) => void>();
	/** The ids of the pop-ups that closed, in order. */
	const closed: string[] = [];
	const send = (e: HeaderEvent) => { for (const l of listeners) l(e); };
	const header: PluginHeader = { set: (spec) => void specs.push(spec), on: (l) => (listeners.add(l), () => void listeners.delete(l)) };
	return {
		header, specs, closed, listeners,
		get last(): HeaderSpec { return specs.at(-1)!; },
		press: (id: string) => send({ kind: 'press', id }),
		open(id: string) {
			const root = document.createElement('div');
			let shut = false;
			const close = () => {
				if (shut) return;
				shut = true;
				closed.push(id);
				send({ kind: 'close', id });
				root.replaceChildren();
			};
			send({ kind: 'open', id, root, close });
			return { root, close, get shut() { return shut; } };
		},
	};
}

/** A journal mounted on a fake host, its first read drawn. */
export async function mounted(setup: (h: ReturnType<typeof fakeHost>) => void = () => {}) {
	const root = newRoot();
	const h = fakeHost();
	setup(h);
	const view = mountJournal(root, h.host);
	await settle();
	return { root, view, ...h };
}

/** In the open calendar: steps back a month at a time until `date` shows, then picks it. */
export async function pickDay(root: HTMLElement, date: string): Promise<void> {
	const day = () => root.querySelector(`.dp-day[data-date="${date}"]`) as unknown as FakeElement | null;
	for (let i = 0; i < 24 && day() === null; i += 1) fire(root.querySelector('.dp-step[data-step="-1"]') as unknown as FakeElement, 'click');
	fire(day()!, 'click');
	await settle();
}
