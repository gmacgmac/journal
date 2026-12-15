// The seam's types: the source of `plugin.d.ts` (bin/types.ts emits it after the contract's own declarations). This file may
// import the contract copy and nothing else; the import is left out of the emitted file.
// The engine's shapes are the spec's (docs/specification/plugin.md § Routes, § References, § Tools).
import type { PluginEngine, PluginEngineOptions, PluginHost, PluginView } from './vendor/plugin-host/plugin-host.ts';

/** The view's one export: shows the Journal in `root`, on the host it is given. */
export declare function mount(root: HTMLElement, host: PluginHost): PluginView;

/** The engine's one export. */
export declare function createEngine(options: PluginEngineOptions): PluginEngine;

/** A `block` chip's ref: the block with that key on that day. */
export interface BlockRef {
	date: string;
	key: string;
}

/** A `days` chip's ref: the days from `from` to `to`, both included. */
export interface DaysRef {
	from: string;
	to: string;
}

/** An `entry` chip's ref: the entry with that id on that day, heading and writing. An id is one entry's in its day only. */
export interface EntryChipRef {
	date: string;
	entry: string;
}

/**
 * One top-level block of a day file: its key, its place in the file (UTF-16 offsets) and its text. The text is the block's
 * source, but for an entry's heading, which is given without the id marker that ends its line: its `end` is still the
 * line's, so `end - start` can be more than its text's length, and its key is its words' alone.
 */
export interface Block {
	key: string;
	start: number;
	end: number;
	text: string;
	/** On an entry's heading only: the entry's id, which no change to the entry changes (what an `entry` chip names it by). */
	id?: string;
}

/** One day as `GET days` answers it. */
export interface Day {
	/** `YYYY-MM-DD` */
	date: string;
	/** `Saturday 7 November 2026` */
	title: string;
	exists: boolean;
	/** The first 16 hex digits of the sha256 of the whole file; null when there is no file, or it is not read. */
	version: string | null;
	/** Empty when there is no file, or it is not read. */
	blocks: Block[];
	/** The Journal's sentences: what is wrong with the day. Empty for a day that keeps the rules. */
	problems: string[];
}

/**
 * The edits `POST edit` takes. `replace`, `insert` and `range` are anchored to bytes the view saw (`range` is how an undo
 * is applied). The others name what the view saw and the engine does the bytes: `move` and `remove` an entry by its
 * heading's key (a `Block`'s `key`, never its `id`) and the keys of its blocks, `join` two blocks by their keys, `clear`
 * the day by its version.
 */
export type Edit =
	| { op: 'replace'; date: string; start: number; end: number; before: string; after: string }
	| { op: 'insert'; date: string; start: number; end: number; before: string; text: string }
	| { op: 'entry'; date: string; time: string | null; title: string | null; text: string }      // no time: a title
	| { op: 'range'; date: string; start: number; end: number; before: string; after: string }
	| { op: 'move'; date: string; entry: string; blocks: string[]; before: string | null }        // entry, before: a heading's key (before null: the end); blocks: the entry's keys as seen
	| { op: 'remove'; date: string; entry: string; blocks: string[] }                             // the entry as seen (its blocks' keys), writing and all
	| { op: 'clear'; date: string; version: string }                                              // every entry; the date line stays
	| { op: 'join'; date: string; first: string; second: string; text: string };                  // two paragraphs by key, as one: Backspace

/** Exact bytes swapped for others: how an undo is applied. */
export type RangeEdit = Extract<Edit, { op: 'range' }>;

/** `GET days`, 200: whole days from `from`; `next` the first day left out when the answer was full. */
export interface DaysAnswer {
	days: Day[];
	next?: string;
}

/** `POST edit`, 200: the day as it now is, and the edit that undoes this one. */
export interface EditAnswer {
	day: Day;
	undo: RangeEdit;
}

/** A route's problem: the sentence, the reply's status, a code, and the day as it now is when there is one. */
export interface RouteProblem {
	title: string;
	status: number;
	code: string;
	day?: Day;
}

/** One day as `read_days` gives it. */
export interface ReadDay {
	date: string;
	title: string;
	exists: boolean;
	/** Of the file as it is, id markers included: not a hash of `text`. */
	version: string | null;
	/** The day's writing: its file's text with each entry's id marker set aside (`''` when there is none or it is not read). */
	text: string;
	problems: string[];
	/** Each entry, in the file's order: its id (what a change names it by), its time and its title, either of which may be null. */
	entries: { id: string; time: string | null; title: string | null }[];
}

/** `read_days`' `structuredContent`: whole days from `from`; `next` the first day not read, when the range did not fit. */
export interface ReadResult {
	days: ReadDay[];
	next?: string;
}

/**
 * A write tool's `structuredContent`: the day, its new version, the entry written in with the blocks it now holds, and the
 * changed or new block's key. All a next change to the day needs, with no read between.
 */
export interface WriteResult {
	date: string;
	version: string;
	/** The id of the entry written in or removed (`ReadDay.entries`): kept in the file, so no change to the entry changes it. */
	entry: string;
	/** The keys of the blocks that entry now holds, its heading first; empty once the entry is gone. */
	blocks: string[];
	/** Absent for a removal; for `replace_entry`, the entry's heading's. */
	key?: string;
}
