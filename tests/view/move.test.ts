// Moving an entry (GM, 2026-11-19): the edit the view sends. Which places are allowed and how the bytes move are tested with
// the rules themselves (`tests/format.test.ts`, `tests/store.test.ts`); here, that the view names the entries right.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dateHeading, entrySpans, entrySpansOf, keyedBlocks } from '../../src/format/index.ts';
import { entryName, isStill, moveEditOf } from '../../src/view/move.ts';

const DATE = '2026-11-08';
const day = (...parts: string[]) => `${dateHeading(DATE)}\n\n${parts.join('\n\n')}\n`;
const spans = (text: string) => entrySpans(keyedBlocks(text).slice(1));

const TEXT = day('## Weekend', 'Leaving early.', '## 16:40', 'Tea.', '## Notes', 'A note.', '## 17:09', 'oh toodles');

describe('the edit that moves an entry', () => {
	const head = (e: { blocks: { key: string }[] }) => e.blocks[0]!.key;

	it('names the entry and the one it goes in front of, by each heading’s key', () => {
		const s = spans(TEXT);
		assert.deepEqual(moveEditOf(DATE, s, 0, 3), { op: 'move', date: DATE, entry: head(s[0]!), blocks: s[0]!.blocks.map((b) => b.key), before: head(s[3]!) });
		assert.deepEqual(moveEditOf(DATE, s, 2, 0), { op: 'move', date: DATE, entry: head(s[2]!), blocks: s[2]!.blocks.map((b) => b.key), before: head(s[0]!) });
	});

	it('an entry that stores an id is still named by its heading’s key, as the store’s move reads it (API_04-R2)', () => {
		const s = entrySpansOf(day('## Walk <!-- id:1f3a9c0e-0 -->', 'Out.', '## Notes <!-- id:2b4d6f80-0 -->', 'A note.'));
		assert.notEqual(s[0]!.id, head(s[0]!), 'the stored id is not the key');
		const edit = moveEditOf(DATE, s, 0, 2)!;
		assert.deepEqual([edit.entry, edit.before], [head(s[0]!), null]);
		assert.equal(moveEditOf(DATE, s, 1, 0)!.before, head(s[0]!));
	});

	it('a drop past the last entry is the end of the day', () => {
		const s = spans(TEXT);
		assert.deepEqual(moveEditOf(DATE, s, 0, 4), { op: 'move', date: DATE, entry: head(s[0]!), blocks: s[0]!.blocks.map((b) => b.key), before: null });
	});

	it('nothing to send where the entry already is, or for a place that is not one', () => {
		const s = spans(TEXT);
		assert.equal(moveEditOf(DATE, s, 1, 1), null);
		assert.equal(moveEditOf(DATE, s, 1, 2), null);
		assert.equal(moveEditOf(DATE, s, 1, 9), null);
		assert.equal(moveEditOf(DATE, s, 9, 0), null);
		assert.ok(isStill(1, 1) && isStill(1, 2) && !isStill(1, 3));
	});

	it('an entry is said by its title, else its time', () => {
		assert.deepEqual(spans(TEXT).map(entryName), ['Weekend', '16:40', 'Notes', '17:09']);
	});
});
