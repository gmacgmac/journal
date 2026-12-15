// The manifest's source, written to `manifest.json` by `bin/build-plugin.ts` (docs/specification/plugin.md § The manifest).
// Text is a words key, never the text; a tool's `input` is its schema exactly as `tools.list()` gives it.
import type { PluginManifest } from './vendor/plugin-host/plugin-host.ts';
import { toolDecls } from './engine/tools/schemas.ts';
import { SEAM } from './seam.ts';

/** The plugin's id: the manifest's, and the one every chip the view makes carries. */
export const PLUGIN_ID = 'journal';

/** The faces the view's sheet declares (`src/view/fonts.css`), shipped in `view/fonts/` beside the sheet. */
export const FONTS = [
	'figtree-variable.woff2', 'bricolage-grotesque-latin-wght-normal.woff2',
	'literata-latin-wght-normal.woff2', 'literata-latin-wght-italic.woff2',
];

/** Each family's licence (all OFL, which asks that its text goes wherever the face goes), beside the faces in `src/view/fonts/`. */
export const FONT_LICENCES = ['OFL-figtree.txt', 'OFL-bricolage-grotesque.txt', 'OFL-literata.txt'];

/** The words of the change line each kind of write names (docs/specification/plugin.md § Tools, What a write gives). */
export const CHANGE_WORDS = ['journal.change.entry', 'journal.change.replace', 'journal.change.delete', 'journal.change.insert', 'journal.change.remove'];

export function manifestOf(version: string): PluginManifest {
	return {
		id: PLUGIN_ID,
		name: 'journal.plugin.name',
		version,
		seam: SEAM,
		icon: 'journal',
		view: { module: 'view/journal.js', styles: ['view/journal.css'], export: 'mount', fonts: FONTS.map((f) => `view/fonts/${f}`) },
		engine: { module: 'engine/engine.js', export: 'createEngine' },
		chips: [
			{ kind: 'block', words: 'journal.plugin.chips.block' },
			{ kind: 'entry', words: 'journal.plugin.chips.entry' },
			{ kind: 'days', words: 'journal.plugin.chips.days' },
		],
		tools: toolDecls(),
		skill: 'skill.md',
		words: 'words.json',
		changeWords: CHANGE_WORDS,
	};
}
