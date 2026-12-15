// Checks for the agent's CLI and the word-review migration. Run:
// node --test .kiro/skills/cortex-chat-board/board.check.mjs
// Runs board.mjs as the agent would, against a server on a free port and a temp folder, and
// plays the user through the page's endpoints. CHAT_BOARD_NO_START keeps the CLI from starting
// a second server when a check wants it to find none.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { SCHEMA, state } from "./core.mjs";
import { migrate } from "./migrate-from-word-review.mjs";
import { startServer } from "./server.mjs";

const CLI = fileURLToPath(new URL("./board.mjs", import.meta.url));
const MIGRATE = fileURLToPath(new URL("./migrate-from-word-review.mjs", import.meta.url));
let dir = "";
let tmp = "";
/** @type {Awaited<ReturnType<typeof startServer>>} */
let srv;
let base = "";

/** Runs the CLI; `out` without the final newline console.log adds. @returns {Promise<{ code: number, out: string, err: string }>} */
const board = (/** @type {string[]} */ args, /** @type {{ port?: number, input?: string }} */ o = {}) =>
	new Promise((ok) => {
		const child = execFile(process.execPath, [CLI, ...args], { env: { ...process.env, CHAT_BOARD_PORT: String(o.port ?? srv.port), CHAT_BOARD_NO_START: "1" } }, (e, out, err) =>
			ok({ code: e ? Number(e.code ?? 1) : 0, out: String(out).replace(/\n$/, ""), err: String(err) }));
		if (o.input !== undefined) child.stdin?.end(o.input);
	});
const file = (/** @type {string} */ name, /** @type {unknown} */ data) => {
	const p = join(tmp, name);
	writeFileSync(p, JSON.stringify(data));
	return p;
};
/** The user, through the page's endpoints. */
const raw = (/** @type {string} */ method, /** @type {string} */ path, /** @type {unknown} */ body) =>
	fetch(base + path, { method, headers: { origin: base, "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
/** The user acts, then presses Send now: only then does it reach the agent. */
const page = async (/** @type {string} */ method, /** @type {string} */ path, /** @type {unknown} */ body) => {
	const r = await raw(method, path, body);
	const m = path.match(/^\/api\/rounds\/([^/]+)\/items\/([^/]+)/);
	if (r.error || !m) return r;
	return (await raw("POST", `/api/rounds/${m[1]}/items/${m[2]}/send`, {})).items[0];
};
const card = async (/** @type {string} */ ref) => {
	const [slug, id] = ref.split("/");
	return (await (await fetch(`${base}/api/rounds/${slug}`)).json()).items.find((/** @type {{ id: string }} */ x) => x.id === id);
};
const accept = async (/** @type {string} */ ref) => {
	const [slug, id] = ref.split("/");
	return page("PATCH", `/api/rounds/${slug}/items/${id}`, { v: (await card(ref)).v, ok: true });
};
const say = (/** @type {string} */ ref, /** @type {string} */ text) => {
	const [slug, id] = ref.split("/");
	return page("POST", `/api/rounds/${slug}/items/${id}/messages`, { text });
};
const freePort = () => new Promise((ok) => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = /** @type {import("node:net").AddressInfo} */ (s.address()); s.close(() => ok(port)); }); });

const cards = [
	{ id: "W1", title: "Tagline", where: "W19 · the tagline", current: "Old", proposed: "Line one\nLine two  " },
	{ id: "D1", kind: "decision", title: "Pick a gate", options: [{ id: "a", label: "Gate A", recommended: true }, { id: "b", label: "Gate B" }] },
	{ id: "A1", kind: "action", title: "Run the build", steps: ["npm run build"] },
];
/** A new round through the CLI; returns its slug. */
const newRound = async (/** @type {string} */ title, items = cards) => {
	const r = await board(["new", title, file(`${title}.json`, items), "--json"]);
	assert.equal(r.code, 0, r.err || r.out);
	return /** @type {string} */ (JSON.parse(r.out).slug);
};

before(async () => {
	tmp = mkdtempSync(join(tmpdir(), "chat-board-cli-"));
	dir = join(tmp, "board");
	srv = await startServer({ dir, port: 0, git: false });
	base = `http://127.0.0.1:${srv.port}`;
});
after(async () => { await srv.close(); rmSync(tmp, { recursive: true, force: true }); });

