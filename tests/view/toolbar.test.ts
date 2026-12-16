// The Journal's own toolbar (D13, D17): one list of controls made from the place (`controlsOf`), so the same list can go
// to the app's header, and a stylesheet that keeps it one row of one height. How high it is drawn at each width needs a
// real browser: FIX_07 measured it on the dev page (spec § Not covered).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dayMonth } from '../../src/view/dates.ts';
import { controlsOf } from '../../src/view/toolbar.ts';
import { say } from '../../src/view/words.ts';
import { inside, readStylesheet, valuesOf, withoutComments } from './css.ts';

const TODAY = '2026-12-16';

describe('the toolbar’s controls, from the place', () => {
	it('in Journal: the toggle, its word the view shown, then Page, PDF when the host can save one, and the cog', () => {
		const list = controlsOf({ view: 'journal', date: null }, TODAY, { pdf: true });
		assert.deepEqual(list.map((c) => c.kind), ['view', 'page', 'pdf', 'options']);
		assert.deepEqual(list[0], { kind: 'view', view: 'journal', word: 'Journal', name: say('journal.view.views.switch', { now: 'Journal', other: 'Day' }) });
		assert.deepEqual(controlsOf({ view: 'journal', date: null }, TODAY, { pdf: false }).map((c) => c.kind), ['view', 'page', 'options']);
	});

	it('in Day: the day beside the toggle, its weekday and its date as two parts, so either can stack over the other', () => {
		const [view, day] = controlsOf({ view: 'day', date: '2026-12-14' }, TODAY, { pdf: true });
		assert.equal(view?.kind === 'view' && view.word, 'Day');
		assert.deepEqual(day, { kind: 'day', date: '2026-12-14', weekday: 'Mon', dayMonth: dayMonth('2026-12-14'), hint: say('journal.view.nav.pick') });
		const [, now] = controlsOf({ view: 'day', date: TODAY }, TODAY, { pdf: true });
		assert.equal(now?.kind === 'day' && now.weekday, say('journal.view.today'), 'today is named so');
	});
});

describe('one row of one height (a stylesheet check, read from the source: no browser lays it out here)', () => {
	const CSS = withoutComments(readStylesheet());
	const narrow = inside(CSS, CSS.indexOf('@container journal (max-width: 559px)'));

	it('every control of the toolbar is the bar’s one height, and the row never wraps, wide or narrow', () => {
		assert.deepEqual(valuesOf(CSS, '.toolbar button', 'height'), ['var(--journal-tool-h)']);
		assert.deepEqual(valuesOf(CSS, '.toolbar', 'flex-wrap'), ['nowrap']);
		assert.deepEqual(valuesOf(narrow, '.toolbar', '--journal-tool-h'), [], 'one height at every width');
		assert.deepEqual(valuesOf(narrow, '.toolbar', 'flex-wrap'), []);
	});

	it('short of room the day stacks its weekday over its date, one size, centred', () => {
		assert.deepEqual(valuesOf(narrow, '.day-name', 'flex-direction'), ['column']);
		assert.deepEqual(valuesOf(narrow, '.day-name', 'align-items'), ['center']);
		assert.deepEqual(valuesOf(CSS, '.pick-wd', 'font-size').concat(valuesOf(CSS, '.pick-dm', 'font-size')), []);
	});
});
