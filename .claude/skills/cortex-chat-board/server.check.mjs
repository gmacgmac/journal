// Checks for the chat-board server. Run: node --test .kiro/skills/cortex-chat-board/server.check.mjs
// Named .check.mjs, not .test.mjs, so a project's own test runner never picks it up from the
// skill mirrors. Starts the server on a free port against a temp folder and drives it the way the
// page and the agent do: who may write what, stale writes refused, the card states, Accept all,
// archive, the event log and its long poll, the file shape, old rounds, and the board's own git.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { SCHEMA, bucket, normalise, state } from "./core.mjs";
import { startServer } from "./server.mjs";

const PAGE = fileURLToPath(new URL("./page.html", import.meta.url));
const CORE = fileURLToPath(new URL("./core.mjs", import.meta.url));
let dir = "";
/** @type {Awaited<ReturnType<typeof startServer>>} */
let srv;
let base = "";

const json = async (/** @type {Response} */ r) => ({ status: r.status, body: await r.json() });
/** The page: same origin, user fields only. */
const raw = (/** @type {string} */ method, /** @type {string} */ path, /** @type {unknown} */ body = {}, /** @type {Record<string, string>} */ headers = {}) =>
	fetch(base + path, { method, headers: { origin: base, "content-type": "application/json", ...headers }, body: JSON.stringify(body) }).then(json);
// The user acts, then presses Send now: what reaches the agent. `raw` leaves it as a draft.
const ITEM_WRITE = /^\/api\/rounds\/([^/]+)\/items\/([^/]+)(?:\/messages)?$/;
const ROUND_WRITE = /^\/api\/rounds\/([^/]+)\/(?:accept-all|unaccept)$/;
const page = async (/** @type {string} */ method, /** @type {string} */ path, /** @type {unknown} */ body = {}, /** @type {Record<string, string>} */ headers = {}) => {
	const r = await raw(method, path, body, headers);
	const item = path.match(ITEM_WRITE), round = path.match(ROUND_WRITE);
	if (r.status !== 200 || headers.origin || (!item && !round)) return r;
	const sent = await raw("POST", item ? `/api/rounds/${item[1]}/items/${item[2]}/send` : "/api/signal", item ? {} : { slug: round[1] });
	assert.equal(sent.status, 200, JSON.stringify(sent.body));
	if (round) return { status: 200, body: { ...r.body, items: sent.body.items.filter((/** @type {any} */ x) => r.body.done.includes(x.item.id)) } };
	return { status: 200, body: { ...sent.body.items[0], was: r.body.was } };
};
/** The agent: its own header, no Origin. */
const agent = (/** @type {string} */ method, /** @type {string} */ path, /** @type {unknown} */ body, name = "tester", /** @type {Record<string, string>} */ headers = {}) =>
	fetch(base + "/api/agent" + path, { method, headers: { "x-chat-board-agent": name, ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }).then(json);
const get = (/** @type {string} */ path) => fetch(base + path).then(json);

const words = (/** @type {string} */ id, extra = {}) => ({ id, title: `Label ${id}`, where: `${id} · a label`, current: "Old", proposed: `New ${id}`, ...extra });
const decision = (/** @type {string} */ id, extra = {}) => ({ id, kind: "decision", title: `Pick ${id}`, options: [{ id: "a", label: "Option A", recommended: true }, { id: "b", label: "Option B" }], ...extra });
const action = (/** @type {string} */ id, extra = {}) => ({ id, kind: "action", title: `Do ${id}`, steps: ["one", "two"], ...extra });

/** A fresh round; returns its slug. */
const round = async (/** @type {string} */ title, /** @type {Record<string, unknown>[]} */ items) => {
	const r = await agent("POST", "/rounds", { round: title, items });
	assert.equal(r.status, 200, JSON.stringify(r.body));
	return /** @type {string} */ (r.body.slug);
};
const card = async (/** @type {string} */ slug, /** @type {string} */ id, archived = false) =>
	(await get(`/api/rounds/${slug}${archived ? "?archived=1" : ""}`)).body.items.find((/** @type {{ id: string }} */ x) => x.id === id);
const accept = async (/** @type {string} */ slug, /** @type {string} */ id) => {
	const it = await card(slug, id);
	const r = await page("PATCH", `/api/rounds/${slug}/items/${id}`, { v: it.v, ok: true });
	assert.equal(r.status, 200, JSON.stringify(r.body));
	return r.body;
};

before(async () => {
	dir = mkdtempSync(join(tmpdir(), "chat-board-"));
	srv = await startServer({ dir, port: 0, git: false });
	base = `http://127.0.0.1:${srv.port}`;
});
after(async () => { await srv.close(); rmSync(dir, { recursive: true, force: true }); });

test("each role writes only its own fields and its own messages", async () => {
	const slug = await round("Roles", [words("W1")]);
	const path = `/api/rounds/${slug}/items/W1`;
	assert.equal((await page("PATCH", path, { v: 1, proposed: "Hijacked" })).status, 403, "the page cannot write an agent field");
	assert.equal((await page("PATCH", path, { v: 1, v2: 1 })).status, 400, "nor a field no card has");
	assert.equal((await page("POST", `${path}/messages`, { text: "hi", from: "agent:tester" })).status, 403, "the page cannot speak as the agent");
	assert.equal((await agent("PATCH", `/rounds/${slug}/items/W1`, { ok: true })).status, 403, "the agent cannot accept");
	assert.equal((await agent("PATCH", `/rounds/${slug}/items/W1`, { yours: "mine" })).status, 403, "nor write the user's wording");
	assert.equal((await agent("POST", `/rounds/${slug}/items/W1/messages`, { text: "hi", from: "user" })).status, 403, "the agent cannot speak as the user");
	assert.equal((await page("POST", `${path}/messages`, { text: "from the page" })).status, 200);
	assert.equal((await agent("POST", `/rounds/${slug}/items/W1/messages`, { text: "from the agent" }, "bob")).status, 200);
	assert.deepEqual((await card(slug, "W1")).thread.map((/** @type {{ from: string }} */ m) => m.from), ["user", "agent:bob"], "the endpoint names the author");

	const bare = (/** @type {string} */ p, /** @type {Record<string, string>} */ headers) =>
		fetch(base + p, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify({ text: "x" }) }).then((r) => r.status);
	assert.equal(await bare(`${path}/messages`, {}), 403, "a page write with no Origin is refused");
	assert.equal(await bare(`/api/agent/rounds/${slug}/items/W1/messages`, {}), 403, "an agent write with no agent header is refused");
	assert.equal(await bare(`/api/agent/rounds/${slug}/items/W1/messages`, { "x-chat-board-agent": "a", origin: base }), 403, "a browser cannot call the agent endpoints");
	assert.equal(await bare(`${path}/messages`, { origin: base, "x-chat-board-agent": "a" }), 403, "nor can the agent use the page's");
	assert.equal(await bare(`/api/agent/rounds/${slug}/items/W1/messages`, { "x-chat-board-agent": "no spaces" }), 400);
	assert.equal((await card(slug, "W1")).thread.length, 2, "nothing refused was written");
});

