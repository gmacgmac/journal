// Checks for the merge rules. Run: node --test .kiro/skills/cortex-chat-board/merge.check.mjs
// First each rule by itself, on cards written out by hand, so a rule that is removed fails its own
// check. Then the property the whole design rests on: real servers make real changes on four
// copies of a round, in a random order with random partial syncs, and merging the copies in EVERY
// order, grouped every way, gives the same bytes.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { avOf, frontier, normalise, state } from "./core.mjs";
import { canonical, contested, joinCard, joinItems, joinLog, joinRound, joinSeen, joinThread, noteFor, preferChanged, roundSeen } from "./merge.mjs";
import { serialiseRound, startServer } from "./server.mjs";

const T = (/** @type {number} */ minute, by = "") => `2026-12-09T10:${String(minute).padStart(2, "0")}:00.000Z${by ? `~${by}` : ""}`;
/** A card as a 5.1 server holds it. */
const card = (/** @type {Record<string, any>} */ extra = {}) => normalise({ id: "W1", kind: "words", title: "A label", proposed: "New words", made: T(0, "aaaa"), agentSeen: {}, thread: [], ...extra });
const msg = (/** @type {number} */ minute, /** @type {string} */ o, /** @type {string} */ from, /** @type {string} */ text, extra = {}) => ({ n: 0, from, at: T(minute), o, text, ...extra });
/** The user accepted `it` as it stands, at `minute` on machine `o`. */
const accepted = (/** @type {Record<string, any>} */ it, /** @type {number} */ minute, /** @type {string} */ o, extra = {}) => {
	const stamps = { ...it.stamps, answer: T(minute, o) };
	return { ...it, ok: true, accepted: it.proposed, acceptedAt: T(minute), acceptedAv: avOf(it), stamps, acceptedSeen: frontier({ ...it, stamps }), ...extra };
};
const same = (/** @type {unknown} */ x, /** @type {unknown} */ y, /** @type {string} */ why) => assert.equal(JSON.stringify(x), JSON.stringify(y), why);

test("each part of a card goes to the copy that wrote it last, and the two owners never overwrite each other", () => {
	const base = card();
	const a = { ...base, title: "Retitled on A", stamps: { title: T(5, "aaaa") } }; // the agent's part, on A
	const b = accepted(base, 3, "bbbb"); // the user's part, on B
	const both = joinCard(a, b);
	assert.deepEqual([both.title, both.ok, both.proposed], ["Retitled on A", true, "New words"]);
	same(joinCard(b, a), both, "whichever copy is named first");
	const newer = { ...base, title: "Retitled on B, later", stamps: { title: T(9, "bbbb") } };
	assert.equal(joinCard(a, newer).title, "Retitled on B, later", "the later write to one part wins");
	assert.equal(joinCard(newer, a).title, "Retitled on B, later");
	const cleared = { ...base, stamps: { title: T(9, "bbbb") } };
	delete cleared.title;
	assert.equal(joinCard(a, cleared).title, undefined, "also when the later write removed it");
});

test("the user's answer is one part: the later answer stands whole, never half of each", () => {
	const base = card();
	const own = { ...base, yours: "My own words", accepted: "My own words", acceptedAt: T(3), acceptedAv: base.av, acceptedSeen: {}, stamps: { answer: T(3, "bbbb") } };
	const later = accepted(base, 8, "aaaa");
	const j = joinCard(own, later);
	assert.deepEqual([j.ok, j.yours, j.accepted, j.acceptedAt], [true, undefined, "New words", T(8)], "an accept an hour later is the answer; the wording is not mixed into it");
	same(joinCard(later, own), j, "in either order");
	const wording = { ...own, stamps: { answer: T(9, "bbbb") }, acceptedAt: T(9) };
	assert.deepEqual([joinCard(later, wording).ok, joinCard(later, wording).yours], [undefined, "My own words"], "and their own wording an hour after an accept replaces the accept, whole");
	const takenBack = { ...base, stamps: { answer: T(9, "bbbb") } };
	assert.equal(state(joinCard(later, takenBack)), "open", "an accept taken back later is taken back");
	assert.equal(state(joinCard(takenBack, { ...later, stamps: { answer: T(10, "aaaa") } })), "accepted");
});

