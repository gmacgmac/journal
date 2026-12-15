// The page's type, held as rules of the stylesheet: every face on offer has its rule, every family the sheet names is a
// face the folder ships, and a to-do's box is centred by its line's own height. Read from the source: no browser lays the
// page out here. How the faces and a box measure on a real screen is checked by hand on the dev page (spec § Not covered).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { FONTS } from '../../src/manifest.ts';
import { FACES } from '../../src/view/options.ts';
import { declared } from './colour-math.ts';
import { readStylesheet, withoutComments } from './css.ts';

const CSS = withoutComments(readStylesheet());
const TOKENS = declared(CSS, '.journal');
const FACES_CSS = withoutComments(fs.readFileSync(path.join(import.meta.dirname, '../../src/view/fonts.css'), 'utf8'));
/** The declarations of the first rule whose selector is `selector`. */
const ruleOf = (selector: string) => new RegExp(`(?:^|[\\s;{}])${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^{}]*)\\}`).exec(CSS)?.[1] ?? '';

describe('the page’s type (a stylesheet check, read from the source: no browser lays it out here)', () => {
	it('every face on offer has its rule: the first is what a root wears with none, each other sets its face, its titles’ and its size', () => {
		const [first, ...others] = FACES;
		assert.equal(first, 'figtree');
		assert.match(TOKENS.get('--journal-face') ?? '', /^"journal-figtree", /);
		assert.match(TOKENS.get('--journal-title-face') ?? '', /^"journal-bricolage", /);
		assert.ok(Number(TOKENS.get('--journal-adj')) > 0.9, 'its own size adjustment');
		assert.equal(TOKENS.get('--journal-size'), 'calc(15px * var(--journal-scale) * var(--journal-adj))');
		for (const face of others) {
			const rule = ruleOf(`&[data-face='${face}']`);
			for (const token of ['--journal-face', '--journal-title-face']) assert.ok(rule.includes(`${token}:`), `${face} sets ${token}`);
		}
		// Literata takes the default's adjustment; the other two bring their own.
		for (const face of ['bricolage', 'app']) assert.match(ruleOf(`&[data-face='${face}']`), /--journal-adj: 0\.\d+;/, face);
		assert.match(ruleOf("&[data-face='literata']"), /--journal-leading: 1\.55;/);
		assert.equal(TOKENS.get('--journal-leading'), '1.5');
	});

	it('every family the sheet names is one fonts.css declares, from a file the manifest lists, and no face is declared unused', () => {
		const named = new Set([...CSS.matchAll(/"(journal-[\w-]+)"/g)].map((m) => m[1]!));
		const faces = [...FACES_CSS.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]!);
		const families = new Set(faces.map((f) => /font-family:\s*"([^"]+)"/.exec(f)![1]!));
		assert.deepEqual([...named].sort(), [...families].sort());
		assert.deepEqual(faces.map((f) => /url\("fonts\/([^"]+)"\)/.exec(f)![1]!).sort(), [...FONTS].sort());
	});

	it('a to-do’s box takes its item’s font and is centred on the first line by the line’s own height, with no nudge of its own', () => {
		const box = ruleOf('input.todo');
		assert.match(box, /font: inherit;/, 'so 1em is the words’ size and 1lh their line');
		assert.match(box, /margin: calc\(\(1lh - 1em\) \/ 2\) /);
		assert.match(box, /width: 1em; height: 1em;/);
		assert.doesNotMatch(box, /vertical-align|top:|translate/);
	});
});