test("every card says when it was added: its creation stamp, else the event that posted it, else the round's date", async () => {
	const before = new Date().toISOString();
	const slug = await round("Added", [words("W1"), words("W2")]);
	const items = (await get(`/api/rounds/${slug}`)).body.items;
	for (const it of items) assert.ok(it.added >= before && it.added <= new Date().toISOString(), `${it.id}: added ${it.added}`);
	// A card from before 5.1 has no creation stamp: the time it was posted stands in.
	const file = join(dir, `${slug}.json`);
	writeFileSync(file, readFileSync(file, "utf8").replace(/"made":"[^"]*",?/g, ""));
	const posted = (await get(`/api/rounds/${slug}`)).body.items;
	assert.ok(posted.every((/** @type {{ made?: string, added: string }} */ it) => !it.made && it.added >= before), "from the event that posted it");
	assert.equal((await get(`/api/rounds/${slug}?drafts=1`)).body.items[0].added, posted[0].added, "the page's read says the same");
	const wrote = await raw("PATCH", `/api/rounds/${slug}/items/W1`, { v: posted[0].v, ok: true });
	assert.equal(wrote.body.item.added, posted[0].added, "so does the card a write answers with, which the page puts in place of its own");
});
test("files: the page's images wait on this machine until Send, the agent's are shared at once, and only safe kinds are taken", async () => {
	const PNG = Buffer.concat([Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"), Buffer.from("a picture")]);
	const up = (/** @type {Buffer} */ bytes, name = "shot.png", agentName = "") => fetch(`${base}${agentName ? "/api/agent" : "/api"}/files?name=${encodeURIComponent(name)}`, {
		method: "POST", body: bytes, headers: { "content-type": "application/octet-stream", ...(agentName ? { "x-chat-board-agent": agentName } : { origin: base }) },
	}).then(json);
	const shot = await up(PNG);
	assert.equal(shot.status, 200, JSON.stringify(shot.body));
	assert.match(shot.body.id, /^[a-f0-9]{32}\.png$/);
	assert.deepEqual([shot.body.name, shot.body.type, shot.body.size], ["shot.png", "image/png", PNG.length]);
	assert.equal(existsSync(join(dir, ".local", "files", shot.body.id)), true, "unsent: on this machine only");
	assert.equal(existsSync(join(dir, "files", shot.body.id)), false);
	const served = await fetch(`${base}/files/${shot.body.id}`);
	assert.equal(served.headers.get("content-type"), "image/png");
	assert.equal(served.headers.get("x-content-type-options"), "nosniff");
	assert.match(served.headers.get("content-security-policy") ?? "", /sandbox/);
	assert.ok(Buffer.from(await served.arrayBuffer()).equals(PNG));
	assert.equal((await up(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), "x.svg")).status, 415, "no SVG: it can carry a script");
	assert.equal((await up(Buffer.from("%PDF-1.4"), "a.pdf")).status, 415, "the page takes images only");
	assert.equal((await up(Buffer.alloc(5_000_001, 1))).status, 413);
	assert.equal((await fetch(`${base}/api/files`, { method: "POST", body: PNG, headers: { origin: base, "content-type": "image/png" } })).status, 415, "bytes, as octet-stream");
	assert.equal((await fetch(`${base}/api/files`, { method: "POST", body: PNG, headers: { "content-type": "application/octet-stream" } })).status, 403, "only the page uploads here");
	assert.equal((await fetch(`${base}/files/..%2f.cursors.json`)).status, 404);

	const slug = await round("Files", [words("W1"), words("W2")]);
	const pic = await raw("POST", `/api/rounds/${slug}/items/W1/messages`, { text: "", files: [{ id: shot.body.id, name: "shot.png" }] });
	assert.equal(pic.status, 200, "a message may be a picture alone");
	assert.deepEqual(pic.body.item.thread[0].files, [{ id: shot.body.id, name: "shot.png", type: "image/png", size: PNG.length }]);
	assert.equal((await raw("POST", `/api/rounds/${slug}/items/W1/messages`, { text: "x", files: [{ id: `${"0".repeat(32)}.png` }] })).status, 400, "a file the board does not hold");
	const d = pic.body.item.thread[0].d;
	assert.equal((await raw("PATCH", `/api/rounds/${slug}/items/W1/draft/${d}`, { text: "" })).body.item.thread.length, 1, "blank words keep a message that holds a picture");
	assert.equal((await raw("PATCH", `/api/rounds/${slug}/items/W1/draft/${d}`, { text: "See this" })).body.item.thread[0].text, "See this");
	await raw("POST", `/api/rounds/${slug}/items/W1/send`, {});
	assert.equal(existsSync(join(dir, "files", shot.body.id)), true, "sent: shared, so it syncs with the message");
	assert.equal(existsSync(join(dir, ".local", "files", shot.body.id)), false);
	assert.equal((await card(slug, "W1")).thread[0].files[0].id, shot.body.id);
	const other = await up(Buffer.concat([PNG, Buffer.from("2")]));
	const gone = await raw("POST", `/api/rounds/${slug}/items/W2/messages`, { text: "", files: [other.body] });
	assert.equal((await raw("PATCH", `/api/rounds/${slug}/items/W2/draft/${gone.body.item.thread[0].d}`, { remove: true })).body.item.thread.length, 0, "Remove takes the message and its picture out");

	const pdf = await up(Buffer.from("%PDF-1.4 a report"), "report.pdf", "tester");
	assert.equal(pdf.status, 200);
	assert.equal(existsSync(join(dir, "files", pdf.body.id)), true, "the agent's files are shared at once");
	assert.equal((await up(Buffer.from("plain notes"), "notes.md", "tester")).body.type, "text/plain");
	assert.equal((await up(Buffer.from([0xff, 0xfe, 0x00]), "bad.txt", "tester")).status, 415, "text must be UTF-8");
	assert.equal((await up(Buffer.from("KEY=1"), ".env", "tester")).status, 415, "a dotfile is no kind the board takes");
	const said = await agent("POST", `/rounds/${slug}/items/W2/messages`, { text: "The report", files: [pdf.body.id] });
	assert.equal(said.status, 200);
	assert.equal(said.body.item.thread.at(-1).files[0].name, "file.pdf", "an id alone is named by its kind, never its hash");
	const local = await up(Buffer.concat([PNG, Buffer.from("3")]));
	assert.equal((await agent("POST", `/rounds/${slug}/items/W2/messages`, { text: "x", files: [local.body.id] })).status, 400, "the agent cannot attach the user's unsent file");
	const withFile = await round("Card files", [words("C1", { files: [pdf.body] })]);
	assert.deepEqual((await card(withFile, "C1")).files, [{ id: pdf.body.id, name: "report.pdf", type: "application/pdf", size: pdf.body.size }]);
});
test("a stale version is refused with the card as it is now, never merged", async () => {
	const slug = await round("Stale", [words("W1"), decision("D1")]);
	assert.equal((await page("PATCH", `/api/rounds/${slug}/items/W1`, { ok: true })).status, 400, "the page must send v");
	const first = await page("PATCH", `/api/rounds/${slug}/items/W1`, { v: 1, ok: true });
	assert.equal(first.body.item.v, 3, "one for the draft, one for Send");
	const stale = await page("PATCH", `/api/rounds/${slug}/items/W1`, { v: 1, ok: false });
	assert.equal(stale.status, 409);
	assert.equal(stale.body.item.v, 3);
	assert.equal(stale.body.item.ok, true);
	const agentStale = await agent("PATCH", `/rounds/${slug}/items/D1`, { v: 7, title: "x" });
	assert.equal(agentStale.status, 409);
	assert.equal(agentStale.body.item.title, "Pick D1");
	assert.equal((await card(slug, "D1")).title, "Pick D1");
});

test("an agent edit the user reads makes an accepted card changed; other edits do not", async () => {
	const slug = await round("Changed", [words("W1")]);
	await accept(slug, "W1");
	assert.equal(state(await card(slug, "W1")), "accepted");
	const { av } = await card(slug, "W1");
	const quiet = await agent("PATCH", `/rounds/${slug}/items/W1`, { group: "Elsewhere" });
	assert.equal(quiet.body.state, "accepted", "a heading move is not a new proposal");
	assert.equal(quiet.body.item.av, av);
	const edit = await agent("PATCH", `/rounds/${slug}/items/W1`, { proposed: "Newer wording" });
	assert.equal(edit.body.was, "accepted");
	assert.equal(edit.body.state, "changed");
	assert.notEqual(edit.body.item.av, av, "what the user reads has a new version");
	assert.equal(edit.body.item.v, 5);
	const same = await agent("PATCH", `/rounds/${slug}/items/W1`, { proposed: "Newer wording" });
	assert.equal(same.body.item.v, 5, "a write that changes nothing is not a new version");
	await accept(slug, "W1");
	assert.equal(state(await card(slug, "W1")), "accepted", "accepting again accepts what is there now");
	const bad = await agent("PATCH", `/rounds/${slug}/items/W1`, { proposed: "" });
	assert.equal(bad.status, 400, "the agent's edit is validated like a new card");
});

test("an agent message that needs the user reopens an accepted card; an FYI does not", async () => {
	const slug = await round("Replies", [words("W1"), words("W2")]);
	await accept(slug, "W1");
	await accept(slug, "W2");
	const fyi = await agent("POST", `/rounds/${slug}/items/W1/messages`, { text: "Applied." });
	assert.equal(fyi.body.state, "accepted");
	const ask = await agent("POST", `/rounds/${slug}/items/W2/messages`, { text: "One more thing?", needsYou: true });
	assert.equal(ask.body.state, "changed");
	const user = await page("POST", `/api/rounds/${slug}/items/W2/messages`, { text: "Sure." });
	assert.equal(user.body.state, "needs-agent", "whoever spoke last decides");
	assert.equal((await page("POST", `/api/rounds/${slug}/items/W2/messages`, { text: "   " })).status, 400);
	assert.equal((await page("POST", `/api/rounds/${slug}/items/W2/messages`, { text: "x".repeat(20_001) })).status, 413);
});

test("accepting again after the agent asks counts; accepting again after an FYI is no draft", async () => {
	const slug = await round("Second yes", [words("W1"), words("W2")]);
	await accept(slug, "W1");
	await accept(slug, "W2");
	await raw("POST", "/api/signal", { slug });
	await agent("POST", `/rounds/${slug}/items/W1/messages`, { text: "Still happy with this?", needsYou: true });
	await agent("POST", `/rounds/${slug}/items/W2/messages`, { text: "Applied." });
	const again = await raw("PATCH", `/api/rounds/${slug}/items/W1`, { v: (await card(slug, "W1")).v, ok: true });
	assert.equal(again.body.state, "accepted");
	assert.deepEqual(again.body.item.unsent, { changes: 1, messages: 0 }, "the second yes is kept as a draft");
	await raw("POST", "/api/signal", { slug });
	assert.equal(state(await card(slug, "W1")), "accepted", "and reaches the agent on Send");
	const noop = await raw("PATCH", `/api/rounds/${slug}/items/W2`, { v: (await card(slug, "W2")).v, ok: true });
	assert.equal(noop.body.item.unsent, undefined, "nothing the user sees changed");
});
test("a message the user writes on a closed card goes back to the agent", async () => {
	const slug = await round("Closed", [action("C1", { actor: "agent" })]);
	const closed = await agent("POST", `/rounds/${slug}/items/C1/close`, { result: "Applied." });
	assert.equal(closed.body.state, "closed");
	const back = await page("POST", `/api/rounds/${slug}/items/C1/messages`, { text: "This broke the build." });
	assert.equal(back.body.state, "needs-agent");
	assert.equal((await agent("POST", `/rounds/${slug}/items/C1/reopen`, { why: "Looking at it." })).body.item.closedN, undefined);
});

test("a new card needs a short title and a short where; an update to an older card checks only what it sets", async () => {
	const long = "W9 · " + "measured at 375 and 1280, rule RP1, glossary: choose ".repeat(4);
	const bad = await agent("POST", "/rounds", { round: "Too long", items: [{ id: "W9", where: long, proposed: "Choose web search" }] });
	assert.equal(bad.status, 400);
	assert.match(JSON.stringify(bad.body), /needs a short title/);
	assert.match(JSON.stringify(bad.body), /put reasoning, measurements and rules in context/);
	const slug = await round("Old card", [words("W1")]);
	await agent("PATCH", `/rounds/${slug}/items/W1`, { title: "" });
	assert.equal((await agent("PATCH", `/rounds/${slug}/items/W1`, { proposed: "Newer" })).status, 200, "an update need not add a title");
	assert.equal((await agent("PATCH", `/rounds/${slug}/items/W1`, { where: long })).status, 400, "but a where it sets is checked");
	const fixed = await agent("PATCH", `/rounds/${slug}/items/W1`, { title: "Template note", where: "W1 · panel note", context: "Measured: 1 line at 375.\nRule RP1." });
	assert.equal(fixed.status, 200);
});

test("what the user does is a draft: the agent sees none of it until Send", async () => {
	const slug = await round("Drafts", [words("W1"), decision("D1"), words("W2")]);
	const { body: start } = await get("/api/events?after=0");
	const acc = await raw("PATCH", `/api/rounds/${slug}/items/W1`, { v: 1, ok: true });
	assert.equal(acc.body.state, "accepted", "the page sees its own Accept at once");
	assert.deepEqual(acc.body.item.unsent, { changes: 1, messages: 0 });
	const msg = await raw("POST", `/api/rounds/${slug}/items/D1/messages`, { text: "Half a thou" });
	assert.equal(msg.body.item.thread[0].unsent, true);
	assert.equal((await get(`/api/events?after=${start.last}`)).body.events.length, 0, "no event, so nothing wakes the agent");
	assert.equal(state(await card(slug, "W1")), "open", "a reader without drafts sees what was sent");
	assert.equal((await card(slug, "W1")).draft, undefined);
	assert.equal((await agent("GET", `/inbox?peek=1&all=1&round=${slug}`)).body.cards.length, 0);
	const mine = (await get(`/api/rounds/${slug}?drafts=1`)).body.items;
	assert.equal(state(mine[0]), "accepted", "the page's read shows the draft");
	const d = mine[1].thread[0].d;
	await raw("PATCH", `/api/rounds/${slug}/items/D1/draft/${d}`, { text: "Half a thought, finished." });
	assert.equal((await get(`/api/rounds/${slug}?drafts=1`)).body.items[1].thread[0].text, "Half a thought, finished.");
	const tick = await raw("PATCH", `/api/rounds/${slug}/items/W2`, { v: 1, ok: true });
	await raw("PATCH", `/api/rounds/${slug}/items/W2`, { v: tick.body.item.v, ok: false });
	assert.equal((await get(`/api/rounds/${slug}?drafts=1`)).body.items[2].unsent, undefined, "accept then untick is no draft");
	assert.equal((await raw("POST", `/api/rounds/${slug}/archive`, {})).status, 409, "a round with unsent work stays open");
	assert.equal((await agent("POST", `/rounds/${slug}/archive`, { force: true })).status, 409, "not even forced: the drafts would be stranded");
	const sent = await raw("POST", "/api/signal", { slug });
	assert.equal(sent.body.sent, 2);
	const after = (await get(`/api/events?after=${start.last}`)).body.events.map((/** @type {{ type: string }} */ e) => e.type);
	assert.deepEqual(after, ["accept", "message", "send"], "one hand-over, in the order the user acted");
	assert.equal(state(await card(slug, "W1")), "accepted");
	assert.equal((await card(slug, "D1")).thread[0].text, "Half a thought, finished.");
	assert.equal((await card(slug, "D1")).thread[0].unsent, undefined);
});

test("Send now hands over one card; discard drops a card's draft; an edit the agent makes before Send still counts", async () => {
	const slug = await round("Send now", [words("W1"), words("W2"), words("W3")]);
	await raw("PATCH", `/api/rounds/${slug}/items/W1`, { v: 1, ok: true });
	await raw("PATCH", `/api/rounds/${slug}/items/W2`, { v: 1, ok: true });
	const one = await raw("POST", `/api/rounds/${slug}/items/W1/send`, {});
	assert.equal(one.body.sent, 1);
	assert.equal(state(await card(slug, "W1")), "accepted");
	assert.equal(state(await card(slug, "W2")), "open", "the other card is still a draft");
	const gone = await raw("POST", `/api/rounds/${slug}/items/W2/discard`, {});
	assert.equal(gone.body.item.unsent, undefined);
	assert.equal(state(gone.body.item), "open");
	await raw("PATCH", `/api/rounds/${slug}/items/W3`, { v: 1, ok: true });
	await agent("PATCH", `/rounds/${slug}/items/W3`, { proposed: "Reworded while you looked" });
	await raw("POST", `/api/rounds/${slug}/items/W3/send`, {});
	assert.equal(state(await card(slug, "W3")), "changed", "the user accepted the words they saw, not the new ones");
	assert.equal((await agent("PATCH", `/rounds/${slug}/items/W3`, { draft: [] })).status, 403, "the agent cannot touch a draft");
});

test("state: every rule, first match wins", () => {
	const today = "2026-12-07";
	// Written with a 5.0 card's counters; normalise turns them into what 5.1 keeps, so the table holds for both.
	const t = (/** @type {Record<string, any>} */ it) => state(normalise({ v: 1, av: 1, thread: [], ...it }), today);
	const user = { n: 1, from: "user", at: "x", text: "?" };
	assert.equal(t({ kind: "words", proposed: "p", result: "done", thread: [user] }), "closed", "1. a result closes it");
	assert.equal(t({ kind: "words", proposed: "p", result: "done", closedN: 0, thread: [user] }), "needs-agent", "1. the user writing after the close sends it back");
	assert.equal(t({ kind: "words", proposed: "p", result: "done", closedN: 1, thread: [user] }), "closed", "1. a message from before the close does not");
	assert.equal(t({ kind: "words", proposed: "p", ok: true, acceptedAv: 1, thread: [user] }), "needs-agent", "2. the user spoke last");
	assert.equal(t({ kind: "action", title: "a", doIt: { at: "x" } }), "needs-agent", "3. you do it");
	assert.equal(t({ kind: "action", title: "a", actor: "agent", ok: true, acceptedAv: 1 }), "needs-agent", "3. the agent's action, accepted");
	assert.equal(t({ kind: "action", title: "a", actor: "user", ok: true, acceptedAv: 1 }), "accepted", "the user's own action, accepted, is done");
	assert.equal(t({ kind: "words", proposed: "p", later: { at: "x" } }), "later", "4. later, no date");
	assert.equal(t({ kind: "words", proposed: "p", later: { at: "x", until: today } }), "later", "4. later until today");
	assert.equal(t({ kind: "words", proposed: "p", later: { at: "x", until: "2026-12-06" } }), "open", "4. a later that has passed is open again");
	assert.equal(t({ kind: "note", title: "n", fyi: true }), "fyi", "5. fyi");
	assert.equal(t({ kind: "words", proposed: "p", ok: true, acceptedAv: 1, acceptedN: 0 }), "accepted", "6. accepted");
	assert.equal(t({ kind: "words", proposed: "p", yours: "mine", acceptedAv: 1, acceptedN: 0 }), "accepted", "6. the user's own wording");
	assert.equal(t({ kind: "words", proposed: "p", yours: "p" }), "open", "6. 'yours' equal to the proposal is not an approval");
	assert.equal(t({ kind: "words", proposed: "p", ok: true, av: 2, acceptedAv: 1 }), "changed", "6. edited since");
	assert.equal(t({ kind: "words", proposed: "p", ok: true, acceptedAv: 1, acceptedN: 0, thread: [{ n: 1, from: "agent:a", at: "x", text: "?", needsYou: true }] }), "changed", "6. asked since");
	assert.equal(t({ kind: "words", proposed: "p" }), "open", "7. open");
	assert.deepEqual(["open", "changed", "needs-agent", "later", "accepted", "closed", "fyi"].map((s) => bucket(/** @type {any} */ (s))),
		["needs-user", "needs-user", "needs-agent", "parked", "done", "done", "done"]);
});

test("the user's later, choice and you-do-it land as their own events and states", async () => {
	const slug = await round("User fields", [decision("D1"), action("A1"), words("W1")]);
	const pick = await page("PATCH", `/api/rounds/${slug}/items/D1`, { v: 1, choice: "b", ok: true });
	assert.equal(pick.body.state, "accepted");
	assert.equal(pick.body.item.accepted, "b", "the snapshot is the option picked");
	assert.equal((await page("PATCH", `/api/rounds/${slug}/items/D1`, { v: 3, choice: "zz" })).status, 400);
	const go = await page("PATCH", `/api/rounds/${slug}/items/A1`, { v: 1, doIt: true });
	assert.equal(go.body.state, "needs-agent");
	assert.match(go.body.item.doIt.at, /^\d{4}-\d\d-\d\dT/, "the go-ahead is stamped by the server");
	assert.equal((await page("PATCH", `/api/rounds/${slug}/items/W1`, { v: 1, doIt: true })).status, 400, "you-do-it is for actions");
	const later = await page("PATCH", `/api/rounds/${slug}/items/W1`, { v: 1, later: { until: "2999-01-01", reason: "after the demo" } });
	assert.equal(later.body.state, "later");
	assert.equal((await page("PATCH", `/api/rounds/${slug}/items/W1`, { v: 3, later: { until: "soon" } })).status, 400);
	const back = await page("PATCH", `/api/rounds/${slug}/items/W1`, { v: 3, later: null });
	assert.equal(back.body.state, "open");
	assert.equal(back.body.item.later, undefined);
	const { body } = await get("/api/events?after=0");
	const mine = body.events.filter((/** @type {{ ref: string }} */ e) => e.ref.startsWith(slug + "/")).map((/** @type {{ type: string }} */ e) => e.type);
	assert.deepEqual(mine.filter((/** @type {string} */ t) => t !== "card-added" && t !== "send"), ["accept", "choose", "do-it", "later", "later"]);
});

test("Accept all skips actions, pick-one pairs and stale versions, and can be undone", async () => {
	const slug = await round("Accept all", [words("W1"), words("W2", { where: "W2 · CHOOSE ONE with W3" }), action("A1"), decision("D1"), words("W4"), { id: "N1", kind: "note", title: "fyi", fyi: true }]);
	const items = ["W1", "W2", "A1", "D1", "N1"].map((id) => ({ id, v: 1 })).concat([{ id: "W4", v: 9 }, { id: "ZZ", v: 1 }]);
	const r = await page("POST", `/api/rounds/${slug}/accept-all`, { items });
	assert.equal(r.status, 200);
	assert.deepEqual(r.body.done, ["W1", "D1"]);
	assert.deepEqual(r.body.skipped, ["W2", "A1", "N1", "W4", "ZZ"]);
	assert.deepEqual(r.body.items.map((/** @type {{ item: { v: number } }} */ x) => x.item.v), [3, 3], "the page gets the new versions back");
	assert.equal((await card(slug, "D1")).accepted, "a", "accepting a decision accepts the recommended option");
	const undo = await page("POST", `/api/rounds/${slug}/unaccept`, { ids: ["W1", "D1"] });
	assert.deepEqual(undo.body.done, ["W1", "D1"]);
	assert.equal(state(await card(slug, "W1")), "open");
	assert.equal((await card(slug, "W1")).accepted, undefined);
	assert.equal((await page("POST", `/api/rounds/${slug}/accept-all`, { items: [{ id: "W1" }] })).status, 400);
});

test("a round with invalid cards is refused whole, with each problem named", async () => {
	const before = (await get("/api/rounds")).body.length;
	const r = await agent("POST", "/rounds", { round: "Bad", items: [words("W1"), { id: "W1", proposed: "dup" }, { id: "D1", kind: "decision", title: "t", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }] }, { id: "X", kind: "words" }, { ...words("Y"), ok: true }] });
	assert.equal(r.status, 400);
	assert.deepEqual(r.body.problems.map((/** @type {{ id: string }} */ p) => p.id), ["W1", "D1", "X", "Y"]);
	assert.match(r.body.problems[1].errors.join(" "), /recommended/);
	assert.equal((await get("/api/rounds")).body.length, before, "nothing was written");
	assert.equal((await agent("POST", "/rounds", { round: " ", items: [] })).status, 400);
});

