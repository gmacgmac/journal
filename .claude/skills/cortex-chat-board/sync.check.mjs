// Checks for the chat board on more than one machine. Run: node --test .kiro/skills/cortex-chat-board/sync.check.mjs
// Each "machine" is a board folder with its own server; the remote is a bare git repository in a
// temp folder. Nothing here touches a network. A machine syncs when a check tells it to, so every
// order of events is chosen, never raced; the timer and the push after a commit are checked apart.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { state } from "./core.mjs";
import { startServer } from "./server.mjs";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("./board.mjs", import.meta.url));
/** The agent's command line, against one machine's server. */
const cli = (/** @type {{ srv: { port: number } }} */ m, /** @type {string[]} */ ...args) =>
	new Promise((/** @type {(out: string) => void} */ ok) => execFile(process.execPath, [CLI, ...args], { env: { ...process.env, CHAT_BOARD_PORT: String(m.srv.port), CHAT_BOARD_NO_START: "1" } }, (_e, out, err) => ok(String(out) + String(err))));

const root = mkdtempSync(join(tmpdir(), "chat-board-sync-"));
/** @type {{ close: () => Promise<void> }[]} */
const open = [];
after(async () => { for (const m of open) await m.close().catch(() => {}); rmSync(root, { recursive: true, force: true }); });

const git = (/** @type {string} */ cwd, /** @type {string[]} */ ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let made = 0;
/** A bare repository: the "GitHub" of a check. */
const remote = () => { const dir = join(root, `remote-${++made}.git`); execFileSync("git", ["init", "-q", "--bare", dir]); return dir; };

/**
 * A machine: a board folder (new, or one given), a server on it, and the page's and the agent's hands.
 * `clock` is a clock the check sets, so "an hour later" and "this machine's clock is wrong" are exact.
 * @param {string} id four letters or digits @param {string | null} origin the remote's address, or null for none
 * @param {{ dir?: string, at?: number, fault?: (step: string) => void }} [o]
 */
async function machine(id, origin, o = {}) {
	const dir = o.dir ?? join(root, `${id}-${++made}`);
	mkdirSync(dir, { recursive: true });
	if (!existsSync(join(dir, ".git"))) git(dir, "init", "-q");
	if (origin && !git(dir, "remote").includes("origin")) git(dir, "remote", "add", "origin", origin);
	const time = { now: o.at ?? Date.parse("2026-12-09T08:00:00Z") };
	/** @type {string[]} */
	const said = [];
	const srv = await startServer({ dir, port: 0, git: true, commitDelay: 1e9, syncEvery: 0, machine: id, clock: () => time.now, log: (l) => said.push(l), fault: o.fault });
	const base = `http://127.0.0.1:${srv.port}`;
	const json = async (/** @type {Response} */ r) => ({ status: r.status, body: await r.json() });
	const raw = (/** @type {string} */ method, /** @type {string} */ path, /** @type {unknown} */ body = {}) =>
		fetch(base + path, { method, headers: { origin: base, "content-type": "application/json" }, body: JSON.stringify(body) }).then(json);
	const agent = (/** @type {string} */ method, /** @type {string} */ path, /** @type {unknown} */ body = undefined, name = "agent") =>
		fetch(`${base}/api/agent${path}`, { method, headers: { "x-chat-board-agent": name, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) }).then(json);
	const get = (/** @type {string} */ path) => fetch(base + path).then(json);
	const card = async (/** @type {string} */ slug, /** @type {string} */ id2) => (await get(`/api/rounds/${slug}`)).body.items?.find((/** @type {{ id: string }} */ x) => x.id === id2);
	/** The user does one thing and presses Send now. */
	const user = async (/** @type {string} */ slug, /** @type {string} */ id2, /** @type {Record<string, unknown> | string} */ what) => {
		const path = `/api/rounds/${slug}/items/${id2}`;
		const r = typeof what === "string" ? await raw("POST", `${path}/messages`, { text: what }) : await raw("PATCH", path, { v: (await card(slug, id2)).v, ...what });
		assert.equal(r.status, 200, JSON.stringify(r.body));
		assert.equal((await raw("POST", `${path}/send`)).status, 200);
		time.now += 1000;
	};
	const m = {
		id, dir, srv, base, said, time, raw, agent, get, card, user,
		/** Commit what is here, then one sync pass. Resolves to the sync state. */
		sync: async () => { await srv.board.flush(); return srv.board.syncNow(); },
		status: () => srv.board.syncStatus(),
		inbox: async (name = "agent", query = "") => (await agent("GET", `/inbox${query}`, undefined, name)).body,
		say: async (/** @type {string} */ slug, /** @type {string} */ id2, /** @type {string} */ text, extra = {}, name = "agent") => { const r = await agent("POST", `/rounds/${slug}/items/${id2}/messages`, { text, ...extra }, name); assert.equal(r.status, 200, JSON.stringify(r.body)); time.now += 1000; return r.body; },
		edit: async (/** @type {string} */ slug, /** @type {string} */ id2, /** @type {Record<string, unknown>} */ fields, name = "agent") => { const r = await agent("PATCH", `/rounds/${slug}/items/${id2}`, fields, name); assert.equal(r.status, 200, JSON.stringify(r.body)); time.now += 1000; return r.body; },
		round: async (/** @type {string} */ title, /** @type {Record<string, unknown>[]} */ items) => { const r = await agent("POST", "/rounds", { round: title, items }); assert.equal(r.status, 200, JSON.stringify(r.body)); time.now += 1000; return /** @type {string} */ (r.body.slug); },
		tree: () => git(dir, "rev-parse", "HEAD^{tree}"),
		close: () => srv.close(),
		/** Cut the network, or bring it back. */
		offline: (/** @type {boolean} */ off) => { git(dir, "remote", "set-url", "origin", off ? join(root, "unplugged.git") : /** @type {string} */ (origin)); },
	};
	open.push(m);
	return m;
}

const words = (/** @type {string} */ id, extra = {}) => ({ id, title: `Label ${id}`, where: `${id} · a label`, current: "Old", proposed: `New ${id}`, ...extra });
const decision = (/** @type {string} */ id) => ({ id, kind: "decision", title: `Pick ${id}`, options: [{ id: "a", label: "Option A", recommended: true }, { id: "b", label: "Option B" }] });
const action = (/** @type {string} */ id) => ({ id, kind: "action", title: `Do ${id}`, actor: "agent", steps: ["one"] });

/** Sync every machine until nothing moves: the same files everywhere, and each says "in sync". */
async function settle(/** @type {Awaited<ReturnType<typeof machine>>[]} */ ...ms) {
	for (let pass = 0; pass < 6; pass++) {
		for (const m of ms) await m.sync();
		if (new Set(ms.map((m) => m.tree())).size === 1 && ms.every((m) => m.status().state === "in-sync")) return;
	}
	assert.fail(`machines did not settle: ${ms.map((m) => `${m.id} ${m.status().state} ${m.tree().slice(0, 7)}`).join(", ")}`);
}
/** Each event number once, counting up from 1: what an agent's cursor relies on. */
const numbered = async (/** @type {Awaited<ReturnType<typeof machine>>} */ m) => {
	const ns = (await m.get("/api/events?after=0")).body.events.map((/** @type {{ n: number }} */ e) => e.n);
	assert.deepEqual(ns, ns.map((/** @type {number} */ _, /** @type {number} */ i) => i + 1), `${m.id}: event numbers count up with no gap and no repeat`);
	return ns.length;
};

test("without a remote the board does not sync, and a round's name is as it always was", async () => {
	const a = await machine("aaaa", null);
	assert.equal(a.status().state, "off");
	const slug = await a.round("Alone", [words("W1")]);
	assert.match(slug, /^\d{4}-\d\d-\d\d-alone$/);
	assert.equal((await a.sync()).state, "off");
	assert.equal(git(a.dir, "log", "--format=%s").split("\n").length, 1, "its own history is still kept");
	assert.equal(existsSync(join(a.dir, ".git", "refs", "remotes")), false, "nothing was fetched or pushed");
});

test("the offline day: answers given on a machine with no network, then on the other, all arrive, and a card answered twice says so", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Offline day", [words("W1"), words("W2"), words("W3"), words("W4"), words("W5"), decision("D1")]);
	await settle(a, b);
	await a.inbox(); // the agent on A has read everything so far

	// Machine B loses its network and the user works there for hours.
	b.offline(true);
	await b.user(slug, "W1", { ok: true });
	await b.sync(); // a commit and a failed push, many times over the day
	await b.user(slug, "W2", { ok: true });
	await b.user(slug, "W3", { yours: "My own words, written offline" });
	await b.user(slug, "W4", "A question asked offline");
	await b.user(slug, "D1", { choice: "b", ok: true });
	const away = await b.sync();
	assert.equal(away.state, "offline");
	const madeOnB = (await b.get("/api/events?after=0")).body.events.filter((/** @type {{ o: string }} */ e) => e.o === "bbbb").length;
	assert.ok(madeOnB >= 10, "five answers and five Sends at least");
	assert.equal(away.unsynced, madeOnB, "everything done here that is not on the remote: the page shows this number");
	assert.match(away.message, /kept and is sent when the connection is back/);
	assert.ok(away.lastSynced, "and when it last did sync");

	// Later, on machine A, having forgotten B never synced: other cards, and one of the same.
	a.time.now = b.time.now + 3_600_000;
	await a.user(slug, "W5", { ok: true });
	await a.user(slug, "W3", { ok: true }); // the same card, answered differently, an hour later
	await a.sync();

	// B comes back.
	b.offline(false);
	await settle(a, b);
	for (const m of [a, b]) {
		for (const id of ["W1", "W2", "W5", "D1"]) assert.equal(state(await m.card(slug, id)), "accepted", `${m.id}: ${id} is accepted, whichever machine it was answered on`);
		assert.equal((await m.card(slug, "D1")).choice, "b");
		const asked = await m.card(slug, "W4");
		assert.equal(state(asked), "needs-agent", "the question asked offline reaches the agent");
		// The card answered on both: the later answer stands, the earlier is in the thread, and the card asks the user to look.
		const twice = await m.card(slug, "W3");
		assert.equal(twice.ok, true);
		assert.equal(twice.yours, undefined, "the later answer stands whole: an accept, not half of each");
		assert.equal(twice.thread.length, 1);
		assert.equal(twice.thread[0].from, "sync");
		assert.match(twice.thread[0].text, /The later answer stands: accepted \(2026-12-09 09:\d\d UTC, machine aaaa\)/);
		assert.match(twice.thread[0].text, /The earlier answer was not kept: your own wording: "My own words, written offline" \(2026-12-09 08:\d\d UTC, machine bbbb\)/);
		assert.equal(state(twice), "changed", "so the user is shown it, and nothing they typed is gone");
	}
	// The agent on A hears of every change made on B exactly once.
	const box = await a.inbox();
	assert.deepEqual(box.cards.map((/** @type {{ ref: string }} */ c) => c.ref), [`${slug}/W4`]);
	assert.deepEqual(box.cards[0].messages.map((/** @type {{ text: string }} */ m) => m.text), ["A question asked offline"]);
	assert.deepEqual(box.notes.map((/** @type {{ ref: string, part: string }} */ n) => [n.ref, n.part]), [[`${slug}/W3`, "answer"]]);
	assert.deepEqual((await a.inbox()).cards, [], "and not a second time");
	assert.equal(await numbered(a), await numbered(b), "both machines hold the same events, each numbered once");
	assert.equal(a.status().unsynced, 0);
});