test("new and add validate first, write nothing on a refusal, and print refs and links", async () => {
	const bad = await board(["new", "Bad round", file("bad.json", [{ id: "W1" }, { id: "D1", kind: "decision", title: "t", options: [] }])]);
	assert.equal(bad.code, 1);
	assert.match(bad.err, /card 1 \(W1\): A words card needs proposed\./);
	assert.match(bad.err, /card 2 \(D1\): A decision needs 2 or more options\./);
	assert.deepEqual(readdirSync(dir).filter((f) => f.endsWith(".json")), [], "nothing written");
	const ok = await board(["new", "Gate decisions", file("good.json", cards), "--intro", "Three things"]);
	assert.equal(ok.code, 0, ok.err);
	const slug = /Created (\S+)/.exec(ok.out)?.[1] ?? "";
	assert.match(slug, /^\d{4}-\d\d-\d\d-gate-decisions$/);
	assert.match(ok.out, new RegExp(`  ${slug}/D1 · Gate decisions › Pick a gate\\n    http://127\\.0\\.0\\.1:${srv.port}/#${slug}/D1`), "each card by ref, then round › card, then its link");
	const dup = await board(["add", slug, "-"], { input: JSON.stringify([{ id: "W1", proposed: "again" }]) });
	assert.equal(dup.code, 1);
	assert.match(dup.err, /already used/);
	const added = await board(["add", slug, "-", "--json"], { input: JSON.stringify([{ id: "N1", kind: "note", title: "FYI", fyi: true }]) });
	assert.deepEqual(JSON.parse(added.out).refs, [`${slug}/N1`]);
});

test("inbox shows each new message once, then only what is new", async () => {
	const slug = await newRound("Inbox");
	await board(["inbox"]);
	assert.doesNotMatch((await board(["inbox"])).out, /Inbox|\[\d\]/, "nothing new: only the counts");
	await say(`${slug}/D1`, "Why gate A?");
	await page("PATCH", `/api/rounds/${slug}/items/D1`, { v: (await card(`${slug}/D1`)).v, choice: "b" });
	const first = (await board(["inbox"])).out.split("\n");
	assert.match(first[0], new RegExp(`^${slug}/D1 · decision · Inbox › Pick a gate · user picked \\d+ s ago$`));
	assert.equal(first[1], `  http://127.0.0.1:${srv.port}/#${slug}/D1`, "each card's link, under its name");
	assert.deepEqual(first.slice(2, 4), ["  [1] user: Why gate A?", "  picked: Gate B"]);
	assert.match(first.at(-1) ?? "", /^\d+ need you · \d+ waiting on the user · \d+ done · \d+ later$/);
	assert.equal((await board(["inbox"])).out.split("\n").length, 1, "a second run: only the counts");
	await board(["reply", `${slug}/D1`, "Cheaper."]);
	await say(`${slug}/D1`, "Fine, but\nwhy not C?");
	const third = (await board(["inbox", "--json"]));
	const box = JSON.parse(third.out);
	assert.deepEqual(box.cards.map((/** @type {{ ref: string }} */ c) => c.ref), [`${slug}/D1`]);
	assert.deepEqual(box.cards[0].messages.map((/** @type {{ n: number }} */ m) => m.n), [3], "not the old message, not the agent's own");
	const peek = JSON.parse((await board(["inbox", "--json", "--as", "other", "--peek"])).out);
	assert.ok(peek.cards.length >= 1, "another reader has its own cursor");
	assert.equal(JSON.parse((await board(["inbox", "--json", "--as", "other", "--peek"])).out).cards.length, peek.cards.length, "peek leaves it");
	const all = JSON.parse((await board(["inbox", "--json", "--all", "--round", slug])).out);
	assert.ok(all.cards.some((/** @type {{ ref: string }} */ c) => c.ref === `${slug}/D1`), "--all lists every card that needs you");
	assert.equal((await board(["inbox", "--round", "nope"])).code, 3);
});

