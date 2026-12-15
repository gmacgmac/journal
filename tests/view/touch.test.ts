// The phone layout's touch targets and where Add an entry stands, held as rules of the stylesheet (screen review,
// FIX_01b): under the narrow container query every control of the toolbar and the writing bar, and Add an entry / Start
// this page, is at least `--journal-tap` (44px) high, with the wide layout untouched; and Add an entry starts its words
// where an entry's writing starts: at the page's left edge, and past the date's margin where a day has one, from the
// same two measures the day's columns use.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readStylesheet, withoutComments } from './css.ts';

const CSS = withoutComments(readStylesheet());
const NARROW = '@container journal (max-width: 559px)';

/** The text inside the braces that open at `at`. */
function inside(css: string, at: number): string {
	const open = css.indexOf('{', at);
	let depth = 0;
	for (let i = open; i < css.length; i += 1) {
		if (css[i] === '{') depth += 1;
		else if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
	}
	throw new Error('unclosed block');
}

/** Each rule of a block without nested blocks: its selectors and its declarations. */
function rules(block: string): { selectors: string[]; decls: Map<string, string> }[] {
	return [...block.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selectors: m[1]!.split(',').map((s) => s.trim().replace(/\s+/g, ' ')),
		decls: new Map(m[2]!.split(';').map((d) => d.split(':')).filter((d) => d.length >= 2).map(([k, ...v]) => [k!.trim(), v.join(':').trim()])),
	}));
}

/** Every value `selector` is given `property` in `block`. */
const valuesOf = (block: string, selector: string, property: string) =>
	rules(block).filter((r) => r.selectors.includes(selector) && r.decls.has(property)).map((r) => r.decls.get(property)!);

const narrow = inside(CSS, CSS.indexOf(NARROW));
const wide = CSS.replace(narrow, '');
/** The date in the margin: the one block of rules for it (`src/view/css/sheet.css`). */
const MARGIN = '@container journal (min-width: 560px)';
const margin = inside(CSS, CSS.indexOf(MARGIN));
const TAP = 'var(--journal-tap)';
const CONTROLS = ['.toolbar button', '.toolbar input', '.bar button', '.bar-link input', '.add-entry', '.gap-add', '.feed-more'];

describe('the page’s layout, wide and narrow (a stylesheet check, read from the source: no browser lays it out here)', () => {
	it('every control of the toolbar and the writing bar, and Add an entry, is at least --journal-tap high', () => {
		assert.ok(CSS.indexOf(NARROW) >= 0, 'the narrow layout is a container query');
		assert.match(CSS, /--journal-tap:\s*44px;/);
		for (const selector of CONTROLS) assert.ok(valuesOf(narrow, selector, 'min-height').includes(TAP), `${selector} min-height`);
		assert.ok(valuesOf(narrow, '.bar button', 'min-width').includes(TAP), 'the writing bar’s one-letter buttons are as wide');
		assert.equal(wide.includes(TAP), false, 'the desktop layout does not move');
	});

	it('Add an entry starts its words where an entry’s writing starts: at the left edge, and past the date’s margin where there is one', () => {
		const padding = valuesOf(CSS, '.add-entry', 'padding')[0] ?? '';
		const inset = /^\S+ (\S+)$/.exec(padding)?.[1];
		assert.ok(inset !== undefined, `padding ${padding}`);
		// Its own padding is taken back, so its words, not the button's edge, meet the writing's edge.
		assert.deepEqual(valuesOf(CSS.replace(margin, ''), '.add-zone', 'left'), [`-${inset}`]);
		// With the date in the margin, the day's columns and Add an entry read the same two measures.
		assert.deepEqual(valuesOf(margin, '.day', 'grid-template-columns').map((v) => v.split(' ')[0]), ['var(--journal-rail)']);
		assert.deepEqual(valuesOf(margin, '.day', 'column-gap'), ['var(--journal-rail-gap)']);
		assert.deepEqual(valuesOf(margin, '.add-zone', 'left'), [`calc(var(--journal-rail) + var(--journal-rail-gap) - ${inset})`]);
	});

	it('the date stands in the margin only from 560px, where the narrow layout ends: under it the date is the line over its day', () => {
		assert.ok(CSS.indexOf(MARGIN) >= 0);
		assert.deepEqual(valuesOf(margin, '.day-rail', 'display'), ['flex']);
		assert.deepEqual(valuesOf(margin, '.day-line', 'display'), ['none']);
		assert.deepEqual(valuesOf(CSS.replace(margin, ''), '.day-rail', 'display'), ['none']);
		assert.equal(valuesOf(narrow, '.day-rail', 'display').length, 0, 'the narrow layout says nothing of it: the line is what is written first');
	});
});
