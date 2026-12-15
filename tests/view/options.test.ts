// The Journal's own options (GM, 2026-12-15): the face, where a day's date stands, and compact days. Kept per bot through
// the host's store, as the place is; the root wears them for the stylesheet, so a choice shows at once; a lost, broken or
// foreign value answers its default.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { DEFAULT_OPTIONS, keepOptions, readOptions } from '../../src/view/options.ts';
import { say } from '../../src/view/words.ts';
import { fire, installDom, type FakeElement } from './fake-dom.ts';
import { mounted } from './fake-host.ts';

const q = (root: HTMLElement, sel: string) => root.querySelector(sel) as unknown as FakeElement;
const storeOf = (value: string | null = null) => {
	const map = new Map<string, string>(value === null ? [] : [['options', value]]);
	return { map, store: { get: (k: string) => map.get(k) ?? null, set: (k: string, v: string) => void map.set(k, v) } };
};
const worn = (root: HTMLElement) => [root.getAttribute('data-face'), root.getAttribute('data-dates'), root.getAttribute('data-days')];

describe('the Journal’s own options', () => {
	before(installDom);

	it('the first time: Figtree with titles in Bricolage, the date in the margin, days open', () => {
		assert.deepEqual(readOptions(storeOf().store), { face: 'figtree', date: 'margin', days: 'open' });
		assert.deepEqual(DEFAULT_OPTIONS, { face: 'figtree', date: 'margin', days: 'open' });
	});

	it('come back as they were kept', () => {
		const { store } = storeOf();
		keepOptions(store, { face: 'literata', date: 'over', days: 'compact' });
		assert.deepEqual(readOptions(store), { face: 'literata', date: 'over', days: 'compact' });
	});

	it('a value that is missing or not one on offer answers its default, each by itself; a store that throws is ignored', () => {
		assert.deepEqual(readOptions(storeOf(JSON.stringify({ face: 'comic', date: 'over' })).store), { face: 'figtree', date: 'over', days: 'open' });
		assert.deepEqual(readOptions(storeOf(JSON.stringify({ face: 'app', date: 7, days: 'compact' })).store), { face: 'app', date: 'margin', days: 'compact' });
		for (const bad of ['', '{', '[]', '"literata"', 'null']) assert.deepEqual(readOptions(storeOf(bad).store), DEFAULT_OPTIONS, bad);
		const throwing = { get: () => { throw new Error('gone'); }, set: () => { throw new Error('full'); } };
		assert.deepEqual(readOptions(throwing), DEFAULT_OPTIONS);
		assert.doesNotThrow(() => keepOptions(throwing, DEFAULT_OPTIONS));
	});

	it('the toolbar’s control for them is a cog, with no word on it, named for a reader of the page', async () => {
		const m = await mounted();
		const control = q(m.root, '[data-options]');
		assert.ok(control.querySelector('svg.icon') !== null);
		assert.equal(control.textContent, '');
		assert.deepEqual([control.getAttribute('aria-label'), control.getAttribute('title')], [say('journal.view.options.button'), say('journal.view.options.button')]);
		m.view.unmount();
	});

	it('the root wears them from the first draw; a choice in the panel shows at once, is kept, and is worn by the next mount', async () => {
		const kept = new Map<string, string>();
		const m = await mounted((h) => h.useStore(kept));
		assert.deepEqual(worn(m.root), ['figtree', 'margin', 'open']);
		const control = q(m.root, '[data-options]');
		assert.equal(control.getAttribute('aria-label'), say('journal.view.options.button'));
		fire(control, 'click');
		const names = [...m.root.querySelectorAll('.options-menu .options-section')].map((n) => n.textContent);
		assert.deepEqual(names, [say('journal.view.options.font'), say('journal.view.options.date'), say('journal.view.options.days')]);
		assert.deepEqual([...m.root.querySelectorAll('.options-menu [role="radio"]')].map((b) => b.textContent), [
			'Bricolage & Figtree', 'Bricolage', 'Literata', 'The app’s font', 'In the margin', 'Over the day', 'Open', 'Compact',
		]);
		for (const value of ['literata', 'over', 'compact']) fire(q(m.root, `.options-menu [data-value="${value}"]`), 'click');
		assert.deepEqual(worn(m.root), ['literata', 'over', 'compact']);
		assert.ok(m.root.querySelector('.options-menu') !== null, 'the panel stays, to try another');
		assert.deepEqual([...m.root.querySelectorAll('.options-menu [aria-checked="true"]')].map((b) => b.getAttribute('data-value')), ['literata', 'over', 'compact']);
		assert.deepEqual(JSON.parse(kept.get('options')!), { face: 'literata', date: 'over', days: 'compact' });
		fire(control, 'click');
		assert.equal(m.root.querySelector('.options-menu'), null, 'a second press on the control closes it');
		m.view.unmount();
		const next = await mounted((h) => h.useStore(kept));
		assert.deepEqual(worn(next.root), ['literata', 'over', 'compact']);
		next.view.unmount();
	});

	it('each option is a radio group: an arrow moves the choice, round from the last to the first', async () => {
		const m = await mounted();
		fire(q(m.root, '[data-options]'), 'click');
		const [faces, dates] = [...m.root.querySelectorAll('.options-menu [role="radiogroup"]')] as unknown as FakeElement[];
		fire(faces!, 'keydown', { key: 'ArrowRight' });
		assert.equal(m.root.getAttribute('data-face'), 'bricolage');
		fire(faces!, 'keydown', { key: 'ArrowLeft' });
		fire(faces!, 'keydown', { key: 'ArrowLeft' });
		assert.equal(m.root.getAttribute('data-face'), 'app');
		fire(dates!, 'keydown', { key: 'ArrowDown' });
		assert.equal(m.root.getAttribute('data-dates'), 'over');
		assert.deepEqual([...faces!.querySelectorAll('[role="radio"]')].map((b) => b.tabIndex), [-1, -1, -1, 0], 'Tab lands on the one chosen');
		m.view.unmount();
	});
});