test("the agent and the user at once: one posts, rewrites and replies on A while the other answers on B", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Everyday", [words("W1"), words("W2"), words("W3"), words("W4")]);
	await settle(a, b);
	await a.inbox();

	await b.user(slug, "W1", { ok: true }); // B answers one card
	await a.edit(slug, "W2", { context: "More detail" }); // while A changes another
	assert.equal((await a.agent("POST", `/rounds/${slug}/items`, { items: [words("W9")] })).status, 200); // and posts a new one
	await b.sync(); // B's push lands first,
	await a.sync(); // so A has to merge: nobody is asked anything
	await b.user(slug, "W2", "Why this word?");
	await a.say(slug, "W3", "For your information.");
	await b.user(slug, "W4", { ok: true });
	await a.edit(slug, "W4", { group: "Moved" }); // the same card as B's accept, another owner's part
	await settle(a, b);

	for (const m of [a, b]) {
		assert.deepEqual((await m.get(`/api/rounds/${slug}`)).body.items.map((/** @type {{ id: string }} */ x) => x.id), ["W1", "W2", "W3", "W4", "W9"], `${m.id}: every card, in the order it was made`);
		assert.equal(state(await m.card(slug, "W1")), "accepted");
		const w2 = await m.card(slug, "W2");
		assert.equal(w2.context, "More detail");
		assert.deepEqual(w2.thread.map((/** @type {{ text: string }} */ x) => x.text), ["Why this word?"]);
		assert.equal(state(w2), "needs-agent");
		assert.deepEqual((await m.card(slug, "W3")).thread.map((/** @type {{ from: string, o: string }} */ x) => [x.from, x.o]), [["agent:agent", "aaaa"]]);
		const w4 = await m.card(slug, "W4");
		assert.equal(w4.group, "Moved");
		assert.equal(state(w4), "accepted", "the accept and the agent's edit of another part both hold: nothing to settle");
		assert.equal(w4.thread.length, 0, "and no note, because nothing was contested");
	}
	const box = await a.inbox();
	assert.deepEqual(box.cards.map((/** @type {{ ref: string }} */ c) => c.ref), [`${slug}/W2`], "the agent is told of the one card that needs it");
	assert.deepEqual((await a.inbox()).cards, []);
});

test("the agent rewrote the words on A while the user accepted the old ones on B: changed since you accepted, on both", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Rewrite", [words("W1")]);
	await settle(a, b);
	await a.edit(slug, "W1", { proposed: "Newer wording" });
	await b.user(slug, "W1", { ok: true });
	await settle(a, b);
	for (const m of [a, b]) {
		const it = await m.card(slug, "W1");
		assert.equal(it.proposed, "Newer wording");
		assert.equal(it.ok, true, "the accept is kept");
		assert.equal(state(it), "changed", `${m.id}: but it was an accept of the old words`);
		assert.notEqual(it.acceptedAv, it.av);
	}
	await b.user(slug, "W1", { ok: true });
	await settle(a, b);
	assert.equal(state(await a.card(slug, "W1")), "accepted", "accepting again accepts what is there now");
});

test("two agents rewrite the same words on two machines: an accept holds only for the words the user saw", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Two rewrites", [words("W1")]);
	await settle(a, b);
	await a.edit(slug, "W1", { proposed: "From A" });
	await a.user(slug, "W1", { ok: true }); // the user reads and accepts A's words
	b.time.now = a.time.now + 60_000;
	await b.edit(slug, "W1", { proposed: "From B" }); // a minute later, never having seen A's
	// An agent waiting on A: the note alone must end its wait, though no card needs it.
	const waiting = cli(a, "wait", "--timeout", "20s", "--as", "watcher");
	await new Promise((ok) => setTimeout(ok, 500));
	await settle(a, b);
	assert.match(await waiting, new RegExp(`^note · ${slug}/W1 · two machines changed proposed before they synced`, "m"), "the wait ended with the note in hand");
	for (const m of [a, b]) {
		const it = await m.card(slug, "W1");
		assert.equal(it.proposed, "From B", "the later rewrite stands");
		// A counter would call both rewrites "version 2" and show this card as accepted.
		assert.equal(state(it), "changed", `${m.id}: the user never saw these words`);
		assert.deepEqual(it.thread.map((/** @type {{ from: string, text: string }} */ x) => [x.from, /The earlier one .* was: "From A"$/.test(x.text)]), [["sync", true]], "and the rewrite that lost is in the thread, not gone");
	}
	assert.deepEqual((await a.inbox()).notes.map((/** @type {{ part: string }} */ n) => n.part), ["proposed"], "the agent whose rewrite lost is told");
});