test("rounds get dated slugs, a clash gets a number, and the list says what each needs", async () => {
	const a = await round("Slug Test!", [words("W1")]);
	const b = await round("Slug Test!", [words("W1")]);
	assert.match(a, /^\d{4}-\d\d-\d\d-slug-test$/);
	assert.equal(b, `${a}-2`);
	await page("POST", `/api/rounds/${b}/items/W1/messages`, { text: "?" });
	const list = (await get("/api/rounds")).body;
	const s = list.find((/** @type {{ slug: string }} */ x) => x.slug === b);
	assert.deepEqual(Object.keys(s).sort(), ["created", "done", "dueSoon", "intro", "later", "needsAgent", "needsUser", "nextDue", "of", "replied", "round", "slug", "status", "unsent"]);
	assert.equal(s.needsAgent, 1);
	assert.equal(s.replied, 0, "the agent has not answered yet");
	await agent("POST", `/rounds/${b}/items/W1/messages`, { text: "An answer." });
	assert.equal((await get("/api/rounds")).body.find((/** @type {{ slug: string }} */ x) => x.slug === b).replied, 1, "the agent answered the user: their turn, counted as replied");
	await agent("POST", `/rounds/${a}/items/W1/messages`, { text: "Unasked." });
	assert.equal((await get("/api/rounds")).body.find((/** @type {{ slug: string }} */ x) => x.slug === a).replied, 0, "an agent message nobody asked for is not a reply");
	assert.equal(list.findIndex((/** @type {{ slug: string }} */ x) => x.slug === b) < list.findIndex((/** @type {{ slug: string }} */ x) => x.slug === a), true, "newest first");
});

