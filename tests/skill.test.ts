// The skill (docs/specification/plugin.md § The skill): within its budget, and true to the tools it names.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createEngine } from '../src/engine/engine.ts';
import { READ_MAX_DAYS } from '../src/engine/tools/index.ts';
import { manifestOf } from '../src/manifest.ts';
import { SKILL_BYTES } from '../src/vendor/plugin-host/plugin-host.ts';
import { WORDS } from '../words/words.ts';
import { scratch } from './fixtures/days.ts';

const skill = fs.readFileSync(path.join(import.meta.dirname, '../skill/SKILL.md'), 'utf8');
const tools = manifestOf('0.0.0').tools.map((d) => d.name);

describe('the skill', () => {
	it('the skill is within SKILL_BYTES', () => {
		const bytes = Buffer.byteLength(skill, 'utf8');
		assert.ok(bytes <= SKILL_BYTES, `${bytes} bytes, budget ${SKILL_BYTES}`);
	});

	// nclite lists a plugin's skill by its front matter and opens the rest when the bot needs it (progressive disclosure,
	// GM 2026-11-07): `name` is the plugin's id, `label` the few plain words Bot › Skills names it by (nclite handover,
	// 2026-11-09), `description` one line that says when to read it. Simple `key: value` lines, as nclite reads them.
	it('the skill opens with front matter naming the plugin, labelling it, and saying when to read it', () => {
		const m = /^---\nname: (.+)\nlabel: (.+)\ndescription: (.+)\n---\n\n# /.exec(skill);
		assert.ok(m, 'front matter with name, label and description, then the title');
		assert.equal(m[1], manifestOf('0.0.0').id);
		assert.ok(m[2]!.split(' ').length <= 5, `a few words: ${m[2]}`);
		assert.ok(m[3]!.length <= 1000, `${m[3]!.length} characters`);
		assert.match(m[3]!, /^The person's journal.*Read this before/);
	});

	it('every tool the skill names is a tool of the manifest', () => {
		const named = new Set([...skill.matchAll(/`([a-z]+_[a-z_]+)`/g)].map((m) => m[1]!));
		assert.deepEqual([...named].filter((n) => !tools.includes(n)), []);
		assert.deepEqual(tools.filter((n) => !named.has(n)), [], 'and it names every tool');
		assert.ok(skill.includes(`at most ${READ_MAX_DAYS} days`), 'the read limit it states is the code\'s');
	});

	it('every refusal that sends the bot to the file is named where the skill says what to do when refused', () => {
		// The skill forbids writing the files, except where a refusal says to: each such refusal is listed there.
		const section = skill.slice(skill.indexOf('## When a change is refused'));
		const toFile = Object.entries(WORDS as Record<string, string>)
			.filter(([k, v]) => k.startsWith('journal.refusal.') && v.includes('.journal/{path}')).map(([k]) => k.slice('journal.refusal.'.length));
		assert.ok(toFile.includes('malformed'), `found ${toFile.join(', ')}`);
		assert.deepEqual(toFile.filter((code) => !section.includes(`\`${code}\``)), []);
	});

	it('the skill says what add_entry takes as the version of a day with no page', async (t) => {
		const { dir, done } = scratch(true);
		t.after(done);
		const engine = createEngine({ dir, name: () => 'A bot', warn: () => {}, flags: {} });
		const ctx = { caller: { by: 'agent' as const, agent: 'bot-0123456789abcdef' }, signal: new AbortController().signal };
		const r = await engine.tools.call('add_entry', { date: '2026-11-07', time: '09:00', text: 'First.', version: null }, ctx);
		assert.equal(r.isError, false, 'null is the version of a day with no page');
		const bullet = skill.slice(skill.indexOf('- `add_entry`')).split(/\n- |\n\n/)[0]!;
		assert.match(bullet, /`null`/);
	});
	// Real turns on Haiku 5.5 (nclite, 2026-11-07): asked to add a to-do, the bot once used insert_after, which leaves a
	// second one-item list under the first. The skill and the tool's words send a list item to replace_block instead.
	it('an item added with insert_after after a list is a block of its own, so the skill and the tool send list items to replace_block', async (t) => {
		const { dir, done } = scratch(true);
		t.after(done);
		const engine = createEngine({ dir, name: () => 'A bot', warn: () => {}, flags: {} });
		const ctx = { caller: { by: 'agent' as const, agent: 'bot-0123456789abcdef' }, signal: new AbortController().signal };
		await engine.tools.call('add_entry', { date: '2026-11-07', time: '09:00', text: '- [ ] One\n- [ ] Two', version: null }, ctx);
		const day = async () => ((await engine.tools.call('read_days', { from: '2026-11-07' }, ctx)).structuredContent as { days: { version: string; text: string; entries: { id: string }[] }[] }).days[0]!;
		const { version, entries } = await day();
		await engine.tools.call('insert_after', { date: '2026-11-07', version, entry: entries[0]!.id, block: '- [ ] One\n- [ ] Two', text: '- [ ] Three' }, ctx);
		const page = (await day()).text;
		assert.ok(page.includes('- [ ] Two\n\n- [ ] Three'), 'a block of its own');
		const bullet = skill.slice(skill.indexOf('- `insert_after`')).split(/\n- |\n\n/)[0]!;
		assert.match(bullet, /list.*`replace_block`/s);
		assert.match(WORDS['journal.tool.insert_after']!, /list.*replace_block/s);
	});
	// A bot's report of 2026-12-14: it sent three paragraphs as one block, and its entry's id as it was before a retime.
	// Each thing the skill says of blocks and ids is run here; that the skill says it can only be read.
	it('what the skill says of blocks, ids and whole entries is what the tools do', async (t) => {
		const { dir, done } = scratch(true);
		t.after(done);
		const engine = createEngine({ dir, name: () => 'A bot', warn: () => {}, flags: {} });
		const ctx = { caller: { by: 'agent' as const, agent: 'bot-0123456789abcdef' }, signal: new AbortController().signal };
		type Wrote = { refused?: string; version: string; entry: string; blocks: string[]; key?: string };
		const call = async (name: string, input: Record<string, unknown>) => (await engine.tools.call(name, { date: '2026-11-07', ...input }, ctx)).structuredContent as Wrote;
		const blocks = skill.slice(skill.indexOf('## Blocks'), skill.indexOf('## A page'));
		// "Each paragraph ... is one block": three paragraphs are a heading and three blocks, and all three as one match none.
		let w = await call('add_entry', { time: '09:00', text: 'One.\n\nTwo.\n\nThree.', version: null });
		const entry = w.entry;
		assert.equal(w.blocks.length, 4);
		assert.equal((await call('replace_block', { version: w.version, entry, block: 'One.\n\nTwo.\n\nThree.', text: 'x' })).refused, 'no-block');
		assert.match(blocks, /Each paragraph, each list and each quote is one block/);
		// "An entry keeps its id", through a new heading; "the key ... changes whenever its text does".
		const one = w.blocks[1];
		w = await call('replace_block', { version: w.version, entry, block: '## 09:00', text: '## 10:15 · Later' });
		assert.equal(w.entry, entry);
		w = await call('replace_block', { version: w.version, entry, block: 'One.', text: 'One, changed.' });
		assert.deepEqual([w.entry, w.key === one, w.blocks.includes(one!)], [entry, false, false]);
		assert.match(skill, /An\s+entry keeps its id/);
		assert.match(blocks, /key .* changes whenever its text does/s);
		// "use `replace_entry` once", then `delete_entry`: no read between, the version each write answered passed on.
		w = await call('replace_entry', { version: w.version, entry, text: 'All of it, shorter.' });
		assert.equal(w.blocks.length, 2);
		assert.match(blocks, /`replace_entry`/);
		w = await call('delete_entry', { version: w.version, entry });
		assert.deepEqual(w.blocks, []);
		assert.match(skill, /Every write answers with the day's new version and the entry's id/);
		// The marker is the file's: a read shows none, and the skill says to leave it.
		w = await call('add_entry', { time: '11:00', text: 'Kept.', version: w.version });
		const read = (await engine.tools.call('read_days', { from: '2026-11-07' }, ctx)).content[0]!.text;
		assert.match(fs.readFileSync(path.join(dir, '2026/11/2026-11-07.md'), 'utf8'), /<!-- id:/);
		assert.doesNotMatch(read, /<!--/);
		assert.match(skill, /`<!-- id:… -->`.*`read_days` leaves it out\. Never write one/s);
	});
	// The same run: told "the engineer is coming on Tuesday", the bot once wrote the note on Tuesday's page.
	it('the skill says a note goes on today\'s page unless the person names the page', () => {
		const bullet = skill.slice(skill.indexOf('- `add_entry`')).split(/\n- |\n\n/)[0]!;
		assert.match(bullet, /today/);
	});
});
