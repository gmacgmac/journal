// One-off move of word-review rounds into the chat board. Never edits or deletes the old folder,
// and skips a round the board already holds, so it is safe to run twice.
// Run: node .kiro/skills/cortex-chat-board/migrate-from-word-review.mjs [--from dir] [--to dir] [--dry-run]
// Writes through the server's own store (openBoard), so there is one writer's code; a running
// server sees the new rounds at once.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SCHEMA, isApproved, normalise, refOf, todayISO } from "./core.mjs";
import { SLUG, defaultDir, openBoard, snapshot } from "./server.mjs";

/** The word-review fields that carry over; the rest of a row (its dates file entry aside) was the page's. */
const KEEP = ["id", "group", "order", "where", "audience", "current", "proposed", "ok", "yours", "changedAt"];

const readJson = (/** @type {string} */ file, /** @type {unknown} */ fallback) => {
	try { return JSON.parse(readFileSync(file, "utf8")); } catch { return fallback; }
};

/** Old slugs the board already holds, open or archived. */
const migrated = (/** @type {string} */ to) =>
	new Map([to, join(to, "archive")].flatMap((d) => (existsSync(d) ? readdirSync(d) : [])
		.filter((f) => f.endsWith(".json") && SLUG.test(f.slice(0, -5)))
		.flatMap((f) => {
			const from = readJson(join(d, f), {})?.migratedFrom;
			return from ? [[from, f.slice(0, -5)]] : [];
		})));

/**
 * @param {{ from: string, to: string, dryRun?: boolean, git?: boolean, log?: (line: string) => void }} o
 * @returns {Promise<{ migrated: { from: string, to: string, cards: number }[], skipped: { from: string, to: string }[] }>}
 */
export async function migrate(o) {
	const from = resolve(o.from);
	const to = resolve(o.to);
	if (!existsSync(from)) throw new Error(`No word-review folder at ${from}.`);
	/** @type {Record<string, { added?: string, rows?: Record<string, string> }>} */
	const dates = readJson(join(from, ".added.json"), {});
	const have = migrated(to);
	const taken = new Set([to, join(to, "archive")].flatMap((d) => (existsSync(d) ? readdirSync(d) : []).map((f) => f.replace(/\.json$/, ""))));
	const report = { migrated: /** @type {{ from: string, to: string, cards: number }[]} */ ([]), skipped: /** @type {{ from: string, to: string }[]} */ ([]) };
	/** @type {Record<string, any>[]} */
	const rounds = [];
	for (const f of readdirSync(from).filter((f) => f.endsWith(".json")).sort()) {
		const old = f.slice(0, -5);
		if (!SLUG.test(old)) continue;
		if (have.has(old)) { report.skipped.push({ from: old, to: /** @type {string} */ (have.get(old)) }); continue; }
		const raw = readJson(join(from, f), null);
		if (!raw || !Array.isArray(raw.items)) continue;
		const created = dates[old]?.added ?? statSync(join(from, f)).mtime.toISOString();
		const base = `${todayISO(new Date(created))}-${old}`;
		let slug = base;
		for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
		taken.add(slug);
		const items = raw.items.map((/** @type {Record<string, any>} */ row) => {
			/** @type {Record<string, any>} */
			const kept = { kind: "words" };
			for (const k of [...KEEP, "comment", "reply"]) if (row[k] !== undefined) kept[k] = row[k];
			kept.added = dates[old]?.rows?.[row.id] ?? created; // the thread's date when nothing newer is known
			const it = normalise(kept);
			delete it.added;
			if (!it.ok) delete it.ok;
			if (isApproved(it)) Object.assign(it, { accepted: snapshot(it), acceptedAt: it.changedAt ?? created });
			return it;
		});
		rounds.push({ schema: SCHEMA, slug, round: raw.round ?? old, created, migratedFrom: old, items });
		report.migrated.push({ from: old, to: slug, cards: items.length });
	}
	if (o.dryRun || !rounds.length) return report;
	const board = await openBoard({ dir: to, git: o.git, log: o.log, commitDelay: 1e9 });
	for (const data of rounds) {
		board.save(data);
		const by = "agent:migrate";
		board.emit([{ type: "round-created", ref: data.slug, by, migratedFrom: data.migratedFrom }, ...data.items.map((/** @type {Record<string, any>} */ it) => ({ type: "card-added", ref: refOf(data.slug, it.id), by }))]);
	}
	await board.shutdown(); // one commit for the whole migration
	return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const args = process.argv.slice(2);
	const value = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
	const to = resolve(value("--to") ?? process.env.CHAT_BOARD_DIR ?? defaultDir());
	const from = resolve(value("--from") ?? join(dirname(defaultDir()), "word-review"));
	const dryRun = args.includes("--dry-run");
	migrate({ from, to, dryRun }).then(
		(r) => {
			for (const m of r.migrated) console.log(`${dryRun ? "would migrate" : "migrated"} ${m.from} → ${m.to} (${m.cards} cards)`);
			for (const s of r.skipped) console.log(`skipped ${s.from}: already in the board as ${s.to}`);
			console.log(`${r.migrated.length} migrated, ${r.skipped.length} skipped. ${from} was not changed.`);
			console.log(`Keep the board out of the project's branches: add "cortex-tasks/chat-board/" to .gitignore.`);
		},
		(e) => { console.error(e.message); process.exit(1); },
	);
}
