// Reading a stylesheet as text, for the view's CSS tests: comments out, and the preludes of its top-level rules.
import fs from 'node:fs';
import path from 'node:path';

export const withoutComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The preludes of the sheet's top-level rules and at-rules, in order. */
export function topLevel(css: string): string[] {
	const out: string[] = [];
	let depth = 0;
	let start = 0;
	for (let i = 0; i < css.length; i += 1) {
		if (css[i] === '{') {
			if (depth === 0) out.push(css.slice(start, i).trim());
			depth += 1;
		} else if (css[i] === '}') {
			depth -= 1;
			if (depth === 0) start = i + 1;
		}
	}
	return out;
}

const viewDir = path.join(import.meta.dirname, '../../src/view');

/** The whole view stylesheet: `journal.css` with each `@import` replaced, in order, by the part it names, so a test
 *  sees the same rules the build ships however the sheet is divided. */
export function readStylesheet(): string {
	const index = fs.readFileSync(path.join(viewDir, 'journal.css'), 'utf8');
	return index.replace(/@import url\('([^']+)'\);/g, (_m, rel: string) => fs.readFileSync(path.join(viewDir, rel), 'utf8'));
}

/** The text inside the braces that open at `at`. */
export function inside(css: string, at: number): string {
	const open = css.indexOf('{', at);
	let depth = 0;
	for (let i = open; i < css.length; i += 1) {
		if (css[i] === '{') depth += 1;
		else if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
	}
	throw new Error('unclosed block');
}

/** Each rule of a block without nested blocks: its selectors and its declarations. */
export function rules(block: string): { selectors: string[]; decls: Map<string, string> }[] {
	return [...block.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		// A comma inside brackets (`:is(.a, .b)`) is part of one selector, not the end of it.
		selectors: m[1]!.split(/,(?![^(]*\))/).map((s) => s.trim().replace(/\s+/g, ' ')),
		decls: new Map(m[2]!.split(';').map((d) => d.split(':')).filter((d) => d.length >= 2).map(([k, ...v]) => [k!.trim(), v.join(':').trim()])),
	}));
}

/** Every value `selector` is given `property` in `block`. */
export const valuesOf = (block: string, selector: string, property: string) =>
	rules(block).filter((r) => r.selectors.includes(selector) && r.decls.has(property)).map((r) => r.decls.get(property)!);