test("copies that differ where no stamp can tell them apart still merge to the same card on every machine", () => {
	const x = { ...card(), title: "One" }, y = { ...card(), title: "Two" }; // boards that diverged before they had stamps
	same(joinCard(x, y), joinCard(y, x), "the same choice, whoever merges");
	same(joinCard(joinCard(x, y), x), joinCard(x, y), "and merging again changes nothing");
});

test("a thread is every message of both copies, once, in the order written", () => {
	const a = [msg(1, "aaaa", "agent:agent", "first"), msg(4, "aaaa", "agent:agent", "fourth")];
	const b = [msg(1, "aaaa", "agent:agent", "first"), msg(2, "bbbb", "user", "second"), msg(4, "bbbb", "user", "same minute as the fourth")];
	const all = joinThread(a, b);
	assert.deepEqual(all.map((m) => [m.n, m.text]), [[1, "first"], [2, "second"], [3, "fourth"], [4, "same minute as the fourth"]], "by time, then by machine; n is the place");
	same(joinThread(b, a), all, "in either order");
	same(joinThread(all, a), all, "a message that is already there is not added again");
	// 5.0 messages carry no machine and may share a time (a migrated comment and its reply): their old order holds.
	const old = [{ n: 1, from: "user", at: T(0), text: "comment" }, { n: 2, from: "agent:agent", at: T(0), text: "reply" }];
	assert.deepEqual(joinThread(old, [...old].reverse()).map((m) => m.text), ["comment", "reply"]);
	assert.equal(joinThread([msg(1, "aaaa", "user", "one")], [msg(1, "aaaa", "user", "another")]).length, 2, "two messages are two messages even with the same time and machine");
});

test("a reply written without having seen the user's message does not answer it", () => {
	const base = card();
	const replied = { ...base, thread: [{ ...msg(5, "aaaa", "agent:agent", "A reply, at five past"), n: 1 }] };
	replied.agentSeen = frontier(replied);
	const asked = { ...base, thread: [{ ...msg(3, "bbbb", "user", "A question, at three past"), n: 1 }] };
	const j = joinCard(replied, asked);
	assert.deepEqual(j.thread.map((m) => m.from), ["user", "agent:agent"], "the agent's message is last in the thread");
	assert.equal(state(j), "needs-agent", "but the agent had not seen the question, so the card still waits for it");
	const read = { ...j, thread: [...j.thread, { ...msg(7, "aaaa", "agent:agent", "Now answered"), n: 3 }] };
	read.agentSeen = joinSeen(j.agentSeen, frontier(read));
	assert.equal(state(joinCard(read, asked)), "open", "answered once an agent writes having seen it, and merging the old copy again does not undo that");
	same(joinSeen({ aaaa: T(1), bbbb: T(5) }, { bbbb: T(2), cccc: T(3) }), { aaaa: T(1), bbbb: T(5), cccc: T(3) }, "what was seen only grows: the later time for each machine");
});

test("an accept holds only for the exact words the user saw, even when the merge makes words nobody saw", () => {
	const base = card();
	// On A the agent retitled the card and the user then accepted it. On B, earlier, another agent rewrote the proposal.
	const onA = accepted({ ...base, title: "Retitled on A", stamps: { title: T(4, "aaaa") }, av: avOf({ ...base, title: "Retitled on A" }) }, 6, "aaaa");
	const onB = { ...base, proposed: "Rewritten on B", stamps: { proposed: T(2, "bbbb") }, av: avOf({ ...base, proposed: "Rewritten on B" }) };
	const j = joinCard(onA, onB);
	assert.deepEqual([j.title, j.proposed], ["Retitled on A", "Rewritten on B"], "the merged card has A's title and B's words: a card neither machine showed");
	assert.notEqual(j.av, onA.av);
	assert.notEqual(j.av, onB.av);
	assert.equal(state(j), "changed", "so the accept does not cover it, though the accept is the latest write on the card");
	assert.equal(state(joinCard(onA, base)), "accepted", "while a merge that changes nothing the user reads leaves it accepted");
});