test("both machines add to one thread: every message is kept, in the order written, and a reply that had not seen a message does not hide it", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Threads", [words("W1")]);
	await settle(a, b);
	await b.user(slug, "W1", "First, on B");
	a.time.now = b.time.now + 5000;
	await a.say(slug, "W1", "Written on A five seconds later, without having seen it");
	assert.equal(state(await a.card(slug, "W1")), "open");
	await settle(a, b);
	for (const m of [a, b]) {
		const it = await m.card(slug, "W1");
		assert.deepEqual(it.thread.map((/** @type {{ n: number, from: string }} */ x) => [x.n, x.from]), [[1, "user"], [2, "agent:agent"]]);
		// "Whoever spoke last" would say the agent answered. It did not: it had not seen the question.
		assert.equal(state(it), "needs-agent", `${m.id}: the user's message is still waiting for an answer`);
	}
	assert.deepEqual((await a.inbox()).cards[0].messages.map((/** @type {{ text: string }} */ x) => x.text), ["First, on B"]);
	await a.say(slug, "W1", "Now I have read it.");
	await settle(a, b);
	assert.equal(state(await b.card(slug, "W1")), "open", "answered once the agent has seen it");
	assert.equal((await b.card(slug, "W1")).thread.length, 3);
});

test("a machine whose clock is an hour slow can still answer what it has just read", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin, { at: Date.parse("2026-12-09T07:00:00Z") });
	const slug = await a.round("Clocks", [words("W1")]);
	await a.edit(slug, "W1", { title: "Set on A at eight" });
	await a.say(slug, "W1", "Said on A at eight");
	await settle(a, b);
	await b.edit(slug, "W1", { title: "Set on B, whose clock says seven" });
	await b.user(slug, "W1", "Answered on B, whose clock says seven");
	await settle(a, b);
	const it = await a.card(slug, "W1");
	assert.equal(it.title, "Set on B, whose clock says seven", "a write is never stamped earlier than what it replaces");
	assert.deepEqual(it.thread.map((/** @type {{ o: string }} */ x) => x.o), ["aaaa", "bbbb"], "nor a reply earlier than what it answers");
	assert.equal(state(it), "needs-agent");
});

test("a card closed on one machine and answered on the other goes back to the agent", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Close", [action("A1"), decision("D1"), words("W1")]);
	await settle(a, b);
	await a.inbox();
	for (const id of ["A1", "D1", "W1"]) assert.equal((await a.agent("POST", `/rounds/${slug}/items/${id}/close`, { result: "Done." })).status, 200);
	await b.user(slug, "A1", "Wait, not like that"); // a message,
	await b.user(slug, "D1", { choice: "b", ok: true }); // an answer,
	await settle(a, b); // and W1 untouched
	for (const m of [a, b]) {
		assert.equal(state(await m.card(slug, "A1")), "needs-agent", `${m.id}: the message was not there when the agent closed`);
		assert.equal(state(await m.card(slug, "D1")), "needs-agent", `${m.id}: nor was the pick`);
		assert.equal((await m.card(slug, "D1")).choice, "b");
		assert.equal((await m.card(slug, "D1")).result, "Done.", "the close is kept too");
		assert.equal(state(await m.card(slug, "W1")), "closed");
	}
	assert.deepEqual((await a.inbox()).cards.map((/** @type {{ ref: string }} */ c) => c.ref).sort(), [`${slug}/A1`, `${slug}/D1`]);
	await a.agent("POST", `/rounds/${slug}/items/D1/close`, { result: "Done with option B." });
	await settle(a, b);
	assert.equal(state(await b.card(slug, "D1")), "closed", "closed again, having seen it");
});

test("a round archived on one machine while the other writes to it comes back to the board; a quiet one stays archived everywhere", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const busy = await a.round("Busy", [words("W1")]), quiet = await a.round("Quiet", [words("W1")]);
	await a.user(busy, "W1", { ok: true });
	await a.user(quiet, "W1", { ok: true });
	await settle(a, b);
	await a.inbox();
	for (const slug of [busy, quiet]) assert.equal((await a.agent("POST", `/rounds/${slug}/archive`, {})).status, 200);
	await b.user(busy, "W1", "One more thing about this");
	await settle(a, b);
	for (const m of [a, b]) {
		const open = (await m.get("/api/rounds")).body.map((/** @type {{ slug: string }} */ r) => r.slug);
		const archived = (await m.get("/api/archive")).body.map((/** @type {{ slug: string }} */ r) => r.slug);
		assert.deepEqual([open.includes(busy), archived.includes(busy)], [true, false], `${m.id}: the archive did not cover a message it had not seen`);
		assert.deepEqual([open.includes(quiet), archived.includes(quiet)], [false, true], `${m.id}: the quiet round is archived here too`);
		assert.deepEqual([existsSync(join(m.dir, `${busy}.json`)), existsSync(join(m.dir, "archive", `${busy}.json`))], [true, false], "one file, in one place");
		assert.equal(state(await m.card(busy, "W1")), "needs-agent");
	}
	assert.deepEqual((await a.inbox()).cards.map((/** @type {{ ref: string }} */ c) => c.ref), [`${busy}/W1`], "and the agent that archived it hears the message");
	await a.say(busy, "W1", "Noted.");
	assert.equal((await a.agent("POST", `/rounds/${busy}/archive`, {})).status, 200);
	await settle(a, b);
	assert.equal((await b.get("/api/archive")).body.some((/** @type {{ slug: string }} */ r) => r.slug === busy), true, "archived again, with everything seen, it stays");
	assert.equal((await b.raw("POST", `/api/archive/${quiet}/restore`)).status, 200);
	await settle(a, b);
	assert.equal((await a.get("/api/rounds")).body.some((/** @type {{ slug: string }} */ r) => r.slug === quiet), true, "a restore travels too");
});

test("the same round created on two machines: two rounds while sync is on; one round with both sets of cards if it was off", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const onA = await a.round("Morning", [words("N1")]), onB = await b.round("Morning", [words("N1")]);
	assert.match(onA, /-morning-aaaa$/, "the name carries the machine");
	assert.notEqual(onA, onB);
	await settle(a, b);
	assert.deepEqual((await a.get("/api/rounds")).body.map((/** @type {{ slug: string }} */ r) => r.slug).sort(), [onA, onB].sort());

	// Two boards that never synced, each with a round of the same name and a card of the same id.
	const c = await machine("cccc", null), d = await machine("dddd", null);
	const slug = await c.round("Same name", [words("N1", { proposed: "Made on C" }), words("C2")]);
	d.time.now = c.time.now + 60_000;
	assert.equal(await d.round("Same name", [words("N1", { proposed: "Made on D" })]), slug);
	await d.user(slug, "N1", { ok: true }); // the user accepts D's N1
	const joint = remote();
	for (const m of [c, d]) git(m.dir, "remote", "add", "origin", joint);
	await settle(c, d);
	for (const m of [c, d]) {
		const items = (await m.get(`/api/rounds/${slug}`)).body.items;
		assert.deepEqual(items.map((/** @type {{ was?: string, proposed: string }} */ x) => [x.was ?? null, x.proposed]), [["N1", "Made on C"], [null, "New C2"], ["N1", "Made on D"]], `${m.id}: one round, every card of both`);
		const [fromC, , fromD] = items;
		assert.match(fromC.id, /^N1-[a-z0-9]{6}$/);
		assert.notEqual(fromC.id, fromD.id);
		// The accept must stay with the card it was given to: these are two cards, not two versions of one.
		assert.deepEqual([state(fromC), state(fromD)], ["open", "accepted"]);
		assert.equal(await m.card(slug, "N1"), undefined, "the bare id names neither card now, so a stale reference fails instead of landing on the wrong one");
		assert.equal((await m.agent("POST", `/rounds/${slug}/items`, { items: [words("N1")] })).status, 400, "and it cannot be given to a third");
	}
	const renamed = (await c.get("/api/events?after=0")).body.events.filter((/** @type {{ type: string }} */ e) => e.type === "card-renamed");
	const ids = (await c.get(`/api/rounds/${slug}`)).body.items.filter((/** @type {{ was?: string }} */ x) => x.was).map((/** @type {{ id: string }} */ x) => `${slug}/${x.id}`);
	assert.deepEqual(renamed.map((/** @type {{ o: string, ref: string, was: string }} */ e) => [e.o, e.ref, e.was]).sort(), [["cccc", ids[0], `${slug}/N1`], ["dddd", ids[1], `${slug}/N1`]], "each machine says, once, what its own card is called now");
});