test("archive refuses a round that is not done, then moves it out of every list, and restore brings it back", async () => {
	const slug = await round("Archive me", [words("W1")]);
	const refused = await page("POST", `/api/rounds/${slug}/archive`);
	assert.equal(refused.status, 409);
	assert.deepEqual(refused.body.open, [`${slug}/W1`]);
	assert.equal((await agent("POST", `/rounds/${slug}/archive`, {})).status, 409);
	await accept(slug, "W1");
	const done = await page("POST", `/api/rounds/${slug}/archive`);
	assert.equal(done.status, 200);
	assert.equal(existsSync(join(dir, `${slug}.json`)), false);
	assert.equal(existsSync(join(dir, "archive", `${slug}.json`)), true);
	assert.equal((await get("/api/rounds")).body.some((/** @type {{ slug: string }} */ r) => r.slug === slug), false);
	const archived = (await get("/api/archive")).body.find((/** @type {{ slug: string }} */ r) => r.slug === slug);
	assert.match(archived.archivedAt, /^\d{4}-/);
	assert.deepEqual((await get("/api/archive?count=1")).body, { count: (await get("/api/archive")).body.length }, "the count the page asks for on every change matches the list");
	assert.equal((await get(`/api/rounds/${slug}`)).status, 404);
	assert.equal((await card(slug, "W1", true)).ok, true, "an archived round can still be read");
	assert.equal((await page("PATCH", `/api/rounds/${slug}/items/W1`, { v: 2, ok: false })).status, 404, "and not written");
	const back = await page("POST", `/api/archive/${slug}/restore`);
	assert.equal(back.status, 200);
	assert.equal((await get(`/api/rounds/${slug}`)).status, 200);
	const forced = await agent("POST", `/rounds/${await round("Forced", [words("W1")])}/archive`, { force: true });
	assert.equal(forced.status, 200);
	assert.equal(forced.body.open.length, 1);
});

