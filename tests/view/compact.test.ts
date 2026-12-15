// Compact days (GM, 2026-12-15) on the whole mount: an entry that is closed is opened by a press or by Enter, which
// writes nothing; an open one is written in as everywhere else. With days open, nothing changes. How a closed entry looks
// (its heading and two lines) is the stylesheet's and needs a real browser (spec § Not covered).
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { fire, installDom, settle, type FakeElement } from './fake-dom.ts';
import { fakeHost, fileOf, mounted, recent } from './fake-host.ts';

const blocks = (root: HTMLElement) => [...root.querySelectorAll('.block')] as unknown as FakeElement[];
const compact = (h: ReturnType<typeof fakeHost>) => h.host.store.set('options', JSON.stringify({ days: 'compact' }));
const editing = (root: HTMLElement) => root.querySelectorAll('.editing').length;

describe('compact days', () => {
	before(installDom);

	it('a press on a closed entry opens it and writes nothing; a press on it once open writes there', async () => {
		const { to } = recent();
		const m = await mounted((h) => (h.files.set(to, fileOf(to, '## 08:00 · Walk', 'One.', 'Two.')), compact(h)));
		assert.equal(m.root.getAttribute('data-days'), 'compact');
		const [head, one, two] = blocks(m.root);
		fire(one!, 'click');
		assert.equal(editing(m.root), 0);
		assert.deepEqual([head, one, two].map((n) => n!.classList.contains('open')), [true, true, true]);
		fire(one!, 'click');
		assert.ok(one!.classList.contains('editing'));
		assert.deepEqual(m.calls.edits, []);
		m.view.unmount();
	});

	it('Enter does the same from the keys: the first opens the entry, the second writes', async () => {
		const { to } = recent();
		const m = await mounted((h) => (h.files.set(to, fileOf(to, '## 08:00 · Walk', 'One.')), compact(h)));
		const [head] = blocks(m.root);
		fire(head!, 'keydown', { key: 'Enter' });
		assert.ok(head!.classList.contains('open'));
		assert.equal(editing(m.root), 0);
		fire(head!, 'keydown', { key: 'Enter' });
		assert.ok(head!.classList.contains('editing'));
		m.view.unmount();
	});

	it('a box in a closed entry still ticks, and leaves it closed', async () => {
		const { to } = recent();
		const m = await mounted((h) => (h.files.set(to, fileOf(to, '## 08:00 · List', '- [ ] water the plants')), compact(h)));
		const box = m.root.querySelector('input.todo') as unknown as FakeElement;
		box.checked = true;
		fire(box, 'click');
		await settle();
		assert.equal(m.files.get(to), fileOf(to, '## 08:00 · List', '- [x] water the plants'));
		assert.equal(m.root.querySelectorAll('.block.open').length, 0);
		m.view.unmount();
	});

	it('a reveal of a block opens its entry, so there is something to show', async () => {
		const { to } = recent();
		const m = await mounted((h) => (h.files.set(to, fileOf(to, '## 08:00 · Walk', 'One.', 'Two.')), compact(h)));
		const [head, , two] = blocks(m.root);
		m.view.reveal({ date: to, key: two!.getAttribute('data-key')! });
		await settle();
		assert.ok(head!.classList.contains('open') && two!.classList.contains('open'));
		m.view.unmount();
	});

	it('with days open, a press writes at once', async () => {
		const { to } = recent();
		const m = await mounted((h) => h.files.set(to, fileOf(to, '## 08:00 · Walk', 'One.')));
		const [, one] = blocks(m.root);
		fire(one!, 'click');
		assert.ok(one!.classList.contains('editing'));
		m.view.unmount();
	});
});