test("a waiting agent is woken the moment another machine's answer arrives, and every event has one number here", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Wake", [words("W1")]);
	await settle(a, b);
	const { last } = (await a.get("/api/events?after=0")).body;
	const t0 = Date.now();
	const waiting = a.get(`/api/events?after=${last}&wait=20`); // what `board.mjs wait` and the page hold open
	await b.user(slug, "W1", { ok: true });
	await b.sync();
	await a.sync();
	const { events } = (await waiting).body;
	assert.ok(Date.now() - t0 < 5000, "returned as soon as the sync brought it, not at the end of the poll");
	assert.deepEqual(events.map((/** @type {Record<string, unknown>} */ e) => [e.n, e.o, e.type, e.by]), [[last + 1, "bbbb", "accept", "user"], [last + 2, "bbbb", "send", "user"]]);
	// Both machines made changes at once: on each, the other's events get the next free numbers.
	await a.say(slug, "W1", "On A");
	await b.user(slug, "W1", "On B");
	await settle(a, b);
	assert.equal(await numbered(a), await numbered(b));
});

test("a sync while the user has unsent work: the draft stays on its machine, untouched, and nothing waits for a commit", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Drafts", [words("W1"), words("W2")]);
	await settle(a, b);
	assert.equal((await b.raw("PATCH", `/api/rounds/${slug}/items/W1`, { v: 1, ok: true })).status, 200); // ticked, not sent
	await a.edit(slug, "W1", { proposed: "Reworded while B had it ticked" });
	await a.edit(slug, "W2", { context: "Another card" });
	await settle(a, b);
	assert.equal((await a.card(slug, "W1")).ok, undefined, "A never sees an unsent tick");
	assert.doesNotMatch(readFileSync(join(b.dir, `${slug}.json`), "utf8"), /"draft"|"v":/, "neither it nor the lock number is in the file that travels");
	const mine = (await b.get(`/api/rounds/${slug}?drafts=1`)).body.items[0];
	assert.deepEqual(mine.unsent, { changes: 1, messages: 0 }, "B still has it");
	assert.equal(mine.proposed, "Reworded while B had it ticked");
	const stale = await b.raw("PATCH", `/api/rounds/${slug}/items/W1`, { v: 2, yours: "typed on the old card" });
	assert.equal(stale.status, 409, "a page still showing the card from before the merge is refused, as after any change");
	assert.equal((await b.raw("POST", `/api/rounds/${slug}/items/W1/send`)).status, 200);
	await settle(a, b);
	assert.equal(state(await a.card(slug, "W1")), "changed", "sent, it is an accept of the words B had seen");
});

test("a sync that dies half way is finished by the next one: nothing twice, nothing lost", async () => {
	// Dies after the files were merged but before the commit, or after the commit but before the push;
	// with the answer that stands being this machine's own, or the other's.
	for (const step of ["merged", "committed"]) for (const laterOn of ["aaaa", "bbbb"]) {
		const origin = remote();
		let armed = "";
		const a = await machine("aaaa", origin);
		let b = await machine("bbbb", origin, { fault: (s) => { if (s === armed) { armed = ""; throw new Error("the process died here"); } } });
		const slug = await a.round("Crash", [words("W1"), words("W2")]);
		await settle(a, b);
		await a.inbox();
		await b.inbox();
		(laterOn === "aaaa" ? a : b).time.now += 60_000;
		await b.user(slug, "W1", { yours: "B's own words" });
		await a.user(slug, "W1", { ok: true });
		await a.user(slug, "W2", "A question from A");
		await a.sync();
		armed = step;
		const died = await b.sync();
		assert.equal(armed, "", `the pass reached "${step}" and died there`);
		assert.notEqual(died.state, "in-sync");
		await b.close();
		b = await machine("bbbb", origin, { dir: b.dir, at: b.time.now }); // the server starts again
		await settle(a, b);
		for (const m of [a, b]) {
			const it = await m.card(slug, "W1");
			assert.equal(it.thread.filter((/** @type {{ from: string }} */ x) => x.from === "sync").length, 1, `${step}, ${laterOn} later, on ${m.id}: one note, not two`);
			assert.deepEqual([!!it.ok, it.yours ?? null], laterOn === "aaaa" ? [true, null] : [false, "B's own words"], "the later answer stands");
			assert.deepEqual((await m.card(slug, "W2")).thread.map((/** @type {{ text: string }} */ x) => x.text), ["A question from A"]);
		}
		assert.equal(await numbered(a), await numbered(b));
		assert.deepEqual((await b.inbox()).cards.map((/** @type {{ ref: string }} */ c) => c.ref), [`${slug}/W2`], "the agent on the machine that died still hears of A's question, once");
		assert.deepEqual((await b.inbox()).cards, []);
		await a.close();
		await b.close();
	}
});

test("a git lock left by a process that died does not stop the sync, and a live one costs nothing but a wait", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Locks", [words("W1"), words("W2")]);
	await settle(a, b);
	const lock = join(a.dir, ".git", "index.lock");
	writeFileSync(lock, "");
	await a.user(slug, "W1", { ok: true });
	const held = await a.sync();
	assert.equal(held.state, "needs-person", "git is busy or broken in the folder: said, not hidden");
	assert.equal(held.unsynced, 2, "and what is not on the remote is counted");
	assert.equal(state(await a.card(slug, "W1")), "accepted", "the board itself works on");
	utimesSync(lock, new Date(Date.now() - 120_000), new Date(Date.now() - 120_000)); // the process that held it is long dead
	await a.user(slug, "W2", { ok: true });
	await settle(a, b);
	assert.deepEqual([state(await b.card(slug, "W1")), state(await b.card(slug, "W2"))], ["accepted", "accepted"], "both answers arrive, the one from before too");
});

