// The phone layout's touch targets and where Add an entry stands, held as rules of the stylesheet (screen review,
// FIX_01b): under the narrow container query every control of the toolbar and the writing bar, and Add an entry / Start
// this page, is at least `--journal-tap` (44px) high, with the wide layout untouched; and Add an entry starts its words
// where an entry's writing starts: at the page's left edge, and past the date's margin where a day has one, from the
// same two measures the day's columns use.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inside, readStylesheet, valuesOf, withoutComments } from './css.ts';

const CSS = withoutComments(readStylesheet());
const NARROW = '@container journal (max-width: 559px)';

const narrow = inside(CSS, CSS.indexOf(NARROW));
const wide = CSS.replace(narrow, '');
/** The date in the margin: the one block of rules for it (`src/view/css/sheet.css`). */
const MARGIN = '@container journal (min-width: 560px)';
const margin = inside(CSS, CSS.indexOf(MARGIN));
const TAP = 'var(--journal-tap)';
const hostedCoarseHeights = [...wide.matchAll(/@media \(pointer: coarse\)/g)]
	.flatMap((rule) => valuesOf(inside(wide, rule.index), '&.journal-panel .options-choices button', 'min-height'));

describe('the page’s layout, wide and narrow (a stylesheet check, read from the source: no browser lays it out here)', () => {
	it('Add an entry and the controls that load more are at least --journal-tap high; the two bars keep their own size (steady.test.ts)', () => {
		assert.ok(CSS.indexOf(NARROW) >= 0, 'the narrow layout is a container query');
		assert.match(CSS, /--journal-tap:\s*44px;/);
		for (const selector of ['.add-entry', '.gap-add', '.feed-more']) assert.ok(valuesOf(narrow, selector, 'min-height').includes(TAP), `${selector} min-height`);
		const wideTouchSizes = [...wide.matchAll(/min-(height|width):\s*var\(--journal-tap\)/g)];
		assert.equal(wideTouchSizes.length, hostedCoarseHeights.filter((height) => height === TAP).length,
			'only the hosted options on a coarse pointer get a touch minimum outside the narrow layout');
	});

	it('hosted option buttons are at least --journal-tap high for a coarse pointer', () => {
		assert.deepEqual(hostedCoarseHeights, [TAP]);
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