test("events count up across the board, hold no text, and a long poll returns as soon as one lands", async () => {
	const slug = await round("Events", [words("W1")]);
	const { body: start } = await get("/api/events?after=0");
	const ns = start.events.map((/** @type {{ n: number }} */ e) => e.n);
	assert.deepEqual(ns, ns.map((/** @type {number} */ _, /** @type {number} */ i) => i + 1));
	assert.equal(start.last, ns.at(-1));
	const t0 = Date.now();
	const waiting = get(`/api/events?after=${start.last}&wait=20`);
	setTimeout(() => page("POST", `/api/rounds/${slug}/items/W1/messages`, { text: "secret words" }), 150);
	const { body } = await waiting;
	assert.ok(Date.now() - t0 < 5000, "returned early");
	assert.deepEqual(body.events.map((/** @type {Record<string, unknown>} */ e) => [e.n, e.type, e.ref, e.by, e.msg]), [[start.last + 1, "message", `${slug}/W1`, "user", 1], [start.last + 2, "send", `${slug}/W1`, "user", undefined]]);
	const logs = [join(dir, ".local", "events.jsonl"), join(dir, "log", `${srv.board.machine()}.jsonl`)].map((f) => readFileSync(f, "utf8"));
	for (const log of logs) assert.doesNotMatch(log, /secret words/, "the card holds the text, not the log");
	assert.equal(logs[0].split("\n").length, logs[1].split("\n").length, "every event is in this machine's shared log and in its numbered one");
	const t1 = Date.now();
	const idle = (await get(`/api/events?after=${body.last}&wait=1`)).body;
	assert.deepEqual(idle.events, []);
	assert.ok(Date.now() - t1 >= 900, "an idle poll waits");
});