test("a card closed without having seen the user's answer or message goes back to the agent", () => {
	const base = card({ id: "D1", kind: "decision", options: [{ id: "a", label: "A", recommended: true }, { id: "b", label: "B" }] });
	const closed = { ...base, result: "Done.", stamps: { result: T(5, "aaaa") } };
	closed.closedSeen = frontier(closed);
	assert.equal(state(closed), "closed");
	const picked = accepted(base, 3, "bbbb", { choice: "b", accepted: "b" });
	assert.equal(state(joinCard(closed, picked)), "needs-agent", "the pick was made earlier by the clock, but the closer had not seen it");
	const wrote = { ...base, thread: [{ ...msg(2, "bbbb", "user", "wait"), n: 1 }] };
	assert.equal(state(joinCard(closed, wrote)), "needs-agent");
	const again = joinCard(closed, picked);
	const reclosed = { ...again, result: "Done with B.", stamps: { ...again.stamps, result: T(9, "aaaa") } };
	reclosed.closedSeen = frontier(reclosed);
	assert.equal(state(joinCard(reclosed, picked)), "closed", "closed again with the pick in front of it");
});

test("two cards made under one id on two machines are both kept, and the bare id names neither", () => {
	const onA = card({ id: "N1", proposed: "Made on A", made: T(1, "aaaa") }), onB = accepted(card({ id: "N1", proposed: "Made on B", made: T(2, "bbbb") }), 3, "bbbb");
	const other = card({ id: "N2", made: T(1, "aaab") });
	const items = joinItems([onA, other], [onB]);
	assert.deepEqual(items.map((it) => [it.was ?? null, it.proposed, state(it)]), [["N1", "Made on A", "open"], [null, "New words", "open"], ["N1", "Made on B", "accepted"]], "in the order they were made; the accept stays with the card it was given to");
	assert.ok(items[0].id !== items[2].id && items.every((it) => it.id !== "N1" && it.id.length <= 20));
	same(joinItems([onB], [other, onA]), items, "in either order");
	same(joinItems(items, [onA, other]), items, "a copy that still has the bare id merges into the same result");
	const third = card({ id: "N1", proposed: "Made on C", made: T(4, "cccc") });
	const three = joinItems(items, [third]);
	assert.deepEqual(three.map((it) => it.was ?? null), ["N1", null, "N1", "N1"], "a third machine's card under that id is split off too");
	same(joinItems([third], joinItems([onA], [onB, other])), three);
	// Cards from before stamps have no time of making: they keep their place, ahead of the new ones.
	const old = (/** @type {string} */ id) => { const { made: _, ...it } = card({ id }); return it; };
	assert.deepEqual(joinItems([old("Z9"), old("A1"), onA], [old("Z9"), old("A1"), other]).map((it) => it.id), ["Z9", "A1", "N1", "N2"]);
});

const round = (/** @type {Record<string, any>[]} */ items, extra = {}) => ({ schema: 3, slug: "2026-12-09-r", round: "R", created: T(0), items, ...extra });