test("a branch that holds something else is never merged into the board, and a remote that refuses the push is a person's to fix", async () => {
	const origin = remote();
	const code = join(root, `code-${++made}`);
	mkdirSync(code);
	git(code, "init", "-q");
	writeFileSync(join(code, "main.js"), "// a project's code\n");
	git(code, "add", "-A");
	git(code, "-c", "user.name=t", "-c", "user.email=t@localhost", "commit", "-q", "-m", "code");
	git(code, "push", "-q", origin, "HEAD:refs/heads/board");
	const a = await machine("aaaa", origin);
	const slug = await a.round("Guard", [words("W1")]);
	const wrong = await a.sync();
	assert.equal(wrong.state, "needs-person");
	assert.match(wrong.message, /does not hold a chat board, so nothing was sent to it or taken from it/);
	assert.equal(existsSync(join(a.dir, "main.js")), false);
	assert.equal(git(origin, "log", "--format=%s", "board"), "code", "the branch is as it was");
	git(a.dir, "config", "chatboard.branch", "notes");
	assert.equal((await a.sync()).state, "in-sync", "another branch name, set in the board's own git config");
	assert.ok(git(origin, "ls-tree", "-r", "--name-only", "notes").includes(`${slug}.json`));

	mkdirSync(join(origin, "hooks"), { recursive: true });
	writeFileSync(join(origin, "hooks", "pre-receive"), "#!/bin/sh\necho 'protected branch' >&2\nexit 1\n", { mode: 0o755 });
	await a.user(slug, "W1", { ok: true });
	const refused = await a.sync();
	assert.equal(refused.state, "needs-person");
	assert.match(refused.message, /The remote refused this machine/);
	assert.equal(refused.unsynced, 2, "the accept and its Send are still counted as not sent");
	assert.doesNotMatch(JSON.stringify(refused), new RegExp(root.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/[^\"]*hooks"), "git's own words are shown, not paths it did not print");
	rmSync(join(origin, "hooks", "pre-receive"));
	assert.equal((await a.sync()).state, "in-sync");
});

test("three machines, the same changes, synced in every order: the same files on all of them every time", async () => {
	/** @type {string[]} */
	const trees = [];
	/** @type {string[]} */
	const summaries = [];
	for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
		const origin = remote();
		const ms = [await machine("aaaa", origin), await machine("bbbb", origin), await machine("cccc", origin)];
		const [a, b, c] = ms;
		const slug = await a.round("Orders", [words("W1"), words("W2"), words("W3"), decision("D1"), action("A1")]);
		const done = await a.round("Done round", [words("W1")]);
		await a.user(done, "W1", { ok: true });
		await settle(a, b, c);
		[a, b, c].forEach((m, i) => { m.time.now = Date.parse("2026-12-09T09:00:00Z") + i * 7; });
		// A: the agent rewrites, replies, adds a card, closes one, archives the finished round.
		await a.edit(slug, "W1", { proposed: "Rewritten on A" });
		await a.say(slug, "W2", "A's reply", { needsYou: true });
		assert.equal((await a.agent("POST", `/rounds/${slug}/items`, { items: [words("W9")] })).status, 200);
		assert.equal((await a.agent("POST", `/rounds/${slug}/items/A1/close`, { result: "Done." })).status, 200);
		assert.equal((await a.agent("POST", `/rounds/${done}/archive`, {})).status, 200);
		// B: the user accepts the old words, writes, picks.
		await b.user(slug, "W1", { ok: true });
		await b.user(slug, "W2", "B's message");
		await b.user(slug, "D1", { choice: "b", ok: true });
		await b.user(done, "W1", "A late thought on the finished round");
		// C: another agent edits another part, and the user writes on the card A closed.
		await c.edit(slug, "W2", { context: "C's context" }, "other");
		await c.say(slug, "D1", "C's note", {}, "other");
		await c.user(slug, "A1", "C: this broke");
		await c.user(slug, "W3", { later: { reason: "after the demo" } });
		for (const i of order) await ms[i].sync();
		await settle(...order.map((i) => ms[i]));
		trees.push(a.tree());
		const items = (await a.get(`/api/rounds/${slug}`)).body.items;
		summaries.push(JSON.stringify([items.map((/** @type {Record<string, any>} */ x) => [x.id, state(x), x.thread.length]), (await a.get("/api/rounds")).body.map((/** @type {{ slug: string }} */ r) => r.slug).sort()]));
		for (const m of ms) await m.close();
	}
	assert.equal(new Set(trees).size, 1, `every order ends in the same files: ${trees.map((t) => t.slice(0, 7)).join(" ")}`);
	// And that one outcome is the right one: every contested case as the rules say.
	const [cards, openRounds] = JSON.parse(summaries[0]);
	assert.deepEqual(cards, [["W1", "changed", 0], ["W2", "needs-agent", 2], ["W3", "later", 0], ["D1", "accepted", 1], ["A1", "needs-agent", 1], ["W9", "open", 0]]);
	assert.equal(openRounds.length, 2, "the finished round came back from the archive, because B wrote on it");
	assert.equal(new Set(summaries).size, 1);
});

test("a 5.0 board on two machines becomes a 5.1 board by itself: same states, same cursors, nothing announced twice", async () => {
	// A board as 5.0.2 wrote it: counters, one numbered events.jsonl in git, the lock number and a draft in the round file.
	const origin = remote();
	const old = join(root, `old-${++made}`);
	mkdirSync(join(old, "archive"), { recursive: true });
	git(old, "init", "-q");
	const at = "2026-12-01T10:00:00.000Z";
	const cards = [
		{ id: "W1", kind: "words", title: "Accepted", where: "W1 · x", proposed: "P1", ok: true, accepted: "P1", v: 3, av: 1, acceptedAv: 1, acceptedN: 0, acceptedAt: at, changedAt: at, thread: [] },
		{ id: "W2", kind: "words", title: "Changed", where: "W2 · x", proposed: "P2 again", ok: true, accepted: "P2", v: 5, av: 2, acceptedAv: 1, acceptedN: 2, acceptedAt: at, changedAt: at, thread: [{ n: 1, from: "user", at, text: "q" }, { n: 2, from: "agent:agent", at: "2026-12-01T10:01:00.000Z", text: "a" }] },
		{ id: "A1", kind: "action", title: "Closed", actor: "agent", result: "Done", closedN: 0, v: 2, av: 1, thread: [] },
		{ id: "W3", kind: "words", title: "Asked", where: "W3 · x", proposed: "P3", v: 2, av: 1, changedAt: at, thread: [{ n: 1, from: "user", at, text: "why?" }] },
		{ id: "W4", kind: "words", title: "Ticked, not sent", where: "W4 · x", proposed: "P4", v: 2, av: 1, thread: [], draft: [{ d: 1, op: "patch", body: { ok: true }, av: 1, at }] },
	];
	writeFileSync(join(old, "2026-12-01-old.json"), `{"schema":2,"slug":"2026-12-01-old","round":"Old","created":"${at}","items":[\n${cards.map((c) => JSON.stringify(c)).join(",\n")}\n]}\n`);
	const events = ["round-created 2026-12-01-old agent:agent", ...cards.map((c) => `card-added 2026-12-01-old/${c.id} agent:agent`), "message 2026-12-01-old/W3 user"];
	writeFileSync(join(old, "events.jsonl"), events.map((e, i) => { const [type, ref, by] = e.split(" "); return JSON.stringify({ n: i + 1, at, type, ref, by, ...(type === "message" ? { msg: 1 } : {}) }) + "\n"; }).join(""));
	writeFileSync(join(old, ".gitignore"), ".cursors.json\n*.tmp\n");
	git(old, "add", "-A");
	git(old, "-c", "user.name=t", "-c", "user.email=t@localhost", "commit", "-q", "-m", "a 5.0 board");
	git(old, "push", "-q", origin, "HEAD:refs/heads/board");
	const second = join(root, `old-clone-${++made}`);
	execFileSync("git", ["clone", "-q", "--branch", "board", origin, second], { stdio: "ignore" }); // the second machine, set up as the 5.0 notes said
	for (const dir of [old, second]) writeFileSync(join(dir, ".cursors.json"), JSON.stringify({ agent: { at: events.length, readAt: at } })); // the agent had read everything
	// And work done on the first machine under 5.0 that never reached the remote (it was offline): a rewrite, as 5.0 stored one.
	const offline = cards.map((c) => (c.id === "W4" ? { ...c, proposed: "A rewrite made offline under 5.0", v: 3, av: 2 } : c));
	writeFileSync(join(old, "2026-12-01-old.json"), `{"schema":2,"slug":"2026-12-01-old","round":"Old","created":"${at}","items":[\n${offline.map((c) => JSON.stringify(c)).join(",\n")}\n]}\n`);
	writeFileSync(join(old, "events.jsonl"), readFileSync(join(old, "events.jsonl"), "utf8") + JSON.stringify({ n: events.length + 1, at: "2026-12-01T11:00:00.000Z", type: "card-updated", ref: "2026-12-01-old/W4", by: "agent:agent", fields: ["proposed"] }) + "\n");
	git(old, "-c", "user.name=t", "-c", "user.email=t@localhost", "commit", "-q", "-am", "5.0 work that was never pushed");

	// Meanwhile a third 5.0 machine pushed work of its own. Both gave their event the same number, as 5.0 machines did.
	const third = join(root, `old-third-${++made}`);
	execFileSync("git", ["clone", "-q", "--branch", "board", origin, third], { stdio: "ignore" });
	const theirs = cards.map((c) => (c.id === "W3" ? { ...c, title: "A new title from the third machine", v: 3, av: 2 } : c));
	writeFileSync(join(third, "2026-12-01-old.json"), `{"schema":2,"slug":"2026-12-01-old","round":"Old","created":"${at}","items":[\n${theirs.map((c) => JSON.stringify(c)).join(",\n")}\n]}\n`);
	writeFileSync(join(third, "events.jsonl"), readFileSync(join(third, "events.jsonl"), "utf8") + JSON.stringify({ n: events.length + 1, at: "2026-12-01T11:30:00.000Z", type: "card-updated", ref: "2026-12-01-old/W3", by: "agent:agent", fields: ["title"] }) + "\n");
	git(third, "-c", "user.name=t", "-c", "user.email=t@localhost", "commit", "-q", "-am", "5.0 work on a third machine");
	git(third, "push", "-q", "origin", "HEAD:refs/heads/board");

	const a = await machine("aaaa", origin, { dir: old }), b = await machine("bbbb", origin, { dir: second });
	const slug = "2026-12-01-old";
	for (const m of [a, b]) {
		assert.deepEqual(await Promise.all(cards.map(async (c) => state(await m.card(slug, c.id)))), ["accepted", "changed", "closed", "needs-agent", "open"], `${m.id}: every card is in the state it was in`);
		assert.equal((await m.card(slug, "W1")).v, 3, "its lock number carried over");
		assert.deepEqual((await m.get(`/api/rounds/${slug}?drafts=1`)).body.items[4].unsent, { changes: 1, messages: 0 }, "the unsent tick is still there");
		assert.deepEqual((await m.inbox()).cards, [], "and the agent is told nothing again: its cursor still counts the same events");
		assert.equal(existsSync(join(m.dir, "events.jsonl")), false);
		assert.equal(readFileSync(join(m.dir, "log", "legacy.jsonl"), "utf8").split("\n").filter(Boolean).length, events.length + (m === a ? 1 : 0), "the old log is kept, as the shared log from before");
	}
	await settle(a, b);
	for (const m of [a, b]) {
		// With no stamp to go by, the copy that changed a part since the two last agreed is the one kept.
		assert.equal((await m.card(slug, "W4")).proposed, "A rewrite made offline under 5.0", `${m.id}: 5.0 work that had not been pushed is kept`);
		assert.equal((await m.card(slug, "W3")).title, "A new title from the third machine", `${m.id}: and so is the third machine's`);
		assert.equal(readFileSync(join(m.dir, "log", "legacy.jsonl"), "utf8").split("\n").filter(Boolean).length, events.length + 2, "both events that were given the same number are in the log");
	}
	assert.equal(await numbered(a), await numbered(b), "and each has one number on each machine");
	await b.user(slug, "W3", "and another thing");
	await a.say(slug, "W2", "Still fine?", { needsYou: true });
	await settle(a, b);
	const box = await a.inbox();
	assert.deepEqual(box.cards.map((/** @type {{ ref: string, messages: { text: string }[] }} */ c) => [c.ref, c.messages.map((x) => x.text)]), [[`${slug}/W3`, ["and another thing"]]], "only what is new, from the other machine, once");
	assert.equal(state(await b.card(slug, "W2")), "changed");
	assert.equal(await numbered(a), await numbered(b));
	assert.ok(git(a.dir, "ls-files").split("\n").every((f) => f !== "events.jsonl" && !f.startsWith(".local/")), "git holds the shared files only");
});

