// How two copies of a board become one. Pure functions over rounds and cards: no clock, no files,
// no git. The server's sync step (sync.mjs) calls these; merge.check.mjs proves them.
//
// The rule every function here keeps: merging is a JOIN. Whatever order copies meet in, and
// however often the same copy is merged again, the result is the same (join(a,b) = join(b,a),
// join(a,join(b,c)) = join(join(a,b),c), join(a,a) = a). So a machine that was offline for a day,
// a sync that died half way and a sync that ran twice all end in the same board. Nothing here
// needs the copies' common ancestor.
//
// Three standard techniques, and why each is enough here:
// - A part of a card has ONE owner (the user's answer, the agent's wording, …) and is a
//   last-writer-wins register: the copy with the later stamp wins the whole part. The server
//   never stamps a write earlier than what it replaces (server.mjs `tick`), so "later" can only
//   disagree with real time between two machines that had not seen each other's write.
// - A thread is a grow-only set: a message is never edited or removed, so the merge is the union.
// - "What had this act seen" is one time per machine (core.mjs `frontier`), merged by taking the
//   later time for each machine.
import { AGENT_FIELDS, READ_FIELDS, SCHEMA, avOf, frontier, hashOf, stampAt, stampBy } from "./core.mjs";

const json = JSON.stringify;
/** @param {Record<string, any>} obj */
const sorted = (obj) => Object.fromEntries(Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
/** What either copy had seen, the merged copy has seen. */
export const joinSeen = (/** @type {Record<string, string>} */ a = {}, /** @type {Record<string, string>} */ b = {}) => {
	const out = { ...a };
	for (const [by, at] of Object.entries(b)) if (!(at <= out[by])) out[by] = at;
	return sorted(out);
};

/** A card's parts: the stamp's name, and the fields that travel together under it. */
export const CARD_PARTS = /** @type {Record<string, string[]>} */ ({
	...Object.fromEntries(AGENT_FIELDS.filter((k) => k !== "result").map((k) => [k, [k]])),
	result: ["result", "closedSeen"], // a close, and what the agent had seen when it closed
	answer: ["ok", "yours", "choice", "keep", "accepted", "acceptedAt", "acceptedAv", "acceptedSeen"], // one answer, never half of two
	later: ["later"],
	doIt: ["doIt"],
});
export const ROUND_PARTS = /** @type {Record<string, string[]>} */ ({ round: ["round"], intro: ["intro"], status: ["status"], archived: ["archivedAt", "archivedSeen"] });

/**
 * When a part was last written. A part no 5.1 server has written yet falls back to the time the
 * 5.0 board kept beside it, and a part never written since the card was made is the earliest.
 * @param {Record<string, any>} it @param {string} part
 */
export const stampOf = (it, part) =>
	it.stamps?.[part] ?? (part === "answer" ? it.acceptedAt : part === "later" ? it.later?.at : part === "doIt" ? it.doIt?.at : part === "archived" ? it.archivedAt : undefined) ?? "";

const valueOf = (/** @type {Record<string, any>} */ it, /** @type {string[]} */ keys) => json(keys.map((k) => it[k] ?? null));

/**
 * Each part from the copy that wrote it last. Equal stamps mean the same write; if two copies
 * still differ there (boards that diverged before they had stamps), the choice is by the text
 * itself, so it is at least the same choice on every machine.
 * @param {Record<string, any>} a @param {Record<string, any>} b @param {Record<string, string[]>} parts
 */
function joinParts(a, b, parts) {
	/** @type {Record<string, any>} */ const out = {};
	/** @type {Record<string, string>} */ const stamps = {};
	for (const [part, keys] of Object.entries(parts)) {
		const sa = stampOf(a, part), sb = stampOf(b, part);
		const from = sa > sb ? a : sb > sa ? b : valueOf(a, keys) >= valueOf(b, keys) ? a : b;
		for (const k of keys) if (from[k] != null) out[k] = from[k];
		if (from.stamps?.[part]) stamps[part] = from.stamps[part];
	}
	return { out, stamps };
}

/**
 * Both threads' messages, each once, in the order they were written (then by machine, so two
 * written in the same millisecond still sort the same everywhere). `n` is only the position.
 * A 5.0 message has no machine; several of those can share a time, and their old order holds.
 * @param {Record<string, any>[]} a @param {Record<string, any>[]} b
 */
export function joinThread(a, b) {
	/** @type {Map<string, Record<string, any>>} */
	const all = new Map();
	for (const m of [...a, ...b]) {
		const key = json([m.at, m.o ?? "", m.from, m.text]);
		const had = all.get(key);
		all.set(key, { ...had, ...m, n: Math.min(had?.n ?? Infinity, m.n ?? Infinity) });
	}
	const order = (/** @type {[string, Record<string, any>]} */ [ka, x], /** @type {[string, Record<string, any>]} */ [kb, y]) =>
		(x.at < y.at ? -1 : x.at > y.at ? 1 : 0) || ((x.o ?? "") < (y.o ?? "") ? -1 : (x.o ?? "") > (y.o ?? "") ? 1 : 0) || x.n - y.n || (ka < kb ? -1 : ka > kb ? 1 : 0);
	return [...all].sort(order).map(([, m], i) => ({ ...m, n: i + 1 }));
}

/**
 * One card from two copies of the SAME card (same id, made by the same write).
 * `v` and `draft` are not here: they belong to one machine and never travel (server.mjs).
 * @param {Record<string, any>} a @param {Record<string, any>} b
 */
export function joinCard(a, b) {
	const { out, stamps } = joinParts(a, b, CARD_PARTS);
	/** @type {Record<string, any>} */
	const card = { id: a.id, ...out };
	const made = a.made ?? b.made;
	if (made) card.made = made;
	const changedAt = (a.changedAt ?? "") > (b.changedAt ?? "") ? a.changedAt : b.changedAt;
	if (changedAt) card.changedAt = changedAt;
	card.agentSeen = joinSeen(a.agentSeen, b.agentSeen);
	if (Object.keys(stamps).length) card.stamps = sorted(stamps);
	card.thread = joinThread(a.thread ?? [], b.thread ?? []);
	// Never carried over: the merged words may be words neither copy had, and an accept holds only
	// for the exact words the user saw.
	card.av = avOf(card);
	return card;
}

const ID_MAX = 20, TAG = 6;
/**
 * Both copies' cards. Two machines that each made a card with the same id made two cards: both
 * are kept, each under the id plus a tag of its own making, and the bare id stops naming either,
 * so a stale reference fails loudly instead of landing on the other card.
 * @param {Record<string, any>[]} a @param {Record<string, any>[]} b
 */
export function joinItems(a, b) {
	/** @type {Map<string, Map<string, Record<string, any>>>} */
	const byId = new Map();
	/** @type {Map<string, number>} */
	const oldPlace = new Map(); // a 5.0 card has no time of making; it keeps its place in the file
	for (const items of [a, b]) {
		items.forEach((it, i) => {
			const base = it.was ?? it.id, made = it.made ?? "";
			if (!byId.has(base)) byId.set(base, new Map());
			const same = /** @type {Map<string, Record<string, any>>} */ (byId.get(base));
			same.set(made, joinCard(same.get(made) ?? it, it));
			if (!made) oldPlace.set(base, Math.min(oldPlace.get(base) ?? Infinity, i));
		});
	}
	/** @type {Record<string, any>[]} */
	const out = [];
	for (const [base, same] of byId) {
		const split = same.size > 1; // cards are never deleted, so an id once split stays split
		for (const [made, card] of same) {
			out.push(split ? { ...card, id: `${base.slice(0, ID_MAX - TAG - 1)}-${hashOf(made).slice(0, TAG)}`, was: base } : { ...card, id: base });
		}
	}
	const key = (/** @type {Record<string, any>} */ it) => [it.made ?? "", it.made ? 0 : oldPlace.get(it.was ?? it.id) ?? 0, it.id];
	return out.sort((x, y) => { const p = key(x), q = key(y); return (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0) || p[1] - q[1] || (p[2] < q[2] ? -1 : p[2] > q[2] ? 1 : 0); });
}

/** Everything written in a round, as one time per machine. The archive's own stamp is not a write to the round. */
export function roundSeen(/** @type {Record<string, any>} */ round) {
	let seen = {};
	for (const it of round.items ?? []) seen = joinSeen(seen, frontier(it));
	for (const [part, s] of Object.entries(round.stamps ?? {})) if (part !== "archived") seen = joinSeen(seen, { [stampBy(s)]: stampAt(s) });
	return seen;
}

/**
 * An archive covers only what the archiver had in front of it. Anything written to the round that
 * it had not seen (an answer on another machine, a new card) brings the round back to the board,
 * because nobody would ever look for it in the archive. A 5.0 archive kept no record: it stays.
 */
function settle(/** @type {Record<string, any>} */ round) {
	if (!round.archivedAt || !round.archivedSeen) return round;
	const now = roundSeen(round);
	if (!Object.keys(now).some((by) => now[by] > (round.archivedSeen[by] ?? ""))) return round;
	const { archivedAt: _, archivedSeen: __, ...open } = round;
	return open;
}

/**
 * One round from two copies with the same slug. Two machines that each created a round under one
 * name get one round holding both sets of cards; the server avoids that by tagging a new round's
 * slug with its machine while sync is on.
 * @param {Record<string, any>} a @param {Record<string, any>} b
 */
export function joinRound(a, b) {
	const { out, stamps } = joinParts(a, b, ROUND_PARTS);
	const created = [a.created, b.created].filter(Boolean).sort()[0];
	const migratedFrom = [a.migratedFrom, b.migratedFrom].filter(Boolean).sort()[0];
	/** @type {Record<string, any>} */
	const round = { schema: SCHEMA, slug: a.slug, ...out };
	if (created) round.created = created;
	if (migratedFrom) round.migratedFrom = migratedFrom;
	if (Object.keys(stamps).length) round.stamps = sorted(stamps);
	round.items = joinItems(a.items ?? [], b.items ?? []);
	return settle(round);
}
/** A round in the one form every machine writes, so equal rounds are equal files. */
export const canonical = (/** @type {Record<string, any>} */ round) => joinRound(round, round);

// --- what a merge must tell a person ----------------------------------------------------------
// Last-writer-wins drops the earlier of two writes to the same part. When neither writer had seen
// the other's (the offline day: the same card answered on two machines), the earlier one is not
// thrown away quietly: the sync step writes it into the card's thread, where both people look.

const when = (/** @type {string} */ stamp) => (stamp ? `${stamp.slice(0, 10)} ${stamp.slice(11, 16)} UTC${stampBy(stamp) ? `, machine ${stampBy(stamp)}` : ""}` : "before sync was on");
const quote = (/** @type {unknown} */ v) => (typeof v === "string" ? `"${v}"` : json(v));
/** An answer in words: what the user did, not field names. */
const answerOf = (/** @type {Record<string, any>} */ it) => {
	const picked = it.choice ? `picked ${quote((it.options ?? []).find((/** @type {any} */ o) => o.id === it.choice)?.label ?? it.choice)}` : "";
	if (typeof it.yours === "string" && it.yours.trim()) return `your own wording: ${quote(it.yours)}`;
	if (it.ok) return picked ? `${picked} and accepted` : "accepted";
	return picked || "no answer (an accept taken back)";
};

/**
 * The parts both copies changed, differently, since `base` (the last state both had). `base` comes
 * from git, and only decides what gets a note; the merged card itself never depends on it.
 * @param {Record<string, any> | null} base @param {Record<string, any>} a @param {Record<string, any>} b
 * @returns {{ part: string, kept: Record<string, any>, lost: Record<string, any> }[]}
 */
export function contested(base, a, b) {
	const said = (/** @type {Record<string, any> | null} */ it, /** @type {string} */ part) =>
		!it ? "" : part === "answer" ? json([!!it.ok, it.yours || null, it.choice ?? null]) : part === "later" ? json(it.later?.reason || null) : valueOf(it, [part]);
	return [...READ_FIELDS, "result", "answer", "later"].flatMap((part) => {
		const va = said(a, part), vb = said(b, part), v0 = said(base, part);
		if (va === vb || va === v0 || vb === v0) return [];
		const sa = stampOf(a, part), sb = stampOf(b, part);
		const aWins = sa > sb || (sa === sb && valueOf(a, CARD_PARTS[part]) >= valueOf(b, CARD_PARTS[part]));
		return [{ part, kept: aWins ? a : b, lost: aWins ? b : a }];
	});
}

/**
 * The thread message for one contested part. The user's own answer asks them to look again
 * (`needsYou`), so the card comes back as "changed since you accepted"; an agent's wording does not.
 * @param {{ part: string, kept: Record<string, any>, lost: Record<string, any> }} c
 * @returns {{ text: string, needsYou: boolean }}
 */
export function noteFor({ part, kept, lost }) {
	const ks = stampOf(kept, part), ls = stampOf(lost, part);
	if (part === "answer")
		return { needsYou: true, text: `This card was answered on two machines before they synced. The later answer stands: ${answerOf(kept)} (${when(ks)}). The earlier answer was not kept: ${answerOf(lost)} (${when(ls)}). If the later one is right, accept again; if not, change it.` };
	if (part === "later")
		return { needsYou: false, text: `Later was set on two machines before they synced. The later one stands (${when(ks)}). The earlier reason was: ${quote(lost.later?.reason ?? "")} (${when(ls)}).` };
	return { needsYou: false, text: `Two machines changed "${part}" before they synced. The later version stands (${when(ks)}). The earlier one (${when(ls)}) was: ${lost[part] == null ? "(empty)" : quote(lost[part])}` };
}

/**
 * Two copies of one event log: every line of both, once, in the writer's own order. A log only
 * ever gains lines, so this is all there is to merging one.
 * @param {string} a @param {string} b
 */
export function joinLog(a, b) {
	const lines = [...new Set([...a.split("\n"), ...b.split("\n")].filter(Boolean))];
	const num = (/** @type {string} */ line) => { try { const e = JSON.parse(line); return e.k ?? e.n ?? 0; } catch { return 0; } };
	const keyed = lines.map((line) => /** @type {[number, string]} */ ([num(line), line]));
	return keyed.sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : 1)).map((x) => x[1] + "\n").join("");
}

/**
 * For parts written before there were stamps (a 5.0 board, or a 5.0 server still writing): when
 * two copies differ and their stamps cannot say which is later, the copy that changed the part
 * since `base` is the one to keep. Returns `b` with every such part it did NOT change set to
 * `a`'s, and the other way round, so the join that follows sees no difference there.
 * A stamped part is never touched: this is the bridge from 5.0, not a second merge rule.
 * @param {Record<string, any> | null} base @param {Record<string, any>} a @param {Record<string, any>} b @param {Record<string, string[]>} parts
 * @returns {[Record<string, any>, Record<string, any>]}
 */
export function preferChanged(base, a, b, parts = CARD_PARTS) {
	const x = { ...a }, y = { ...b };
	for (const [part, keys] of Object.entries(parts)) {
		if (stampOf(a, part) !== stampOf(b, part)) continue;
		const va = valueOf(a, keys), vb = valueOf(b, keys), v0 = valueOf(base ?? {}, keys);
		if (va === vb || (va !== v0 && vb !== v0)) continue;
		const [from, to] = va === v0 ? [b, x] : [a, y];
		for (const k of keys) if (from[k] == null) delete to[k]; else to[k] = from[k];
	}
	return [x, y];
}