test("an archive covers what the archiver had seen: anything written elsewhere brings the round back", () => {
	const done = accepted(card(), 2, "aaaa");
	const open = round([done]);
	const archived = { ...open, archivedAt: T(5), stamps: { archived: T(5, "aaaa") }, archivedSeen: roundSeen(open) };
	assert.equal(joinRound(archived, open).archivedAt, T(5), "nothing new: it stays archived, on every machine");
	const wrote = round([{ ...done, thread: [{ ...msg(3, "bbbb", "user", "one more thing"), n: 1 }] }]);
	const back = joinRound(archived, wrote);
	assert.equal(back.archivedAt, undefined, "a message from two minutes BEFORE the archive, that the archiver had not seen");
	assert.equal(back.items[0].thread.length, 1);
	same(joinRound(wrote, archived), back, "in either order");
	same(joinRound(back, archived), back, "and merging the archived copy again does not archive it again");
	const added = round([done, card({ id: "W2", made: T(4, "bbbb") })]);
	assert.equal(joinRound(archived, added).archivedAt, undefined, "a new card does the same");
	const rearchived = { ...back, archivedAt: T(9), stamps: { archived: T(9, "aaaa") }, archivedSeen: roundSeen(back) };
	assert.equal(joinRound(rearchived, wrote).archivedAt, T(9), "archived again with the message seen, it stays");
	const restored = { ...open, stamps: { archived: T(7, "bbbb") } };
	assert.equal(joinRound(archived, restored).archivedAt, undefined, "a later restore wins over the archive");
	const { archivedSeen: _, ...old } = archived; // a 5.0 archive kept no record of what it had seen
	assert.equal(joinRound(old, open).archivedAt, T(5));
	assert.deepEqual([joinRound({ ...open, status: "three left", stamps: { status: T(2, "aaaa") } }, { ...open, intro: "why", stamps: { intro: T(1, "bbbb") } })].map((r) => [r.status, r.intro]), [["three left", "why"]], "a round's own lines merge part by part too");
});

test("an event log is every line of both copies, once, in its writer's order", () => {
	const line = (/** @type {number} */ k) => JSON.stringify({ k, at: T(k), type: "accept", ref: "r/W1", by: "user" }) + "\n";
	assert.equal(joinLog(line(1) + line(2), line(1) + line(3)), line(1) + line(2) + line(3));
	assert.equal(joinLog(line(3) + line(1), ""), line(1) + line(3));
	assert.equal(joinLog(joinLog(line(2), line(1)), line(2)), line(1) + line(2), "merging a log again adds nothing");
});

test("a part written before there were stamps goes to the copy that changed it since the two last agreed", () => {
	const { made: _, ...base } = card(); // a 5.0 card
	const edited = { ...base, proposed: "Rewritten by a 5.0 server", title: "Both changed, A" }, other = { ...base, context: "Added on the other", title: "Both changed, B" };
	const [x, y] = preferChanged(base, edited, other);
	const j = joinCard(x, y);
	assert.deepEqual([j.proposed, j.context], ["Rewritten by a 5.0 server", "Added on the other"], "each change is kept, where the bare join could have kept the old text");
	same(joinCard(...preferChanged(base, other, edited).reverse()), j, "whichever side is called mine");
	assert.deepEqual(contested(base, edited, other).map((c) => c.part), ["title"], "and what both changed is reported");
	const stamped = { ...base, proposed: "Stamped", stamps: { proposed: T(3, "aaaa") } };
	assert.deepEqual(preferChanged(base, stamped, other).map((it) => it.proposed), ["Stamped", "New words"], "a stamped part is never touched: the stamps decide");
});

test("when both machines wrote the same part without seeing each other, the write that loses is named and quoted", () => {
	const base = card();
	const onB = { ...base, yours: "Typed on B", accepted: "Typed on B", acceptedAt: T(3), acceptedAv: base.av, acceptedSeen: {}, stamps: { answer: T(3, "bbbb") } };
	const onA = accepted(base, 8, "aaaa");
	const [c] = contested(base, onA, onB);
	assert.deepEqual([c.part, c.kept.ok, c.lost.yours], ["answer", true, "Typed on B"]);
	const note = noteFor(c);
	assert.equal(note.needsYou, true, "the user's own answer: the card comes back to them");
	assert.equal(note.text, 'This card was answered on two machines before they synced. The later answer stands: accepted (2026-12-09 10:08 UTC, machine aaaa). The earlier answer was not kept: your own wording: "Typed on B" (2026-12-09 10:03 UTC, machine bbbb). If the later one is right, accept again; if not, change it.');
	same(contested(base, onB, onA), [c], "whichever copy is mine");
	assert.deepEqual(contested(base, onA, base), [], "one side changed it: nothing is contested");
	assert.deepEqual(contested(base, onA, accepted(base, 9, "bbbb")), [], "both gave the same answer: nothing is lost");
	const rewrites = contested(base, { ...base, proposed: "A's", stamps: { proposed: T(2, "aaaa") } }, { ...base, proposed: "B's", stamps: { proposed: T(4, "bbbb") } });
	assert.deepEqual(rewrites.map((r) => [r.part, r.kept.proposed, r.lost.proposed, noteFor(r).needsYou]), [["proposed", "B's", "A's", false]], "an agent's rewrite that lost is quoted too, without asking the user");
});