test("a second machine that already had its own board keeps it: adding the remote joins the two", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", null);
	const onA = await a.round("Made on A", [words("W1")]);
	const onB = await b.round("Made on B before it knew of A", [words("W1")]);
	await b.user(onB, "W1", { ok: true });
	await a.sync();
	git(b.dir, "remote", "add", "origin", origin); // nothing moved aside, nothing cloned over it
	await settle(a, b);
	for (const m of [a, b]) {
		assert.deepEqual((await m.get("/api/rounds")).body.map((/** @type {{ slug: string }} */ r) => r.slug).sort(), [onA, onB].sort());
		assert.equal(state(await m.card(onB, "W1")), "accepted", `${m.id}: what was done on B before is kept`);
	}
});

test("a board folder copied by hand carries its machine's id: the copy notices and takes its own", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin);
	const slug = await a.round("Twins", [words("W1"), words("W2")]);
	await a.sync();
	await a.close();
	writeFileSync(join(a.dir, ".local", "machine.json"), JSON.stringify({ id: "aaaa" })); // where a server that was not handed an id keeps its own
	const copy = join(root, `copy-${++made}`);
	cpSync(a.dir, copy, { recursive: true });
	// Both start with the id the folder holds, as a real server does.
	const start = async (/** @type {string} */ dir) => { const srv = await startServer({ dir, port: 0, git: true, commitDelay: 1e9, syncEvery: 0, log: () => {} }); open.push(srv); return srv; };
	const one = await start(a.dir), two = await start(copy);
	assert.equal(one.board.machine(), two.board.machine());
	const act = async (/** @type {Awaited<ReturnType<typeof start>>} */ srv, /** @type {string} */ id, /** @type {string} */ text) => {
		const at = `http://127.0.0.1:${srv.port}`;
		const r = await fetch(`${at}/api/agent/rounds/${slug}/items/${id}/messages`, { method: "POST", headers: { "x-chat-board-agent": "agent", "content-type": "application/json" }, body: JSON.stringify({ text }) });
		assert.equal(r.status, 200);
	};
	await act(one, "W1", "from the original");
	await act(two, "W2", "from the copy");
	for (const srv of [one, two, one, two]) { await srv.board.flush(); await srv.board.syncNow(); }
	assert.notEqual(one.board.machine(), two.board.machine(), "no two folders write one machine's log");
	for (const srv of [one, two]) {
		const items = (await (await fetch(`http://127.0.0.1:${srv.port}/api/rounds/${slug}`)).json()).items;
		assert.deepEqual(items.map((/** @type {{ thread: { text: string }[] }} */ x) => x.thread.map((m) => m.text)), [["from the original"], ["from the copy"]], "and both folders' work is on both");
	}
	assert.equal(git(a.dir, "rev-parse", "HEAD^{tree}"), git(copy, "rev-parse", "HEAD^{tree}"));
});

