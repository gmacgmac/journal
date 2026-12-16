// The focus ring shows only for Tab (GM, 2026-11-09; src/view/focus.ts): focus a pointer press gave is marked, and the
// stylesheet draws no ring on it, so a modifier pressed afterwards lights nothing; focus Tab gave is never marked; writing
// is never marked; and the mark only ever turns the ring off.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { trackFocusSource } from '../../src/view/focus.ts';
import { readStylesheet, withoutComments } from './css.ts';
import { FakeEvent, fire, installDom, newRoot, settle, type FakeElement } from './fake-dom.ts';
import { fileOf, mounted, recent } from './fake-host.ts';

const CSS = withoutComments(readStylesheet());
const focusIn = (target: FakeElement) => target.dispatchEvent(new FakeEvent('focusin', { relatedTarget: null }));

describe('the focus ring', () => {
	before(() => installDom());

	it('marks what a pointer press focused, and not what Tab focused, whatever key came between', () => {
		const root = newRoot() as unknown as FakeElement;
		const button = document.createElement('button') as unknown as FakeElement;
		const other = document.createElement('button') as unknown as FakeElement;
		root.append(button, other);
		const stop = trackFocusSource(root as unknown as HTMLElement);
		fire(button, 'pointerdown');
		focusIn(button);
		assert.ok(button.hasAttribute('data-pointer-focus'));
		fire(document, 'keydown', { key: 'Shift' });
		assert.ok(button.hasAttribute('data-pointer-focus'), 'a modifier changes nothing');
		fire(button, 'focusout');
		fire(document, 'keydown', { key: 'Tab' });
		focusIn(other);
		assert.ok(!other.hasAttribute('data-pointer-focus'), 'Tab shows the ring');
		stop();
		assert.equal(root.listenerCount() + (document as unknown as FakeElement).listenerCount(), 0);
	});

	it('never marks writing, where the ring says where typing goes', () => {
		const root = newRoot() as unknown as FakeElement;
		const writing = document.createElement('div') as unknown as FakeElement;
		writing.setAttribute('contenteditable', 'true');
		root.append(writing);
		const stop = trackFocusSource(root as unknown as HTMLElement);
		fire(writing, 'pointerdown');
		focusIn(writing);
		assert.ok(!writing.hasAttribute('data-pointer-focus'));
		stop();
	});

	it('every focus-visible ring reads --journal-ring, which the mark sets to nothing (a stylesheet check, read from the source)', () => {
		const rings = CSS.split('\n').filter((l) => l.includes(':focus-visible') && /outline|box-shadow/.test(l));
		assert.ok(rings.length > 0);
		for (const line of rings) assert.ok(!line.includes('var(--journal-focus)'), line.trim());
		assert.match(CSS, /\[data-pointer-focus\]\s*\{\s*--journal-ring:\s*transparent;\s*\}/);
		assert.match(CSS, /--journal-ring:\s*var\(--journal-focus\);/);
	});
});

describe('focus stays in the page (FIX_06)', () => {
	before(() => installDom());
	const q = (root: unknown, sel: string) => (root as HTMLElement).querySelector(sel) as unknown as FakeElement;
	const active = () => document.activeElement as unknown as FakeElement;
	const undoButton = (m: { root: HTMLElement }) => q(q(m.root, '.toast'), 'button');

	it('after a tick, focus is on the same box', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, '## 08:00 · List <!-- id:1f3a9c0e-0 -->', '- [ ] one\n- [ ] two')));
		const boxes = () => [...m.root.querySelectorAll('input.todo')] as unknown as FakeElement[];
		const second = boxes()[1]!;
		second.checked = true;
		fire(second, 'click');
		await settle();
		assert.equal(m.written(from), fileOf(from, '## 08:00 · List', '- [ ] one\n- [x] two'));
		assert.equal(active(), boxes()[1], 'the box drawn again, at the same place');
		assert.ok(boxes()[1]!.checked);
		m.view.unmount();
	});

	it('after the first tick on a day with no stored ids, focus is on the same box, though the save stored them', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, '## 08:00 · List', '- [ ] one\n- [ ] two')));
		const boxes = () => [...m.root.querySelectorAll('input.todo')] as unknown as FakeElement[];
		const second = boxes()[1]!;
		second.checked = true;
		fire(second, 'click');
		await settle();
		assert.match(m.files.get(from)!, /^## 08:00 · List <!-- id:[^ ]+ -->$/m, 'the save stored the entry’s id');
		assert.equal(active(), boxes()[1], 'the box drawn again, at the same place');
		m.view.unmount();
	});

	it('after an undo that removed its block, focus is inside the page, on the block before it', async () => {
		const { from } = recent();
		const m = await mounted((h) => h.files.set(from, fileOf(from, '## 00:01 · Walk <!-- id:1f3a9c0e-0 -->', 'One.')));
		fire(q(m.root, '.day[data-date="' + from + '"] .add-entry[data-timed="true"]'), 'click');
		q(m.root, '.entry-draft .entry-body p').replaceChildren('Tea.');
		fire(q(m.root, '[data-act="done"]'), 'click');
		await settle();
		assert.equal(m.calls.edits.length, 1);
		fire(undoButton(m), 'click');
		await settle();
		assert.equal(m.calls.edits.length, 2);
		assert.ok(m.root.contains(active() as unknown as Node), 'focus is not on a node taken off the page');
		assert.equal((active() as unknown as { _text?: string })._text, 'One.');
		m.view.unmount();
	});

	it('after an undo that removed its day’s last entry, focus is on the day', async () => {
		const { to } = recent();
		const m = await mounted();
		fire(q(m.root, `.day[data-date="${to}"] .add-zone > .add-entry[data-timed="true"]`), 'click');
		q(m.root, '.entry-draft .entry-body p').replaceChildren('Hello.');
		fire(q(m.root, '[data-act="done"]'), 'click');
		await settle();
		assert.equal(m.calls.edits.length, 1);
		fire(undoButton(m), 'click');
		await settle();
		assert.equal(m.calls.edits.length, 2);
		assert.ok(m.root.contains(active() as unknown as Node));
		assert.equal(active(), q(m.root, `.day[data-date="${to}"]`));
		assert.equal(active().getAttribute('tabindex'), '-1');
		m.view.unmount();
	});
});