// --- the property: any order, any grouping, any number of times -------------------------------

const root = mkdtempSync(join(tmpdir(), "chat-board-merge-"));
after(() => rmSync(root, { recursive: true, force: true }));
/** A small seeded generator, so a failing run can be run again. */
const random = (/** @type {number} */ seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** @template T @param {T[]} list @returns {T[][]} */
const orders = (list) => (list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest])));

/** One run: four machines change one round at random, with random partial syncs; returns each machine's copy. */
async function diverge(/** @type {number} */ seed) {
	const rnd = random(seed), pick = (/** @type {any[]} */ list) => list[Math.floor(rnd() * list.length)];
	const SLUG = "2026-12-09-fuzz";
	const ms = [];
	for (const id of ["aaaa", "bbbb", "cccc", "dddd"]) {
		const dir = join(root, `${seed}-${id}`);
		mkdirSync(dir, { recursive: true });
		const time = { now: Date.parse("2026-12-09T08:00:00Z") + Math.floor(rnd() * 7_200_000) - 3_600_000 }; // clocks up to an hour apart
		const srv = await startServer({ dir, port: 0, git: false, machine: id, clock: () => time.now, log: () => {} });
		ms.push({ id, dir, srv, time, base: `http://127.0.0.1:${srv.port}` });
	}
	const read = (/** @type {typeof ms[number]} */ m) => {
		const file = [join(m.dir, `${SLUG}.json`), join(m.dir, "archive", `${SLUG}.json`)].find((f) => existsSync(f));
		const raw = JSON.parse(readFileSync(/** @type {string} */ (file), "utf8"));
		return { ...raw, items: raw.items.map(normalise) };
	};
	const write = (/** @type {typeof ms[number]} */ m, /** @type {Record<string, any>} */ data) => {
		for (const f of [join(m.dir, `${SLUG}.json`), join(m.dir, "archive", `${SLUG}.json`)]) if (existsSync(f)) unlinkSync(f);
		writeFileSync(join(m.dir, data.archivedAt ? "archive" : "", `${SLUG}.json`), serialiseRound(data));
	};
	const start = canonical({ schema: 3, slug: SLUG, round: "Fuzz", created: T(0), items: ["W1", "W2", "D1", "A1"].map((id, i) => card({ id, made: T(i, "zzzz"), ...(id === "D1" ? { kind: "decision", options: [{ id: "a", label: "A", recommended: true }, { id: "b", label: "B" }] } : id === "A1" ? { kind: "action", actor: "agent" } : {}) })) });
	for (const m of ms) write(m, start);
	try {
	const call = (/** @type {typeof ms[number]} */ m, /** @type {string} */ method, /** @type {string} */ path, /** @type {unknown} */ body, agent = "") =>
		fetch(m.base + path, { method, headers: { "content-type": "application/json", ...(agent ? { "x-chat-board-agent": agent } : { origin: m.base }) }, ...(method === "GET" ? {} : { body: JSON.stringify(body ?? {}) }) }).then((r) => r.json());
	for (let step = 0; step < 40; step++) {
		const m = pick(ms);
		m.time.now += 1 + Math.floor(rnd() * 90_000);
		const data = read(m);
		if (rnd() < 0.2) { // a partial sync: this machine takes in another's copy, as a sync would
			write(m, joinRound(data, read(pick(ms))));
			continue;
		}
		const it = pick(data.items), item = `/rounds/${SLUG}/items/${it.id}`, who = pick(["agent", "other"]), text = `text ${seed}.${step}`;
		const live = (await call(m, "GET", `/api/rounds/${SLUG}`)).items?.find((/** @type {{ id: string }} */ x) => x.id === it.id);
		const ops = [
			() => call(m, "PATCH", `/api/agent${item}`, { [pick(["proposed", "title", "context", "group", "due"])]: pick([text, "2026-12-31"]) }, who),
			() => call(m, "POST", `/api/agent${item}/messages`, { text, needsYou: rnd() < 0.5 }, who),
			() => call(m, "POST", `/api/agent${item}/close`, { result: text }, who),
			() => call(m, "POST", `/api/agent${item}/reopen`, { why: text }, who),
			() => call(m, "POST", `/api/agent/rounds/${SLUG}/items`, { items: [{ id: pick(["N1", "N2", `X${step}`]), title: "added", proposed: text }] }, who), // some ids collide across machines
			() => call(m, "PATCH", `/api/agent/rounds/${SLUG}`, { [pick(["status", "intro"])]: text }, who),
			() => call(m, "POST", `/api/agent/rounds/${SLUG}/archive`, { force: true }, who),
			() => call(m, "POST", `/api/archive/${SLUG}/restore`),
			...(live ? [
				() => call(m, "PATCH", `/api${item}`, { v: live.v, ...pick([{ ok: true }, { ok: false }, { later: { reason: text } }, { later: null }, ...(it.kind === "words" ? [{ yours: text }] : it.kind === "decision" ? [{ choice: pick(["a", "b"]), ok: true }] : [{ doIt: true }])]) }),
				() => call(m, "POST", `/api${item}/messages`, { text }),
			] : []),
		];
		await pick(ops)(); // a refused write (wrong kind, archived, taken id) is simply no change
		await call(m, "POST", "/api/signal", { slug: SLUG });
	}
	return ms.map(read);
	} finally { for (const m of ms) await m.srv.close(); }
}