test("with nobody asking: a change is pushed once it is committed, and the other machine fetches it on its timer", async () => {
	const origin = remote();
	const dirs = [join(root, `auto-${++made}`), join(root, `auto-${++made}`)];
	const srvs = [];
	for (const dir of dirs) {
		mkdirSync(dir);
		git(dir, "init", "-q");
		git(dir, "remote", "add", "origin", origin);
		const srv = await startServer({ dir, port: 0, git: true, commitDelay: 30, syncEvery: 150, log: () => {} });
		open.push(srv);
		srvs.push(srv);
	}
	const [a, b] = srvs.map((srv) => `http://127.0.0.1:${srv.port}`);
	// Thirty seconds, not ten: on a machine busy with other work a pass can take seconds, and this check is about what happens, not how fast.
	const until = async (/** @type {() => Promise<boolean>} */ ok, /** @type {string} */ what) => { for (let i = 0; i < 300; i++) { if (await ok()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(`${what} did not happen within 30 s`); };
	const made1 = await (await fetch(`${a}/api/agent/rounds`, { method: "POST", headers: { "x-chat-board-agent": "agent", "content-type": "application/json" }, body: JSON.stringify({ round: "Auto", items: [words("W1")] }) })).json();
	await until(async () => (await fetch(`${b}/api/rounds/${made1.slug}`)).status === 200, "the round reaching B");
	const page = (/** @type {string} */ method, /** @type {string} */ path, /** @type {unknown} */ body = {}) => fetch(b + path, { method, headers: { origin: b, "content-type": "application/json" }, body: JSON.stringify(body) });
	const t0 = Date.now();
	assert.equal((await page("PATCH", `/api/rounds/${made1.slug}/items/W1`, { v: 1, ok: true })).status, 200);
	assert.equal((await page("POST", `/api/rounds/${made1.slug}/items/W1/send`)).status, 200);
	assert.ok(Date.now() - t0 < 1000, "a click answers at once: it never waits for the network");
	await until(async () => (await (await fetch(`${a}/api/rounds/${made1.slug}`)).json()).items[0].ok === true, "the accept reaching A");
	// With a timer this short a pass is nearly always running on a busy machine, so the state reads
	// "syncing" between polls: what matters is that nothing is left only on B and nothing is wrong.
	await until(async () => { const s = await (await fetch(`${b}/api/sync`)).json(); return s.unsynced === 0 && !!s.lastSynced && ["in-sync", "syncing"].includes(s.state); }, "B having nothing left to send");
	const shown = await (await fetch(`${b}/api/sync`)).json();
	assert.deepEqual([shown.unsynced, shown.branch, typeof shown.lastSynced], [0, "board", "string"]);
	assert.equal((await (await page("POST", "/api/sync")).json()).state !== "off", true, "the page may ask for a sync when it opens; the answer is the state now");
});

test("the agent's command line says where the sync stands, and loudly when something is only on this machine", async () => {
	const origin = remote();
	const alone = await machine("cccc", null);
	assert.equal((await cli(alone, "sync")).trim(), "sync: off (the board's folder has no git remote)");
	assert.doesNotMatch(await cli(alone, "status"), /sync:/, "a board with no remote says nothing about sync");

	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Command line", [words("W1")]);
	await settle(a, b);
	await a.inbox();
	assert.match(await cli(a, "sync"), /^sync: in sync with .+ \(branch board\) · last synced \d+ (?:s|min|h|d) ago\n$/);
	assert.match(await cli(a, "status"), /\nsync: in sync with /);
	assert.doesNotMatch(await cli(a, "inbox", "--peek"), /sync:/, "in sync is not news in the inbox");
	a.offline(true);
	await a.say(slug, "W1", "Posted with no network");
	await a.sync();
	assert.match(await cli(a, "inbox", "--peek"), /\nsync: OFFLINE · 1 change\(s\) only on this machine · last synced \d+ (?:s|min|h|d) ago · Cannot reach the remote\./);
	a.offline(false);
	// The same card answered on both machines: the inbox carries the note.
	await b.user(slug, "W1", { yours: "B's words" });
	a.time.now = b.time.now + 60_000;
	await a.user(slug, "W1", { ok: true });
	await settle(a, b);
	const out = await cli(b, "inbox");
	assert.match(out, new RegExp(`note · ${slug}/W1 · two machines changed the user's answer before they synced; the later one stands, the other is in the card's thread`));
	assert.match(await cli(b, "show", `${slug}/W1`), /\[\d\] sync \(needs you\): This card was answered on two machines/);
});

test("an agent of the same name on another machine is someone else: its messages are news here", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Namesakes", [words("W1")]);
	await settle(a, b);
	await a.inbox();
	await b.say(slug, "W1", "From the agent on B, also called agent");
	await b.user(slug, "W1", "And the user, on B");
	await settle(a, b);
	assert.deepEqual((await a.inbox()).cards[0].messages.map((/** @type {{ from: string, o: string }} */ m) => [m.from, m.o]), [["agent:agent", "bbbb"], ["user", "bbbb"]], "A's agent is shown both");
	assert.deepEqual((await b.inbox()).cards[0].messages.map((/** @type {{ from: string }} */ m) => m.from), ["user"], "B's agent is not shown its own");
});

test("another machine pushes in the moment between this one's merge and its push: it merges that too, in the same pass", async () => {
	const origin = remote();
	/** @type {(() => void) | null} */
	let between = null;
	const a = await machine("aaaa", origin);
	const b = await machine("bbbb", origin, { fault: (step) => { if (step === "committed" && between) { const go = between; between = null; go(); } } });
	const slug = await a.round("Race", [words("W1"), words("W2"), words("W3")]);
	await settle(a, b);
	await a.user(slug, "W1", { ok: true });
	await a.sync(); // on the remote
	await a.user(slug, "W2", { ok: true });
	await a.srv.board.flush();
	await a.srv.board.syncNow().catch(() => {}); // A's second change is pushed...
	git(origin, "update-ref", "refs/heads/board", git(a.dir, "rev-parse", "HEAD~1")); // ...put the remote back one commit,
	const second = git(a.dir, "rev-parse", "HEAD");
	between = () => { git(a.dir, "push", "-q", "origin", `${second}:refs/heads/board`); }; // and let it land while B is between merge and push
	await b.user(slug, "W3", { ok: true });
	const st = await b.sync();
	assert.equal(between, null, "the push did land in that moment");
	assert.equal(st.state, "in-sync", "B's own push was refused, so it fetched again, merged and pushed: one pass, nobody asked");
	assert.deepEqual(await Promise.all(["W1", "W2", "W3"].map(async (id) => state(await b.card(slug, id)))), ["accepted", "accepted", "accepted"]);
	await settle(a, b);
	assert.equal(state(await a.card(slug, "W3")), "accepted");
});

test("a round archived elsewhere while unsent answers wait here is brought back, so they can still be sent", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Unsent", [words("W1")]);
	await a.user(slug, "W1", { ok: true });
	await settle(a, b);
	assert.equal((await b.raw("POST", `/api/rounds/${slug}/items/W1/messages`, { text: "typed, not sent" })).status, 200);
	assert.equal((await a.agent("POST", `/rounds/${slug}/archive`, {})).status, 200); // A cannot know of B's draft
	await settle(a, b);
	for (const m of [a, b]) assert.equal((await m.get("/api/rounds")).body.some((/** @type {{ slug: string }} */ r) => r.slug === slug), true, `${m.id}: the round is on the board`);
	assert.equal((await b.get(`/api/rounds/${slug}?drafts=1`)).body.items[0].unsent.messages, 1, "with the unsent message still there to send");
	assert.equal((await b.raw("POST", "/api/signal", { slug })).status, 200);
	await settle(a, b);
	assert.equal(state(await a.card(slug, "W1")), "needs-agent");
});