test("a round file holds one card per line, so a tick changes one line", async () => {
	const slug = await round("Lines", [words("W1"), words("W2"), decision("D1")]);
	const file = join(dir, `${slug}.json`);
	const before = readFileSync(file, "utf8").split("\n");
	assert.equal(before.length, 6, "head, three cards, the closing line, the final newline");
	assert.deepEqual(JSON.parse(readFileSync(file, "utf8")).items.map((/** @type {{ id: string }} */ x) => x.id), ["W1", "W2", "D1"]);
	await accept(slug, "W2");
	const now = readFileSync(file, "utf8").split("\n");
	assert.deepEqual(now.map((l, i) => l !== before[i]), [false, false, true, false, false, false]);
});

test("a word-review round loads as the current schema without a write, and converts on its first write", async () => {
	const old = { round: "old · R1", items: [{ id: "A1", group: "g", order: 1, where: "W1 · label", current: "Old", proposed: "New", ok: true, comment: "why?", reply: "Because." }, { id: "A2", proposed: "Two", comment: "  " }] };
	const file = join(dir, "old-round.json");
	writeFileSync(file, JSON.stringify(old));
	const read = (await get("/api/rounds/old-round")).body;
	assert.equal(read.schema, SCHEMA);
	assert.deepEqual(read.items[0].thread.map((/** @type {{ from: string, text: string }} */ m) => [m.from, m.text]), [["user", "why?"], ["agent:agent", "Because."]]);
	assert.equal(read.items[1].thread.length, 0, "a blank comment is no message");
	assert.equal(state(read.items[0]), "accepted", "the reply was the last word, and it was ticked");
	assert.equal(readFileSync(file, "utf8"), JSON.stringify(old), "a read never writes");
	await page("PATCH", "/api/rounds/old-round/items/A2", { v: 1, ok: true });
	const disk = JSON.parse(readFileSync(file, "utf8"));
	assert.equal(disk.schema, SCHEMA);
	assert.equal(disk.items[0].comment, undefined);
	assert.equal(disk.items[0].thread.length, 2);
	assert.equal(disk.items[1].ok, true);
});