test("wait ignores agent writes and returns on the user's next move", async () => {
	const slug = await newRound("Wait");
	await board(["inbox"]);
	const quiet = await board(["wait", "--timeout", "1s"]);
	assert.deepEqual([quiet.code, quiet.out.trim()], [0, "nothing new"]);
	const child = spawn(process.execPath, [CLI, "wait", "--timeout", "30s"], { env: { ...process.env, CHAT_BOARD_PORT: String(srv.port), CHAT_BOARD_NO_START: "1" } });
	let out = "";
	child.stdout.on("data", (c) => { out += c; });
	const exited = new Promise((ok) => child.on("exit", ok));
	await new Promise((ok) => setTimeout(ok, 400));
	await board(["reply", `${slug}/W1`, "An agent note."]);
	await board(["update", `${slug}/W1`, "--title", "Tagline", "--as", "someone-else"]);
	await new Promise((ok) => setTimeout(ok, 600));
	assert.equal(child.exitCode, null, "still waiting after agent writes");
	await say(`${slug}/A1`, "Do I need node 20?");
	assert.equal(await Promise.race([exited, new Promise((ok) => setTimeout(() => ok("timeout"), 8000))]), 0);
	assert.match(out, new RegExp(`${slug}/A1 · action · Wait › Run the build`));
	assert.match(out, /\[1\] user: Do I need node 20\?/);
});

test("wait ends only with something for this agent: a move that leaves its inbox empty does not end it", async () => {
	const slug = await newRound("Wait for me");
	await board(["inbox"]);
	const child = spawn(process.execPath, [CLI, "wait", "--timeout", "30s"], { env: { ...process.env, CHAT_BOARD_PORT: String(srv.port), CHAT_BOARD_NO_START: "1" } });
	let out = "";
	child.stdout.on("data", (c) => { out += c; });
	const exited = new Promise((ok) => child.on("exit", ok));
	await new Promise((ok) => setTimeout(ok, 400));
	// The user parks a card: a move of theirs, and nothing the agent has to act on.
	const [, id] = `${slug}/W1`.split("/");
	const parked = await page("PATCH", `/api/rounds/${slug}/items/${id}`, { v: (await card(`${slug}/W1`)).v, later: { reason: "after the release" } });
	assert.equal(parked.state, "later");
	assert.deepEqual(JSON.parse((await board(["inbox", "--peek", "--json"])).out).cards, [], "a parked card is not in the agent's inbox");
	await new Promise((ok) => setTimeout(ok, 1200));
	assert.equal(child.exitCode, null, "still waiting: nothing is there for the agent");
	await say(`${slug}/A1`, "Which node?");
	assert.equal(await Promise.race([exited, new Promise((ok) => setTimeout(() => ok("timeout"), 8000))]), 0);
	assert.match(out, /\[1\] user: Which node\?/);
	assert.doesNotMatch(out, /^0 need you/m, "it never printed an empty inbox");
});

test("reply --proposed rewrites the wording first, and an accepted card comes back to the user", async () => {
	const slug = await newRound("Reply");
	await accept(`${slug}/W1`);
	const r = await board(["reply", `${slug}/W1`, "Shorter now.", "--proposed", "One line", "--as", "bob"]);
	assert.equal(r.code, 0, r.err);
	assert.match(r.out, new RegExp(`^${slug}/W1 · v5 · changed · reopened for the user$`, "m"));
	const it = await card(`${slug}/W1`);
	assert.equal(it.proposed, "One line");
	assert.deepEqual(it.thread.map((/** @type {{ from: string, text: string }} */ m) => [m.from, m.text]), [["agent:bob", "Shorter now."]]);
	const fyi = await board(["reply", `${slug}/D1`, "Noted.", "--json"]);
	assert.equal(JSON.parse(fyi.out).reopened, false);
	const opts = file("opts.json", [{ id: "a", label: "Gate A" }, { id: "c", label: "Gate C", recommended: true }]);
	const swapped = await board(["reply", `${slug}/D1`, "Added C.", "--options", opts, "--needs-you", "--json"]);
	assert.equal(JSON.parse(swapped.out).item.options[1].id, "c");
	assert.equal(JSON.parse(swapped.out).item.thread.at(-1).needsYou, true);
});

