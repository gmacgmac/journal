// FIX_08 (D20 to D23), held as rules of the stylesheet: no browser lays it out here, so each test says it reads the
// source. What a browser measured is in the task's notes.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inside, readStylesheet, valuesOf, withoutComments } from './css.ts';

const CSS = withoutComments(readStylesheet());
const narrow = inside(CSS, CSS.indexOf('@container journal (max-width: 559px)'));
const coarse = [...CSS.matchAll(/@media \(pointer: coarse\)/g)].map((m) => inside(CSS, m.index)).join('\n');

describe('the bars keep one size (a stylesheet check, read from the source)', () => {
	it('no narrow-pane rule sets a bar control’s min-height or min-width to the tap size, or the toolbar’s height', () => {
		for (const s of ['.toolbar button', '.toolbar input', '.bar button', '.bar-link input']) {
			assert.deepEqual([valuesOf(narrow, s, 'min-height'), valuesOf(narrow, s, 'min-width')], [[], []], s);
		}
		assert.deepEqual(valuesOf(narrow, '.toolbar', '--journal-tool-h'), []);
		assert.deepEqual(valuesOf(narrow, '.toolbar .pdf', 'width'), ['var(--journal-tool-h)'], 'an icon alone is as wide as it is high');
	});

	it('where the pointer is coarse each control has an unseen touch area of the tap size, drawn outside its box, never a taller box', () => {
		assert.ok(CSS.includes('@media (pointer: coarse)'));
		for (const s of ['.toolbar button', '.bar button']) {
			assert.deepEqual(valuesOf(coarse, s, 'position'), ['relative'], s);
			assert.deepEqual(valuesOf(coarse, `${s}::before`, 'position'), ['absolute'], s);
			assert.deepEqual(valuesOf(coarse, `${s}::before`, 'inset'), ['min(0px, calc((100% - var(--journal-tap)) / 2))'], s);
			assert.deepEqual(valuesOf(coarse, s, 'height').concat(valuesOf(coarse, s, 'min-height')), [], `${s} is not made taller`);
		}
	});
});

describe('Delete’s bin hangs below the block, and nothing moves for it (a stylesheet check, read from the source)', () => {
	it('on the block’s bottom right: 8px above its bottom edge, 45% past its right edge; from 808px in the side margin with its bottom level with the edge', () => {
		const wide = inside(CSS, CSS.indexOf('@container journal (min-width: 808px)'));
		assert.deepEqual(valuesOf(CSS.replace(wide, ''), '.block-bin', 'transform'), ['translate(45%, -8px)']);
		assert.deepEqual(valuesOf(wide, '.block-bin', 'transform'), ['translate(calc(100% + 13px), -100%)']);
	});

	it('what ends an entry’s line does not move aside for it: no rule keeps or takes Add to chat’s room while writing', () => {
		assert.equal(CSS.includes('order: 9'), false);
		assert.deepEqual(valuesOf(CSS, '.entry-draft .time', 'margin-right'), []);
		assert.deepEqual(valuesOf(CSS, '&:not([data-chat]) .entry-head > .to-chat', 'visibility'), []);
	});
});

describe('untitled entries in a row (a stylesheet check, read from the source)', () => {
	it('the float’s own bottom margin is kept only where nothing of its entry follows, so the gap between two entries is counted once', () => {
		assert.deepEqual(valuesOf(CSS, '.entry-head:not(.has-title)', 'margin'), ['0 -4px 0 12px']);
		assert.deepEqual(valuesOf(CSS, '.entry-head:not(.has-title):has(+ :is(.entry-head, .entry-draft))', 'margin-bottom'), ['calc(var(--journal-entry-gap) - 2px)']);
	});
});