test("only this server's own host and origin get in", async () => {
	const slug = await round("Hosts", [words("W1")]);
	assert.equal((await page("PATCH", `/api/rounds/${slug}/items/W1`, { v: 1, ok: true }, { origin: "http://evil.example" })).status, 403);
	assert.equal((await page("PATCH", `/api/rounds/${slug}/items/W1`, { v: 1, ok: true }, { "content-type": "text/plain" })).status, 415);
	const status = await new Promise((ok) => {
		const req = request(base + "/api/rounds", { headers: { host: "evil.example" } }, (res) => { res.resume(); ok(res.statusCode ?? 0); });
		req.end();
	});
	assert.equal(status, 403);
	const local = await fetch(`http://localhost:${srv.port}/api/rounds/${slug}/items/W1`, { method: "PATCH", headers: { origin: `http://localhost:${srv.port}`, "content-type": "application/json" }, body: JSON.stringify({ v: 1, ok: true }) }).catch(() => null);
	if (local) assert.equal(local.status, 200, "localhost is the same server");
});

// Reads source, not behaviour (rule 18): a page that called another site would leak round text,
// and only the source can show it never does. The buttons themselves are proven in a browser.
test("the page source loads nothing from outside, and the page and core.mjs are served as written", async () => {
	const html = await (await fetch(base + "/")).text();
	if (existsSync(PAGE)) assert.equal(html, readFileSync(PAGE, "utf8"));
	assert.doesNotMatch(html, /<script[^>]+src=["']?(https?:)?\/\//, "no outside scripts");
	assert.doesNotMatch(html, /<link[^>]+href=["']?(https?:)?\/\//, "no outside styles");
	assert.doesNotMatch(html, /\bimport\b[^;]*["'](https?:)?\/\//, "no outside modules");
	assert.doesNotMatch(html, /(?:fetch|EventSource|WebSocket)\(\s*[`'"](https?:|wss?:)?\/\//, "no calls to another site");
	const core = await fetch(base + "/core.mjs");
	assert.match(String(core.headers.get("content-type")), /^text\/javascript/);
	assert.equal(await core.text(), readFileSync(CORE, "utf8"));
});

test("with git on, the board is its own repo, commits after a quiet spell, and warns when the project does not ignore it", async () => {
	const main = mkdtempSync(join(tmpdir(), "chat-board-main-"));
	try {
		execFileSync("git", ["init", "-q", main]);
		const boardDir = join(main, "cortex-tasks", "chat-board");
		mkdirSync(boardDir, { recursive: true });
		/** @type {string[]} */
		const said = [];
		const s = await startServer({ dir: boardDir, port: 0, git: true, commitDelay: 100, log: (l) => said.push(l) });
		const at = `http://127.0.0.1:${s.port}`;
		const r = await fetch(`${at}/api/agent/rounds`, { method: "POST", headers: { "x-chat-board-agent": "a", "content-type": "application/json" }, body: JSON.stringify({ round: "Git", items: [words("W1")] }) }).then((x) => x.json());
		await fetch(`${at}/api/rounds/${r.slug}/items/W1`, { method: "PATCH", headers: { origin: at, "content-type": "application/json" }, body: JSON.stringify({ v: 1, ok: true }) });
		await fetch(`${at}/api/rounds/${r.slug}/items/W1/send`, { method: "POST", headers: { origin: at, "content-type": "application/json" }, body: "{}" });
		await new Promise((ok) => setTimeout(ok, 600));
		const log = execFileSync("git", ["log", "--format=%s"], { cwd: boardDir, encoding: "utf8" }).trim().split("\n");
		assert.equal(log.length, 1, "one commit for one burst of writes");
		assert.match(log[0], new RegExp(`round-created ${r.slug}; card-added ${r.slug}/W1; accept ${r.slug}/W1`));
		const tracked = execFileSync("git", ["ls-files"], { cwd: boardDir, encoding: "utf8" }).split("\n");
		assert.ok(tracked.includes(`log/${s.board.machine()}.jsonl`) && tracked.includes(`${r.slug}.json`));
		assert.ok(!tracked.some((f) => f.startsWith(".local/")), "this machine's own files stay out of git");
		assert.equal(execFileSync("git", ["rev-list", "--all"], { cwd: main, encoding: "utf8" }).trim(), "", "the project's repo got no commit");
		assert.equal(said.filter((l) => /not ignored/.test(l)).length, 1);
		assert.match(said[0], /cortex-tasks\/chat-board\//);
		await s.close();
		writeFileSync(join(main, ".gitignore"), "cortex-tasks/chat-board/\n");
		said.length = 0;
		const again = await startServer({ dir: boardDir, port: 0, git: true, commitDelay: 100, log: (l) => said.push(l) });
		await again.close();
		assert.deepEqual(said, [], "no warning once it is ignored");
	} finally { rmSync(main, { recursive: true, force: true }); }
});