test("an unsent answer here that a later answer sent from the other machine has overtaken is dropped, so the round counts done and its archive stands", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Overtaken", [words("W1"), words("W2"), words("W3")]);
	await settle(a, b);
	const tick = async (/** @type {string} */ id, /** @type {Record<string, unknown>} */ what) => assert.equal((await a.raw("PATCH", `/api/rounds/${slug}/items/${id}`, { v: (await a.card(slug, id)).v, ...what })).status, 200);
	await tick("W1", { ok: true }); // clicked on A, never sent
	await tick("W2", { keep: true });
	assert.equal((await a.raw("POST", `/api/rounds/${slug}/items/W3/messages`, { text: "typed here, not sent" })).status, 200);
	a.time.now += 60_000; b.time.now = a.time.now; // the user moves to B and answers there, later
	for (const id of ["W1", "W2", "W3"]) await b.user(slug, id, { ok: true });
	assert.equal((await b.raw("POST", `/api/rounds/${slug}/items/W3/messages`, { text: "and a note" })).status, 200);
	assert.equal((await b.raw("POST", "/api/signal", { slug })).status, 200);
	assert.equal((await b.agent("POST", `/rounds/${slug}/archive`, { force: true })).status, 200);
	assert.notEqual(b.status().state, "in-sync", "B never says In sync while its archive is only on B");
	await b.sync();
	assert.equal(b.status().state, "in-sync");
	await a.sync();
	const mine = (await a.get(`/api/rounds/${slug}?drafts=1`)).body.items;
	assert.deepEqual(mine.map((/** @type {Record<string, any>} */ x) => [x.id, x.unsent ?? null]), [["W1", null], ["W2", null], ["W3", { changes: 0, messages: 1 }]],
		"the overtaken answers are gone; the unsent message stays, because a message adds and never replaces");
	assert.equal(a.status().replaced?.count, 2, "and the page is told how many were dropped");
	// The message still waits to be sent, so the round comes back on A for it, as before.
	assert.equal((await a.get("/api/rounds")).body.some((/** @type {{ slug: string }} */ r) => r.slug === slug), true);
	await a.raw("POST", "/api/signal", { slug });
	await settle(a, b);
	for (const m of [a, b]) assert.deepEqual((await m.get(`/api/rounds/${slug}`)).body.items.map((/** @type {Record<string, any>} */ x) => [x.id, x.ok ?? null, x.keep ?? null]),
		[["W1", true, null], ["W2", true, null], ["W3", true, null]], `${m.id}: B's answers stand`);
});
test("with nothing unsent left here, an archive from the other machine stays archived on both", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Archived there", [words("W1"), words("W2")]);
	await settle(a, b);
	assert.equal((await a.raw("PATCH", `/api/rounds/${slug}/items/W1`, { v: (await a.card(slug, "W1")).v, ok: true })).status, 200);
	a.time.now += 60_000; b.time.now = a.time.now;
	for (const id of ["W1", "W2"]) await b.user(slug, id, { ok: true });
	assert.equal((await b.raw("POST", `/api/rounds/${slug}/archive`, {})).status, 200);
	await settle(a, b);
	for (const m of [a, b]) {
		assert.equal((await m.get("/api/rounds")).body.some((/** @type {{ slug: string }} */ r) => r.slug === slug), false, `${m.id}: not on the board`);
		assert.equal((await m.get("/api/archive")).body.some((/** @type {{ slug: string }} */ r) => r.slug === slug), true, `${m.id}: archived`);
	}
});
test("an answer given here after the other machine's arrived is kept: only an overtaken one is dropped", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Kept", [words("W1")]);
	await settle(a, b);
	await b.user(slug, "W1", { ok: true });
	a.time.now += 60_000;
	assert.equal((await a.raw("PATCH", `/api/rounds/${slug}/items/W1`, { v: (await a.card(slug, "W1")).v, keep: true })).status, 200); // later, here, not sent
	await settle(a, b);
	assert.deepEqual((await a.get(`/api/rounds/${slug}?drafts=1`)).body.items[0].unsent, { changes: 1, messages: 0 }, "the later change of mind waits to be sent");
});
test("an image sent on one machine arrives on the other byte for byte; an unsent one never leaves its machine", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Pictures", [words("W1"), words("W2")]);
	await settle(a, b);
	const bytes = Buffer.from(Array.from({ length: 4096 }, (_, i) => (i * 37 + 11) & 255)); // every byte value, so a text read would break it
	const img = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), bytes]);
	const up = async (/** @type {Buffer} */ body) => (await fetch(`${a.base}/api/files?name=shot.png`, { method: "POST", body, headers: { origin: a.base, "content-type": "application/octet-stream" } })).json();
	const sent = await up(img), kept = await up(Buffer.concat([img, Buffer.from("unsent")]));
	const oops = await up(Buffer.concat([img, Buffer.from("pasted by mistake")])), picked = await up(Buffer.concat([img, Buffer.from("never added")]));
	// Pasted by mistake: added to the card, then removed before Send. And one picked but never added at all.
	const wrong = await a.raw("POST", `/api/rounds/${slug}/items/W1/messages`, { text: "", files: [oops] });
	assert.equal((await a.raw("PATCH", `/api/rounds/${slug}/items/W1/draft/${wrong.body.item.thread.at(-1).d}`, { remove: true })).status, 200);
	assert.equal((await a.raw("POST", `/api/rounds/${slug}/items/W1/messages`, { text: "Look", files: [sent] })).status, 200);
	assert.equal((await a.raw("POST", `/api/rounds/${slug}/items/W1/send`)).status, 200);
	assert.equal((await a.raw("POST", "/api/signal", { slug })).status, 200); // Send all: only what is still on a card goes
	assert.equal((await a.raw("POST", `/api/rounds/${slug}/items/W2/messages`, { text: "", files: [kept] })).status, 200); // added after it: not sent
	await settle(a, b);
	const got = await fetch(`${b.base}/files/${sent.id}`);
	assert.equal(got.status, 200);
	assert.ok(Buffer.from(await got.arrayBuffer()).equals(img), "the same bytes on B");
	assert.equal((await b.card(slug, "W1")).thread[0].files[0].id, sent.id);
	for (const f of [oops, picked]) assert.equal((await fetch(`${b.base}/files/${f.id}`)).status, 404, "a picture removed before Send, or never added, is not on B");
	// The whole history, not just the last commit: nothing removed or unsent was ever pushed, even for a moment.
	const ever = git(origin, "log", "--all", "--name-only", "--format=").split("\n").filter((f) => f.startsWith("files/") || f.startsWith(".local"));
	assert.deepEqual([...new Set(ever)], [`files/${sent.id}`], "the remote's history holds the one picture that was sent, and nothing else");
});
test("a change whose event never reached the log is still announced: an inbox does not depend on another machine's log being whole", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Unlogged", [words("W1")]);
	await settle(a, b);
	await a.inbox();
	await b.user(slug, "W1", "Written on B just before it died");
	// B's process died between saving the card and logging the change: the card has the message, B's log does not.
	const log = join(b.dir, "log", "bbbb.jsonl");
	writeFileSync(log, readFileSync(log, "utf8").split("\n").filter((line) => !/"ref":"[^"]*\/W1"/.test(line)).join("\n"));
	await b.sync();
	await a.sync();
	const fromB = join(a.dir, "log", "bbbb.jsonl");
	assert.doesNotMatch(existsSync(fromB) ? readFileSync(fromB, "utf8") : "", /W1/, "no event for it came from B");
	const box = await a.inbox();
	assert.deepEqual(box.cards.map((/** @type {{ ref: string }} */ c) => c.ref), [`${slug}/W1`], "the agent on A is told the card changed");
	assert.deepEqual((await a.inbox()).cards, []);
	assert.equal((await a.card(slug, "W1")).thread.length, 1);
});

test("a 5.0 server still writing to a synced board: its changes are kept and the label says to update that machine", async () => {
	const origin = remote();
	const a = await machine("aaaa", origin), b = await machine("bbbb", origin);
	const slug = await a.round("Old writer", [words("W1"), words("W2")]);
	await b.sync();
	await a.edit(slug, "W2", { title: "Retitled by 5.1" });
	await settle(a, b);
	// A third machine that was not updated: it rewrites a card the way 5.0 does (no stamps, schema 2) and keeps its one events.jsonl.
	const old = join(root, `five-zero-${++made}`);
	execFileSync("git", ["clone", "-q", "--branch", "board", origin, old], { stdio: "ignore" });
	const file = join(old, `${slug}.json`);
	const data = JSON.parse(readFileSync(file, "utf8"));
	data.schema = 2;
	data.items[0].proposed = "Rewritten by the 5.0 server";
	data.items[1].proposed = "Also rewritten by the 5.0 server";
	writeFileSync(file, JSON.stringify(data));
	writeFileSync(join(old, "events.jsonl"), JSON.stringify({ n: 1, at: "2026-12-09T08:30:00.000Z", type: "card-updated", ref: `${slug}/W1`, by: "agent:old", fields: ["proposed"] }) + "\n");
	git(old, "add", "-A");
	git(old, "-c", "user.name=t", "-c", "user.email=t@localhost", "commit", "-q", "-m", "written by a 5.0 server");
	git(old, "push", "-q", "origin", "HEAD:refs/heads/board");
	const st = await a.sync();
	assert.equal(st.state, "needs-person");
	assert.match(st.message, /older chat board \(before 5\.1\) is still writing to this board.*update Cortex on that machine/);
	await b.sync();
	for (const m of [a, b]) {
		assert.equal((await m.card(slug, "W1")).proposed, "Rewritten by the 5.0 server", `${m.id}: the old server's rewrite is kept, not dropped for want of a stamp`);
		assert.deepEqual([(await m.card(slug, "W2")).title, (await m.card(slug, "W2")).proposed], ["Retitled by 5.1", "Also rewritten by the 5.0 server"], "beside what 5.1 wrote on the same card");
		assert.equal(existsSync(join(m.dir, "events.jsonl")), false);
		assert.match(readFileSync(join(m.dir, "log", "legacy.jsonl"), "utf8"), /agent:old/, "and its event is in the shared log");
	}
	assert.equal(a.tree(), b.tree());
	assert.deepEqual((await a.inbox("fresh", "?all=1")).counts.needsYou, 0);
});

test("two boards whose ignore files differ settle on one tree, and a settled board makes no more commits", async () => {
	const hub = remote();
	const a = await machine("ig01", hub), b = await machine("ig02", hub);
	await a.round("Ignore files", [words("W1")]);
	await a.sync();
	await b.sync();
	// Each machine has a line of its own, in a place of its own, as a person or a tool leaves them.
	writeFileSync(join(a.dir, ".gitignore"), readFileSync(join(a.dir, ".gitignore"), "utf8") + ".DS_Store\n");
	writeFileSync(join(b.dir, ".gitignore"), "Thumbs.db\n" + readFileSync(join(b.dir, ".gitignore"), "utf8"));
	await settle(a, b);
	const heads = () => [a, b].map((m) => git(m.dir, "rev-parse", "HEAD"));
	const settled = heads();
	assert.equal(settled[0], settled[1], "both machines are on one commit");
	for (let pass = 0; pass < 3; pass++) { await a.sync(); await b.sync(); }
	assert.deepEqual(heads(), settled, "nothing changed on either machine, so neither made a commit");
	for (const m of [a, b]) for (const line of [".DS_Store", "Thumbs.db", ".local/", ".cursors.json"]) assert.ok(readFileSync(join(m.dir, ".gitignore"), "utf8").split("\n").includes(line), `${m.id} keeps ${line}`);
});