test("accepted gives the final text byte for byte, with who and when", async () => {
	const slug = await newRound("Accepted");
	await accept(`${slug}/W1`);
	await page("PATCH", `/api/rounds/${slug}/items/D1`, { v: 1, choice: "b", ok: true });
	await board(["close", `${slug}/A1`, "--result", "built, commit abc123"]);
	const r = await board(["accepted", slug, "--json"]);
	const list = JSON.parse(r.out);
	assert.deepEqual(list.map((/** @type {Record<string, unknown>} */ a) => [a.ref, a.source, a.kind, a.text, a.by]), [
		[`${slug}/W1`, "W19", "words", "Line one\nLine two  ", "user"],
		[`${slug}/D1`, null, "decision", "Gate B", "user"],
		[`${slug}/A1`, null, "action", "done", "agent:agent"],
	]);
	assert.equal(list[2].result, "built, commit abc123");
	assert.ok(list.every((/** @type {{ at: string }} */ a) => /^\d{4}-\d\d-\d\dT/.test(a.at)));
	const text = (await board(["accepted", slug])).out;
	assert.match(text, new RegExp(`^${slug}/W1 · W19 · Line one\\n    Line two  $`, "m"), "text mode indents the second line");
});
test("link prints round › card and the link on one line, and every command's JSON names the card", async () => {
	const slug = await newRound("Linked");
	const url = `http://127.0.0.1:${srv.port}/#${slug}/D1`;
	assert.equal((await board(["link", `${slug}/D1`])).out, `Linked › Pick a gate · ${url}`);
	assert.deepEqual(JSON.parse((await board(["link", `${slug}/D1`, "--json"])).out), { ref: `${slug}/D1`, name: "Linked › Pick a gate", url });
	assert.equal((await board(["link", `${slug}/NOPE`])).code, 3);
	const shown = (await board(["show", `${slug}/D1`])).out.split("\n");
	assert.deepEqual(shown.slice(1, 3), ["Linked › Pick a gate", `  ${url}`]);
	assert.equal(JSON.parse((await board(["reply", `${slug}/D1`, "Noted.", "--json"])).out).name, "Linked › Pick a gate");
	await accept(`${slug}/W1`);
	assert.equal(JSON.parse((await board(["accepted", slug, "--json"])).out)[0].name, "Linked › Tagline");
});
test("--attach and a card's file paths upload from the project only, never a dotfile, and show gives the agent each file's path", async () => {
	const proj = join(tmp, "proj"), boardDir = join(proj, "cortex-tasks", "chat-board");
	mkdirSync(join(proj, "temp"), { recursive: true });
	const own = await startServer({ dir: boardDir, port: 0, git: false });
	try {
		const png = join(proj, "temp", "shot.png");
		writeFileSync(png, Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.from("pixels")]));
		writeFileSync(join(proj, "temp", "report.pdf"), "%PDF-1.4 the report");
		writeFileSync(join(proj, ".env"), "SECRET=1");
		const away = mkdtempSync(join(tmpdir(), "chat-board-away-"));
		writeFileSync(join(away, "shot.png"), readFileSync(png));
		const run = (/** @type {string[]} */ args) => board(args, { port: own.port });
		const made = await run(["new", "Pictures", file("pictures.json", [{ id: "P1", title: "With a file", where: "P1 · a picture", proposed: "x", files: [png] }]), "--json"]);
		assert.equal(made.code, 0, made.err || made.out);
		const slug = JSON.parse(made.out).slug;
		const said = await run(["reply", `${slug}/P1`, "", "--attach", png, "--attach", join(proj, "temp", "report.pdf"), "--json"]);
		assert.equal(said.code, 0, said.err || said.out);
		assert.deepEqual(JSON.parse(said.out).item.thread[0].files.map((/** @type {{ name: string }} */ f) => f.name), ["shot.png", "report.pdf"]);
		const shown = (await run(["show", `${slug}/P1`])).out;
		const id = JSON.parse(said.out).item.thread[0].files[0].id;
		assert.match(shown, new RegExp(`files:\\n  file: shot\\.png · 1 KB · ${join(boardDir, "files", id).replace(/[.]/g, "\\.")}`), "the card's file, with its path");
		assert.match(shown, /\(a file, no words\)\n      file: shot\.png · 1 KB · \/.+\n      file: report\.pdf/, "the message's files, with their paths");
		assert.ok(existsSync(join(boardDir, "files", id)));
		const outside = await run(["reply", `${slug}/P1`, "x", "--attach", join(away, "shot.png")]);
		assert.equal(outside.code, 1);
		assert.match(outside.err, /outside the project/);
		const dot = await run(["reply", `${slug}/P1`, "x", "--attach", join(proj, ".env")]);
		assert.equal(dot.code, 1);
		assert.match(dot.err, /dotfile/);
		const added = await run(["update", `${slug}/P1`, "--attach", join(proj, "temp", "report.pdf"), "--json"]);
		assert.equal(added.code, 0, added.err || added.out);
		assert.equal(JSON.parse(added.out).item.files.length, 2, "--attach on update adds to the card's files");
		rmSync(away, { recursive: true, force: true });
	} finally { await own.close(); }
});
test("accepted never reports a proposal the user did not approve: kept is today's words, never approved is no text", async () => {
	const w = (/** @type {string} */ id, x = {}) => ({ id, title: `Label ${id}`, where: `${id} · a label`, current: `Today ${id}`, proposed: `New ${id}`, ...x });
	const slug = await newRound("Answers", [w("K1"), w("N1"), w("S1"), w("A2"), w("X1", { current: undefined }),
		{ id: "D2", kind: "decision", title: "Pick one", options: [{ id: "a", label: "Gate A", recommended: true }, { id: "b", label: "Gate B" }] }]);
	const patch = async (/** @type {string} */ id, /** @type {Record<string, unknown>} */ body) => page("PATCH", `/api/rounds/${slug}/items/${id}`, { v: (await card(`${slug}/${id}`)).v, ...body });
	await patch("K1", { keep: true });
	assert.equal(state(await card(`${slug}/K1`)), "accepted", "keeping today's words is an answer");
	await accept(`${slug}/S1`);
	await board(["update", `${slug}/S1`, "--proposed", "Reworded after the yes"]);
	await accept(`${slug}/A2`);
	await patch("A2", { keep: true });
	await accept(`${slug}/A2`);
	assert.equal((await card(`${slug}/A2`)).keep, undefined, "Accept after Keep replaces it");
	assert.match((await patch("X1", { keep: true })).error, /today's wording/, "no Today, nothing to keep");
	assert.match((await raw("PATCH", `/api/rounds/${slug}/items/K1`, { v: (await card(`${slug}/K1`)).v, keep: true, ok: true })).error, /three different answers/);
	for (const id of ["K1", "N1", "S1", "A2", "D2"]) await board(["close", `${slug}/${id}`, "--result", "done"]);
	const got = Object.fromEntries(JSON.parse((await board(["accepted", slug, "--json"])).out).map((/** @type {Record<string, any>} */ a) => [a.ref.split("/")[1], [a.answer, a.text]]));
	assert.deepEqual(got, {
		K1: ["kept", "Today K1"],
		N1: ["none", null],
		S1: ["accepted", "New S1"],
		A2: ["accepted", "New A2"],
		D2: ["none", null],
	}, "S1 keeps the words the user said yes to; N1 and D2 were closed without a yes");
	const text = (await board(["accepted", slug])).out;
	assert.match(text, new RegExp(`^${slug}/K1 · K1 · kept: Today K1$`, "m"));
	assert.match(text, new RegExp(`^${slug}/N1 · N1 · NOT APPROVED`, "m"));
});

test("archive refuses an open round, --force moves it, and it leaves status and find until restored", async () => {
	const slug = await newRound("Archive");
	const refused = await board(["archive", slug]);
	assert.equal(refused.code, 1);
	assert.match(refused.err, new RegExp(`open: ${slug}/W1`));
	const forced = await board(["archive", slug, "--force"]);
	assert.equal(forced.code, 0);
	assert.match(forced.out, /Archived .* \(3 cards, 3 still open\)/);
	assert.doesNotMatch((await board(["status"])).out, new RegExp(slug));
	assert.match((await board(["status", "--archived"])).out, new RegExp(`^${slug} · Archive · 0 need you · 3 waiting on the user · 0/3 done`, "m"));
	assert.doesNotMatch((await board(["find", "--where", "W19"])).out, new RegExp(slug));
	assert.match((await board(["find", "--where", "W19", "--archived"])).out, new RegExp(`${slug}/W1 · words · open · [^\\n]+ › Tagline\\n  http`));
	assert.equal((await board(["show", `${slug}/W1`])).code, 3, "an archived card is out of reach");
	assert.equal((await board(["restore", slug])).code, 0);
	assert.match((await board(["find", "--text", "gate b"])).out, new RegExp(`${slug}/D1`));
});

test("show, update, close and reopen", async () => {
	const slug = await newRound("Edit");
	const up = await board(["update", `${slug}/A1`, "--due", "2026-12-09", "--context", "Before the demo.", "--status", "1 left"]);
	assert.equal(up.code, 0, up.err);
	assert.match(up.out, new RegExp(`^${slug}/A1 · v2 · open$`, "m"));
	assert.equal((await (await fetch(`${base}/api/rounds/${slug}`)).json()).status, "1 left");
	assert.equal((await board(["update", `${slug}/A1`, "--due", "soon"])).code, 1);
	await say(`${slug}/A1`, "Go ahead.");
	const shown = (await board(["show", `${slug}/A1`])).out.split("\n");
	assert.equal(shown[0], `${slug}/A1 · action · needs-agent · v4`);
	assert.ok(shown.includes("due: 2026-12-09") && shown.includes("steps:") && shown.includes("  1. npm run build"));
	assert.equal(shown.at(-1), "  [1] user: Go ahead.");
	const closed = await board(["close", `${slug}/A1`, "--result", "done"]);
	assert.match(closed.out, /· closed\n  .+ › .+ · http:\/\/127\.0\.0\.1:\d+\/#/, "the line after a write names the card and gives its link");
	await accept(`${slug}/W1`);
	const reopened = await board(["reopen", `${slug}/W1`, "It fixed two of three."]);
	assert.match(reopened.out, /· changed\n/);
	assert.equal(state(await card(`${slug}/W1`)), "changed");
	assert.equal((await board(["update", `${slug}/W1`, "--json-fields", file("stale.json", { v: 1, title: "x" })])).code, 1, "a stale version is refused");
	const stale = await board(["update", `${slug}/W1`, "--title", "x", "--v", "1"]);
	assert.equal(stale.code, 1);
	assert.match(stale.err, /changed since you read it\.\n  now at v\d+/);
	assert.equal((await card(`${slug}/W1`)).title, "Tagline", "and nothing was merged");
});

test("lint needs no server, and the exit codes say what happened", async () => {
	const nobody = await freePort();
	const bad = await board(["lint", file("lint-bad.json", [{ id: "D1", kind: "decision", title: "t", options: [{ id: "a", label: "A", recommended: true }, { id: "a", label: "B", recommended: true }] }, { id: "x", proposed: "p", colour: "red" }])], { port: nobody });
	assert.equal(bad.code, 1);
	assert.match(bad.err, /card 1 \(D1\): Option ids must be unique\. Exactly one option must be recommended\./);
	assert.match(bad.err, /card 2 \(x\): .*colour is not a card field\./);
	assert.equal((await board(["lint", file("lint-good.json", cards)], { port: nobody })).code, 0);
	assert.equal((await board(["status"], { port: nobody })).code, 2, "no server");
	assert.equal((await board(["show", "nope/W1"])).code, 3, "no such round");
	const slug = await newRound("Codes");
	assert.equal((await board(["show", `${slug}/ZZ`])).code, 3, "no such card");
	assert.equal((await board(["reply", "not-a-ref", "x"])).code, 1);
	assert.equal((await board(["frobnicate"])).code, 1);
	assert.equal((await board(["url", `${slug}/W1`])).out.trim(), `${base}/#${slug}/W1`);
	const refused = await board(["close", `${slug}/A1`, "--result", "x", "--json", "--as", "bad name!"]);
	assert.equal(refused.code, 1);
	assert.match(JSON.parse(refused.out).error, /agent name/);
});

test("migration moves word-review rounds in once, keeps their words and answers, and never touches the old folder", async () => {
	const from = join(tmp, "word-review");
	const to = join(tmp, "migrated");
	mkdirSync(from);
	const demo = { round: "demo · R1", items: [
		{ id: "A1", group: "g", order: 1, audience: "user", where: "W19 · tagline", current: "Old", proposed: "New", ok: true, comment: "why?", reply: "Because.", changedAt: "2026-11-02T09:00:00.000Z" },
		{ id: "A2", group: "g", order: 2, where: "W20 · hint", proposed: "Two", yours: "My two" },
		{ id: "A3", group: "g", order: 3, where: "W21 · sub", proposed: "Three", comment: "Is this right?" },
	] };
	writeFileSync(join(from, "demo.json"), JSON.stringify(demo));
	writeFileSync(join(from, "second.json"), JSON.stringify({ round: "second", items: [{ id: "B1", proposed: "x" }] }));
	writeFileSync(join(from, ".added.json"), JSON.stringify({ demo: { added: "2026-11-01T12:00:00.000Z", rows: { A1: "2026-11-01T12:00:00.000Z" } }, second: { added: "2026-11-03T12:00:00.000Z", rows: {} } }));
	writeFileSync(join(from, "signals.jsonl"), "{}\n");
	const snapshot = () => Object.fromEntries(readdirSync(from).map((f) => [f, readFileSync(join(from, f), "utf8")]));
	const oldFiles = snapshot();

	const dry = await new Promise((ok) => execFile(process.execPath, [MIGRATE, "--from", from, "--to", to, "--dry-run"], (e, out) => ok(String(out))));
	assert.match(String(dry), /would migrate demo → 2026-11-01-demo \(3 cards\)/);
	assert.equal(existsSync(to), false, "a dry run writes nothing");

	/** @type {string[]} */
	const said = [];
	const first = await migrate({ from, to, git: true, log: (l) => said.push(l) });
	assert.deepEqual(first.migrated, [{ from: "demo", to: "2026-11-01-demo", cards: 3 }, { from: "second", to: "2026-11-03-second", cards: 1 }]);
	const round = JSON.parse(readFileSync(join(to, "2026-11-01-demo.json"), "utf8"));
	assert.deepEqual([round.schema, round.created, round.migratedFrom, round.round], [SCHEMA, "2026-11-01T12:00:00.000Z", "demo", "demo · R1"]);
	const [a1, a2, a3] = round.items;
	// Accepted as it stands, with both messages seen. The lock number is this machine's and is not in the round file.
	assert.deepEqual([a1.kind, a1.v, a1.acceptedAv === a1.av, a1.accepted, a1.comment, a1.reply], ["words", undefined, true, "New", undefined, undefined]);
	assert.deepEqual(a1.thread.map((/** @type {{ n: number, from: string, text: string }} */ m) => [m.n, m.from, m.text]), [[1, "user", "why?"], [2, "agent:agent", "Because."]]);
	assert.deepEqual([a1.where, a1.audience, a1.current, a1.group, a1.order], ["W19 · tagline", "user", "Old", "g", 1]);
	assert.deepEqual([state(a1), state(a2), state(a3)], ["accepted", "accepted", "needs-agent"]);
	assert.equal(a2.accepted, "My two");
	const events = readFileSync(join(to, ".local", "events.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
	assert.deepEqual(events.map((e) => [e.n, e.type, e.ref, e.by]).slice(0, 2), [[1, "round-created", "2026-11-01-demo", "agent:migrate"], [2, "card-added", "2026-11-01-demo/A1", "agent:migrate"]]);
	const commits = await new Promise((ok) => execFile("git", ["log", "--format=%s"], { cwd: to }, (_e, out) => ok(String(out).trim().split("\n").filter(Boolean))));
	assert.equal(/** @type {string[]} */ (commits).length, 1, "one commit for the whole migration");

	const second = await migrate({ from, to, git: false });
	assert.deepEqual(second, { migrated: [], skipped: [{ from: "demo", to: "2026-11-01-demo" }, { from: "second", to: "2026-11-03-second" }] });
	assert.equal(readFileSync(join(to, ".local", "events.jsonl"), "utf8").trim().split("\n").length, events.length, "a second run adds nothing");
	assert.deepEqual(snapshot(), oldFiles, "the word-review folder is as it was");
	assert.deepEqual(said, []);
});

test("the CLI starts the server itself when nothing answers", async () => {
	const port = await freePort();
	const own = join(tmp, "autostart");
	const r = await new Promise((ok) => execFile(process.execPath, [CLI, "status", "--json"], { env: { ...process.env, CHAT_BOARD_PORT: String(port), CHAT_BOARD_DIR: own } }, (e, out, err) => ok({ code: e ? e.code : 0, out: String(out), err: String(err) })));
	try {
		assert.equal(/** @type {{ code: number }} */ (r).code, 0, /** @type {{ err: string }} */ (r).err);
		assert.deepEqual(JSON.parse(/** @type {{ out: string }} */ (r).out), []);
		assert.equal(existsSync(join(own, "archive")), true, "the started server uses CHAT_BOARD_DIR");
	} finally {
		// Stop the detached server: it exits on SIGTERM, found by the port it holds.
		await new Promise((ok) => execFile("lsof", ["-ti", `tcp:${port}`, "-sTCP:LISTEN"], (_e, out) => {
			for (const pid of String(out).split("\n").filter(Boolean)) process.kill(Number(pid), "SIGTERM");
			ok(undefined);
		}));
	}
});
