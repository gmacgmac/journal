// The Journal's three chips (spec § References): a `block` chip for one block's Add to chat, an `entry` chip for an
// entry's (`entryChips`), and the `days` chip `pageChip()` offers for the days on show and a day's own Add to chat offers
// for that day. Each carries the plugin's id, its kind and a ref the engine's `resolve` answers, inside the contract's
// `CHIP_LIMITS`; neither the entry chip nor the days chip offers more than `resolve` takes.
import { CHIP_DAYS, CHIP_TEXT_CHARS, daysBetween } from '../format/index.ts';
import { PLUGIN_ID } from '../manifest.ts';
import { CHIP_LIMITS, type Chip, type PluginHost } from '../vendor/plugin-host/plugin-host.ts';
import { dayMonth, shortDate, snippet, type Range } from './dates.ts';
import { entryHeadOf, type BlockNode } from './session.ts';
import type { Day } from './wire.ts';
import { say } from './words.ts';


const clamp = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1)}…`);

/** Whether the host's chat can take a chip: a host that gives none has nowhere to stage one, and the page offers none. */
export const canStage = (host: Pick<PluginHost, 'chat'>): boolean => typeof host.chat?.add === 'function';

/** The entry a block sits under, read from the page: its time and title, or null. */
export function entryLabelOf(node: BlockNode): string | null {
	const head = entryHeadOf(node);
	return head === null ? null : (head._text ?? '').replace(/^##\s+/, '');
}

/** A saved block as a chip: `Sat 7 Nov · 21:30 · Walk`, its first words as the detail. */
export function blockChip(node: BlockNode, text: string): Chip {
	const date = node.dataset.date!;
	const entry = entryLabelOf(node);
	const label = entry === null ? shortDate(date) : `${shortDate(date)} · ${entry}`;
	return {
		plugin: PLUGIN_ID,
		kind: 'block',
		ref: { date, key: node.dataset.key! },
		label: clamp(label, CHIP_LIMITS.labelChars),
		detail: clamp(snippet(text), CHIP_LIMITS.detailChars),
	};
}

/**
 * An entry for the chat, from its heading on the page: one `entry` chip, which names the entry by its id (`data-entry`,
 * `setRange`), so `resolve` sends the entry as it is when the message goes, heading and writing, whatever was changed in
 * it since. Its detail is the entry's first words. Null when the entry is more than `resolve` takes (`CHIP_TEXT_CHARS`,
 * counted as the file holds it, so never under).
 * A page sent no id for the entry (an engine that sends none) stages what such a page always has: the `block` chips of
 * the entry's writing, in order, or its heading alone when it has none; null when they are more than one message
 * resolves (`CHIP_LIMITS.perMessage`). Writing not saved yet (a draft) is not in the file and is left out either way.
 */
export function entryChips(head: BlockNode): Chip[] | null {
	const writing: BlockNode[] = [];
	for (let n = head.nextElementSibling as BlockNode | null; n !== null && !n.classList.contains('entry-head'); n = n.nextElementSibling as BlockNode | null) {
		if (!n.classList.contains('draft') && n._text !== undefined) writing.push(n);
	}
	const entry = head.dataset.entry;
	if (entry === undefined) {
		const staged = writing.length > 0 ? writing : [head];
		return staged.length > CHIP_LIMITS.perMessage ? null : staged.map((n) => blockChip(n, n._text ?? ''));
	}
	if (Number((writing.at(-1) ?? head).dataset.end) - Number(head.dataset.start) > CHIP_TEXT_CHARS) return null;
	const date = head.dataset.date!;
	return [{
		plugin: PLUGIN_ID,
		kind: 'entry',
		ref: { date, entry },
		label: clamp(`${shortDate(date)} · ${entryLabelOf(head)}`, CHIP_LIMITS.labelChars),
		detail: clamp(snippet((writing[0] ?? head)._text ?? ''), CHIP_LIMITS.detailChars),
	}];
}

/**
 * The characters `resolve` would send for these days, or more: each page's file (its last block's end, and its last line
 * end), a blank line between. A page whose size is not known (too big to read) counts as too much.
 */
function textChars(days: Iterable<Day>): number {
	let chars = 0;
	let pages = 0;
	for (const day of days) {
		if (!day.exists) continue;
		const last = day.blocks.at(-1);
		if (last === undefined && day.problems.length > 0) return Infinity;
		chars += last === undefined ? 0 : last.end + 1;
		pages += 1;
	}
	return chars + 2 * Math.max(0, pages - 1);
}

/** Days as one chip, `2 Nov – 8 Nov`, or `Sat 7 Nov` for one day; null when `resolve` would refuse it as too much. */
export function daysChip(range: Range, days: Iterable<Day>): Chip | null {
	const count = daysBetween(range.from, range.to);
	if (count < 1 || count > CHIP_DAYS || textChars(days) > CHIP_TEXT_CHARS) return null;
	return {
		plugin: PLUGIN_ID,
		kind: 'days',
		ref: { from: range.from, to: range.to },
		label: count === 1 ? shortDate(range.from) : `${dayMonth(range.from)} – ${dayMonth(range.to)}`,
		detail: count === 1 ? say('journal.view.chip.day') : say('journal.view.chip.days', { count }),
	};
}
