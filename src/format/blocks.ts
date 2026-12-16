// A day's top-level blocks with their place in the file, from nclite's parser (`parseMarkdownSpans`, the vendored copy):
// the Journal never re-scans the grammar. Offsets are UTF-16 code units into the file's text.
//
// THE ID MARKER, DECLARED ONCE (GM, 2026-12-15). An entry keeps its id in the file, as a comment that ends its heading line:
//   ## 09:30 · Title <!-- id:1f3a9c0e-0 -->
// A viewer that treats an HTML comment as a comment shows none of it; one with raw HTML turned off shows it as text at
// the heading's end. The line stays a heading with no app at all. The marker belongs to the line and
// not to the writing: a heading's block is given without it (`blocksOf`), so nothing that shows, keys, edits or sends a
// block ever holds one, and an edit of the heading's words leaves it where it is. Only this file knows its form.
import { parseMarkdownSpans } from '../vendor/markdown/index.ts';
import type { Block } from '../vendor/markdown/index.ts';

export interface SpanBlock {
	/** Offset of the block's first character. */
	start: number;
	/** Offset just past its last character; the line's `\n` is not included. An entry heading's id marker is inside it. */
	end: number;
	/** The block's source slice, exactly as written; an entry heading's is given without its id marker (`readId`). */
	text: string;
	kind: Block['kind'];
}

/** A block with its key: a `SpanBlock` that a change elsewhere in the day never renames. */
export interface KeyedBlock extends SpanBlock {
	key: string;
}

/** Every top-level block of `text`, in order. */
export function blocksOf(text: string): SpanBlock[] {
	return parseMarkdownSpans(text).map(({ block, start, end }) => {
		const source = text.slice(start, end);
		// Only an entry's heading (`## `) has a marker: a comment on any other line is that line's own text.
		return { start, end, text: block.kind === 'heading' && block.level === 2 ? readId(source).text : source, kind: block.kind };
	});
}

/** The kind of each top-level block of `text`. */
export const kindsOf = (text: string): Block['kind'][] => parseMarkdownSpans(text).map((s) => s.block.kind);

/** FNV-1a, 32 bits, over UTF-16 code units, as 8 lowercase hex digits. A screen key, not a security measure. */
export function hash(text: string): string {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i += 1) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193) >>> 0;
	}
	return h.toString(16).padStart(8, '0');
}

const KEY_SHAPE = '[0-9a-f]{8}-\\d{1,6}';
/** The shape of a block's key: its text's hash, `-`, and how many blocks with the same text come before it. */
export const KEY_RE = new RegExp(`^${KEY_SHAPE}$`);

/** The shape of an entry's id. A key's shape, since an entry first written with no id is given its heading's key (`entriesOf`). */
export const ID_RE = KEY_RE;

/**
 * The marker, as it is read: the last thing on the line, spaced as a hand may have left it. Any other comment, or an id of
 * another shape, is not a marker and stays part of the line.
 */
const MARKER_RE = new RegExp(`<!--[ \\t]*id:[ \\t]*(${KEY_SHAPE})[ \\t]*-->[ \\t]*$`);

/** A heading line read: its text without the marker, and the id the marker holds (null with no marker). */
export function readId(line: string): { text: string; id: string | null } {
	const m = MARKER_RE.exec(line);
	if (m === null) return { text: line, id: null };
	// The spaces before the marker go with it. Counted by hand: a pattern for them is slow on a long run of spaces.
	let end = m.index;
	while (end > 0 && (line[end - 1] === ' ' || line[end - 1] === '\t')) end -= 1;
	return { text: line.slice(0, end), id: m[1]! };
}

/** A heading line written: `line` ending in `id`'s marker, in place of any it had. */
export function writeId(line: string, id: string): string {
	return `${readId(line).text} <!-- id:${id} -->`;
}

/**
 * Blocks with their keys. A key does not depend on position, so a block that did not change keeps its key when blocks
 * above it are added or removed; any change to its text changes its key.
 */
export function keyedBlocks(text: string): KeyedBlock[] {
	const seen = new Map<string, number>();
	return blocksOf(text).map(({ start, end, text: t, kind }) => {
		const h = hash(t);
		const n = seen.get(h) ?? 0;
		seen.set(h, n + 1);
		return { key: `${h}-${n}`, start, end, text: t, kind };
	});
}