test("copies changed at random on four machines merge to the same bytes in every order, grouped every way, however often", async () => {
	let runs = 0, differing = 0;
	for (let seed = 1; seed <= 25; seed++) {
		const copies = await diverge(seed);
		const text = (/** @type {Record<string, any>} */ r) => serialiseRound(r);
		if (new Set(copies.map(text)).size > 1) differing++;
		const want = text(copies.reduce(joinRound));
		for (const order of orders(copies)) {
			const [p, q, r, s] = order;
			assert.equal(text(order.reduce(joinRound)), want, `seed ${seed}: ((p·q)·r)·s in another order`);
			assert.equal(text(joinRound(p, joinRound(q, joinRound(r, s)))), want, `seed ${seed}: p·(q·(r·s))`);
			assert.equal(text(joinRound(joinRound(p, q), joinRound(r, s))), want, `seed ${seed}: (p·q)·(r·s)`);
			runs += 3;
		}
		for (const copy of copies) {
			assert.equal(text(joinRound(copy, copy)), text(canonical(copy)), `seed ${seed}: a copy merged with itself is itself`);
			assert.equal(text(joinRound(JSON.parse(want), copy)), want, `seed ${seed}: merging a copy into the result again changes nothing`);
		}
		const merged = JSON.parse(want);
		assert.equal(text(canonical({ ...merged, items: merged.items.map(normalise) })), want, `seed ${seed}: what is written is what is read back`);
		// Nothing a machine wrote is missing from the merged round: every message of every copy is in it.
		const said = new Set(merged.items.flatMap((/** @type {Record<string, any>} */ it) => it.thread.map((/** @type {Record<string, any>} */ m) => `${m.at}|${m.o}|${m.text}`)));
		for (const copy of copies) for (const it of copy.items) for (const m of it.thread) assert.ok(said.has(`${m.at}|${m.o}|${m.text}`), `seed ${seed}: a message of ${it.id} is in the merged round`);
	}
	assert.ok(differing >= 20, `the runs really diverged (${differing} of 25)`);
	assert.equal(runs, 25 * 24 * 3);
});
