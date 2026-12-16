// FIX_09 (D24, D25): Delete's bin hangs at the bottom right of the field being written in. The fake DOM has no layout,
// so boxes are given by class here; what a browser measured is in the task's notes.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { inside, readStylesheet, valuesOf, withoutComments } from './css.ts';
import { fire, FakeElement, installDom } from './fake-dom.ts';
import { fileOf, mounted, recent } from './fake-host.ts';

const q = (root: HTMLElement, sel: string) => root.querySelector(sel) as unknown as FakeElement;
const CSS = withoutComments(readStylesheet());

/** Boxes by class: the day at (100, 50), each field in its own place. */
const boxes: Record<string, { left: number; top: number; right: number; bottom: number }> = {
	day: { left: 100, top: 50, right: 820, bottom: 900 },
	title: { left: 180, top: 120, right: 500, bottom: 150 },
	time: { left: 120, top: 120, right: 170, bottom: 150 },
	paragraph: { left: 110, top: 200, right: 810, bottom: 260 },
};
const original = FakeElement.prototype.getBoundingClientRect;

describe('Delete’s bin stands by the field being written in', () => {
	before(() => {
		installDom();
		FakeElement.prototype.getBoundingClientRect = function (this: FakeElement) {
			const b = Object.entries(boxes).find(([k]) => this.classList.contains(k) || this.getAttribute('data-kind') === k)?.[1];
			return { ...(b ?? { left: 0, top: 0, right: 0, bottom: 0 }), width: 0, height: 0 } as DOMRect;
		} as typeof original;
	});
	after(() => { FakeElement.prototype.getBoundingClientRect = original; });

	const corner = (bin: FakeElement, box: { right: number; bottom: number }) => {
		const s = bin.style as unknown as { top: string; left: string };
		assert.equal(parseFloat(s.left), box.right - boxes.day!.left, 'left edge from the field’s right edge');
		assert.equal(parseFloat(s.top), box.bottom - boxes.day!.top, 'top from the field’s bottom edge');
	};

	it('a title being written in: at the title’s corner; focus moved to the time: at the time’s corner', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, '## 09:00 · Gym', 'Leg day.')));
		fire(q(m.root, '.block.entry-head'), 'click');
		const bin = q(m.root, '.block-bin');
		const title = q(m.root, '.entry-head .title');
		const time = q(m.root, '.entry-head .time');
		title.focus();
		fire(title, 'focusin');
		corner(bin, boxes.title!);
		time.focus();
		fire(time, 'focusin');
		corner(bin, boxes.time!);
		m.view.unmount();
	});

	it('a paragraph written in: at its block’s corner', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, '## 09:00 · Gym', 'Leg day.')));
		fire(q(m.root, '.block[data-kind="paragraph"]'), 'click');
		corner(q(m.root, '.block-bin'), boxes.paragraph!);
		m.view.unmount();
	});
});

describe('the bin’s place and weight are the same at every width (a stylesheet check, read from the source)', () => {
	it('hangs 8px above the corner with its right edge 45% of its width past it, and no container rule moves it', () => {
		assert.deepEqual(valuesOf(CSS, '.block-bin', 'transform'), ['translate(-55%, -8px)']);
		assert.deepEqual(valuesOf(CSS, '.block-bin', 'right'), []);
		assert.equal(/@container[^{]*\{[^]*?\.block-bin/.test(CSS.slice(CSS.indexOf('.block-bin') - 400)), false);
		assert.equal(CSS.includes('min-width: 808px'), false);
	});

	it('is at 0.8 at rest, full when pointed at, focused or pressed, always full where nothing can hover, and fades in 120ms unless motion is reduced', () => {
		const none = inside(CSS, CSS.indexOf('@media (hover: none) { .block-bin'));
		assert.deepEqual(valuesOf(CSS.replace(none, ''), '.block-bin', 'opacity'), ['0.8']);
		assert.deepEqual(valuesOf(CSS, '.block-bin:is(:hover, :focus-visible, :active)', 'opacity'), ['1']);
		assert.deepEqual(valuesOf(none, '.block-bin', 'opacity'), ['1']);
		const reduced = inside(CSS, CSS.indexOf('@media (prefers-reduced-motion: reduce) { .block-bin'));
		assert.deepEqual(valuesOf(CSS.replace(reduced, ''), '.block-bin', 'transition'), ['opacity 120ms']);
		assert.deepEqual(valuesOf(reduced, '.block-bin', 'transition'), ['none']);
	});
});
