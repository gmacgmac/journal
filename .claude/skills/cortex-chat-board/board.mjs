// The agent's side of the chat board: one command per job, every write through the server so it
// can refuse a stale or out-of-role write. Starts the server (detached) if nothing answers.
// Run: node .kiro/skills/cortex-chat-board/board.mjs <command> (any mirror path works).
// Exit codes: 0 ok · 1 refused (invalid, stale, archive refused, bad usage) · 2 server
// unreachable · 3 not found. --json prints the server's answer as JSON, stable keys.
// Settings (environment): CHAT_BOARD_PORT (default 3391), CHAT_BOARD_DIR (passed to a server
// this starts), CHAT_BOARD_NO_START=1 (never start one; for checks).
import { spawn } from "node:child_process";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { bucket, checkCards, parseRef, state, titleOf } from "./core.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.CHAT_BOARD_PORT ?? 3391);
const BASE = `http://127.0.0.1:${PORT}`;
const BOOL = new Set(["json", "peek", "needs-you", "archived", "force", "all"]);

class Exit extends Error {
	constructor(/** @type {number} */ code, /** @type {string} */ message, /** @type {Record<string, any>} */ data = {}) {
		super(message);
		this.code = code;
		this.data = data;
	}
}

/** @param {string[]} argv */
function parse(argv) {
	/** @type {string[]} */
	const pos = [];
	/** @type {Record<string, string | true>} */
	const flags = {};
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (!a.startsWith("--")) { pos.push(a); continue; }
		const k = a.slice(2);
		if (k === "attach") { if (i + 1 >= argv.length) throw new Exit(1, "--attach needs a file."); (attach ??= []).push(argv[++i]); continue; }
		if (BOOL.has(k)) flags[k] = true;
		else if (i + 1 < argv.length) flags[k] = argv[++i];
		else throw new Exit(1, `--${k} needs a value.`);
	}
	return { pos, flags };
}
/** Files given with --attach, in order. @type {string[] | null} */
let attach = null;

let AS = "agent";

/** @returns {Promise<any>} */
async function api(/** @type {string} */ method, /** @type {string} */ path, /** @type {unknown} */ body) {
	/** @type {Record<string, string>} */
	const headers = { "x-chat-board-agent": AS };
	if (body !== undefined) headers["content-type"] = "application/json";
	let res;
	try {
		res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
	} catch {
		throw new Exit(2, `The chat board server at ${BASE} stopped answering.`);
	}
	const data = await res.json().catch(() => ({}));
	if (res.ok) return data;
	throw new Exit(res.status === 404 ? 3 : 1, data.error ?? `The server said ${res.status}.`, data);
}

const answers = async () => {
	try { return (await fetch(`${BASE}/api/rounds`, { signal: AbortSignal.timeout(1000) })).ok; } catch { return false; }
};

/** The server, started detached if nothing answers, so the agent never has to remember to. */
async function ensureServer() {
	if (await answers()) return;
	if (process.env.CHAT_BOARD_NO_START === "1") throw new Exit(2, `No chat board server at ${BASE}.`);
	spawn(process.execPath, [join(HERE, "server.mjs")], { detached: true, stdio: "ignore", env: process.env }).unref();
	for (let i = 0; i < 50; i++) {
		await new Promise((ok) => setTimeout(ok, 100));
		if (await answers()) return;
	}
	throw new Exit(2, `Started the chat board server, but nothing answers at ${BASE} after 5 s.`);
}

const readJson = (/** @type {string} */ file) => {
	try { return JSON.parse(readFileSync(file === "-" ? 0 : file, "utf8")); } catch (e) { throw new Exit(1, `Cannot read ${file === "-" ? "stdin" : file} as JSON: ${/** @type {Error} */ (e).message}`); }
};
/**
 * Upload a file from this machine. Everything uploaded stays in the board's git history and syncs to
 * every machine, so: only files inside the project (or this git checkout), never a dotfile or
 * anything in a dot-folder (.env, .ssh, .git …), and the board itself checks the kind and the size.
 * @returns {Promise<Record<string, any>>} the file as the board holds it
 */
const upload = async (/** @type {string} */ path) => {
	let real;
	try { real = realpathSync(resolve(path)); } catch { throw new Exit(1, `No file ${path}.`); }
	if (!statSync(real).isFile()) throw new Exit(1, `${path} is not a file.`);
	const roots = new Set();
	try { roots.add(realpathSync(dirname(dirname(dirname(FILES))))); } catch { /* the board's project */ }
	try { roots.add(realpathSync(execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim())); } catch { /* not in a checkout */ }
	const inside = [...roots].find((root) => { const rel = relative(root, real); return rel && !rel.startsWith("..") && !rel.startsWith(sep); });
	if (!inside) throw new Exit(1, `${path} is outside the project. Copy it into the project (temp/ is the place for a screenshot) and attach that.`);
	if (relative(inside, real).split(sep).some((part) => part.startsWith("."))) throw new Exit(1, `${path} is a dotfile or sits in a dot-folder. Those can hold secrets, so the board never takes them.`);
	let res;
	try { res = await fetch(`${BASE}/api/agent/files?name=${encodeURIComponent(basename(real))}`, { method: "POST", headers: { "x-chat-board-agent": AS, "content-type": "application/octet-stream" }, body: readFileSync(real) }); }
	catch { throw new Exit(2, `The chat board server at ${BASE} stopped answering.`); }
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Exit(1, `${path}: ${data.error ?? `the server said ${res.status}`}`);
	return data;
};
/** A card's `files` may be paths: upload them, and give the card what the board holds. */
const uploadCardFiles = async (/** @type {unknown} */ items) => {
	if (!Array.isArray(items)) return items;
	for (const it of items) if (Array.isArray(it?.files)) it.files = await Promise.all(it.files.map((/** @type {unknown} */ f) => (typeof f === "string" && !/^[a-f0-9]{32}\.\w+$/.test(f) ? upload(f) : f)));
	return items;
};
const refArg = (/** @type {string | undefined} */ ref) => {
	const r = ref ? parseRef(ref) : null;
	if (!r) throw new Exit(1, "Give a card as <round>/<id>, e.g. 2026-12-07-gate/N02.");
	return { ...r, ref: /** @type {string} */ (ref), path: `/rounds/${encodeURIComponent(r.slug)}/items/${encodeURIComponent(r.id)}` };
};
const need = (/** @type {string | undefined} */ v, /** @type {string} */ what) => {
	if (v === undefined || v === "") throw new Exit(1, `Give ${what}.`);
	return v;
};

const ago = (/** @type {string} */ iso) => {
	const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
	return s < 60 ? `${s} s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`;
};
const VERB = /** @type {Record<string, string>} */ ({ message: "spoke", "do-it": "said do it", choose: "picked", accept: "accepted", unaccept: "took back an accept", later: "set later", yours: "wrote their own", keep: "kept it as it is", send: "pressed Send" });
/** Multi-line text, every line after the first indented to sit under the first. */
const indent = (/** @type {string} */ text, /** @type {string} */ pad) => text.split("\n").join("\n" + pad);
const message = (/** @type {Record<string, any>} */ m) => [`  [${m.n}] ${m.from}${m.needsYou ? " (needs you)" : ""}: ${indent(m.text || "(a file, no words)", "      ")}`, ...filesText(m.files, "      ")].join("\n");
/** Where the board keeps files, so an agent can open one: read once from the server. */
let FILES = "";
const filesText = (/** @type {Record<string, any>[] | undefined} */ files, /** @type {string} */ pad) =>
	(files ?? []).map((f) => `${pad}file: ${f.name} · ${Math.max(1, Math.round(f.size / 1024))} KB · ${FILES ? join(FILES, f.id) : f.id}`);
const whereFiles = async () => { FILES ||= join((await api("GET", "/api/agent/where")).dir, "files"); };
const countsLine = (/** @type {Record<string, number>} */ c) => `${c.needsYou} need you · ${c.waitingOnUser} waiting on the user · ${c.done} done · ${c.later} later`;
/** The board's sync with its remote, in one line. Says loudly what exists only on this machine. */
const syncLine = (/** @type {Record<string, any>} */ s) => {
	const only = s.unsynced ? ` · ${s.unsynced} change(s) only on this machine` : "";
	const last = s.lastSynced ? ` · last synced ${ago(s.lastSynced)}` : " · never synced";
	if (s.state === "off") return "sync: off (the board's folder has no git remote)";
	if (s.state === "in-sync") return `sync: in sync with ${s.remote} (branch ${s.branch})${last}`;
	if (s.state === "offline") return `sync: OFFLINE${only}${last} · ${s.message}`;
	if (s.state === "needs-person") return `sync: NEEDS A PERSON${only}${last} · ${s.message}${s.detail ? ` (${s.detail})` : ""}`;
	return `sync: syncing${s.unsynced ? ` · ${s.unsynced} to send` : ""}${last}`;
};

/** @typedef {{ data: unknown, text: string }} Out */
/** @typedef {(pos: string[], flags: Record<string, string | true>) => Promise<Out>} Command */

const inboxPath = (/** @type {Record<string, string | true>} */ flags, /** @type {boolean} */ peek) => {
	const q = new URLSearchParams();
	if (typeof flags.round === "string") q.set("round", flags.round);
	if (peek) q.set("peek", "1");
	if (flags.all) q.set("all", "1");
	const qs = q.toString();
	return `/api/agent/inbox${qs ? `?${qs}` : ""}`;
};
const inboxText = (/** @type {Record<string, any>} */ box) =>
	[
		...box.cards.flatMap((/** @type {Record<string, any>} */ c) => [
			[c.ref, c.kind, c.name ?? titleOf({ id: c.ref, title: c.title, where: c.where }), c.due ? `due ${c.due.slice(5)}` : "", c.user ? `user ${VERB[c.user.type] ?? c.user.type} ${ago(c.user.at)}` : ""].filter(Boolean).join(" · "),
			`  ${c.url}`,
			...c.messages.map(message),
			...(c.picked ? [`  picked: ${c.picked}`] : []),
			...(c.doIt ? ["  do it: yes"] : []),
		]),
		// What a sync had to settle between two machines: the write that lost is quoted in the card's thread.
		...(box.notes ?? []).map((/** @type {Record<string, any>} */ n) => `note · ${n.ref} · two machines changed ${n.part === "answer" ? "the user's answer" : n.part} before they synced; the later one stands, the other is in the card's thread`),
		countsLine(box.counts),
		...(box.sync && !["off", "in-sync"].includes(box.sync.state) ? [syncLine(box.sync)] : []),
	].join("\n");

/** @type {Command} */
const inbox = async (_pos, flags) => {
	const box = await api("GET", inboxPath(flags, !!flags.peek));
	await named(box.cards);
	return { data: box, text: inboxText(box) };
};

const duration = (/** @type {string} */ v) => {
	const m = /^(\d+(?:\.\d+)?)(ms|s|m|h)?$/.exec(v.trim());
	if (!m) throw new Exit(1, "--timeout is a number with s, m or h, e.g. 25m.");
	return Number(m[1]) * { ms: 1, s: 1000, m: 60_000, h: 3_600_000 }[/** @type {"ms"|"s"|"m"|"h"} */ (m[2] ?? "s")];
};

/** @type {Command} */
const wait = async (pos, flags) => {
	const end = Date.now() + duration(typeof flags.timeout === "string" ? flags.timeout : "25m");
	const peek = await api("GET", inboxPath(flags, true));
	if (peek.cards.length) return inbox(pos, flags);
	const round = typeof flags.round === "string" ? flags.round : null;
	let after = peek.since;
	while (Date.now() < end) {
		const secs = Math.max(1, Math.min(60, Math.ceil((end - Date.now()) / 1000)));
		const { events, last } = await api("GET", `/api/events?after=${after}&wait=${secs}`);
		// Only the user (or a sync) wakes the agent: its own writes, and other agents', are not news.
		// And it ends only with something for THIS agent in hand: a move that asks nothing of it (a card
		// parked, an answer another session of the same name already read) would otherwise end every
		// wait with an empty inbox, and an agent that re-arms on each return would spin.
		if (events.some((/** @type {Record<string, any>} */ e) => !String(e.by).startsWith("agent:") && (!round || e.ref === round || e.ref.startsWith(`${round}/`)))) {
			const box = await api("GET", inboxPath(flags, true));
			if (box.cards.length || (box.notes ?? []).length) return inbox(pos, flags);
		}
		after = last;
	}
	return { data: { cards: [], nothingNew: true }, text: "nothing new" };
};

const cardOf = async (/** @type {string} */ ref) => {
	const r = refArg(ref);
	const round = await api("GET", `/api/rounds/${encodeURIComponent(r.slug)}`);
	const it = round.items.find((/** @type {Record<string, any>} */ x) => x.id === r.id);
	if (!it) throw new Exit(3, `No card ${r.id} in ${r.slug}.`);
	return { r, round, it };
};

/** @type {Command} */
const show = async (pos) => {
	const { r, round, it } = await cardOf(need(pos[0], "a card reference"));
	const s = state(it);
	const name = `${round.round ?? r.slug} › ${titleOf(it)}`;
	const lines = [`${r.ref} · ${it.kind} · ${s} · v${it.v}`, name, `  ${urlOf(r.ref)}`];
	const field = (/** @type {string} */ k, /** @type {unknown} */ v) => { if (v != null && v !== "") lines.push(`${k}: ${indent(String(v), "  ")}`); };
	for (const k of ["title", "where", "group", "audience", "current", "proposed", "context", "actor", "outcome", "result", "due", "added"]) field(k, it[k]);
	if (it.fyi) lines.push("fyi: yes");
	if (it.steps?.length) lines.push("steps:", ...it.steps.map((/** @type {string} */ st, /** @type {number} */ i) => `  ${i + 1}. ${indent(st, "     ")}`));
	if (it.options?.length) lines.push("options:", ...it.options.map((/** @type {Record<string, any>} */ o) =>
		`  - ${o.id}: ${o.label}${o.recommended ? " (recommended)" : ""}${o.id === it.choice ? " (picked)" : ""}${o.detail ? ` · ${o.detail}` : ""}${o.cost ? ` · ${o.cost}` : ""}`));
	if (it.files?.length) lines.push("files:", ...filesText(it.files, "  "));
	if (it.links?.length) lines.push("links:", ...it.links.map((/** @type {Record<string, any>} */ l) => `  - ${l.label}: ${l.href}`));
	const user = [it.ok ? "accepted" : "", it.keep ? "kept as it is" : "", it.yours ? `yours: ${indent(it.yours, "  ")}` : "", it.later ? `later${it.later.until ? ` until ${it.later.until}` : ""}${it.later.reason ? `: ${it.later.reason}` : ""}` : "", it.doIt ? `do it: yes (${it.doIt.at})` : ""].filter(Boolean);
	if (user.length) lines.push(`user: ${user.join(" · ")}`);
	lines.push(it.thread.length ? "thread:" : "thread: none", ...it.thread.map(message));
	return { data: { ref: r.ref, name, url: urlOf(r.ref), state: s, item: it }, text: lines.join("\n") };
};

/** Each new card by ref, name and link; `res.names` joins the JSON. */
const created = async (/** @type {Record<string, any>} */ res) => {
	titles = null; // the round may be new
	res.names = await Promise.all(res.refs.map((/** @type {string} */ ref, /** @type {number} */ i) => nameOf(ref, res.items[i].item)));
	return res.refs.map((/** @type {string} */ ref, /** @type {number} */ i) => `  ${ref} · ${res.names[i]}\n    ${res.urls[i]}`).join("\n");
};

/** @type {Command} */
const newRound = async (pos, flags) => {
	const title = need(pos[0], "the round's title");
	const items = await uploadCardFiles(readJson(need(pos[1], "a cards file (or - for stdin)")));
	const body = { round: title, items, ...(typeof flags.intro === "string" ? { intro: flags.intro } : {}), ...(typeof flags.status === "string" ? { status: flags.status } : {}) };
	const res = await api("POST", "/api/agent/rounds", body);
	const list = await created(res);
return { data: res, text: `Created ${res.slug} (${res.refs.length} cards): ${res.url}\n${list}` };
};

/** @type {Command} */
const add = async (pos) => {
	const slug = need(pos[0], "the round");
	const res = await api("POST", `/api/agent/rounds/${encodeURIComponent(slug)}/items`, { items: await uploadCardFiles(readJson(need(pos[1], "a cards file (or - for stdin)"))) });
	const list = await created(res);
return { data: res, text: `Added ${res.refs.length} cards to ${slug}\n${list}` };
};

const DONE = (/** @type {string} */ s) => bucket(/** @type {any} */ (s)) === "done";
/** The line after a write: where the card stands, then its name and link. Sets `res.name` for the JSON. */
const after = async (/** @type {Record<string, any>} */ res, /** @type {string} */ was) => {
	res.name = await nameOf(res.ref, res.item);
	return `${res.ref} · v${res.item.v} · ${res.state}${DONE(was) && !DONE(res.state) ? " · reopened for the user" : ""}\n  ${res.name} · ${res.url}`;
};

/** @type {Command} */
const reply = async (pos, flags) => {
	const r = refArg(pos[0]);
	const text = attach ? pos[1] ?? "" : need(pos[1], "the message text"); // with a file, the words may be blank
	const files = attach ? await Promise.all(attach.map(upload)) : [];
	/** @type {Record<string, unknown>} */
	const fields = {};
	if (typeof flags.proposed === "string") fields.proposed = flags.proposed;
	if (typeof flags.options === "string") fields.options = readJson(flags.options);
	if (Object.keys(fields).length && typeof flags.v === "string") fields.v = Number(flags.v);
	// The new wording first, so the message that explains it never sits beside the old one.
	const updated = Object.keys(fields).length ? await api("PATCH", `/api/agent${r.path}`, fields) : null;
	const res = await api("POST", `/api/agent${r.path}/messages`, { text, needsYou: !!flags["needs-you"], ...(files.length ? { files } : {}) });
	const was = updated?.was ?? res.was;
	const line = await after(res, was);
	return { data: { ...res, was, reopened: DONE(was) && !DONE(res.state) }, text: line };
};

const TEXT_FIELDS = ["title", "where", "group", "audience", "current", "proposed", "context", "outcome", "actor", "due"];
/** @type {Command} */
const update = async (pos, flags) => {
	const r = refArg(pos[0]);
	/** @type {Record<string, unknown>} */
	const fields = typeof flags["json-fields"] === "string" ? readJson(flags["json-fields"]) : {};
	if (Array.isArray(fields.files)) [fields] = /** @type {Record<string, unknown>[]} */ (await uploadCardFiles([fields]));
	if (attach) fields.files = [...((await cardOf(r.ref)).it.files ?? []), ...(await Promise.all(attach.map(upload)))]; // --attach adds to the card's files
	// An empty value clears the field: `--due ""`.
	for (const k of TEXT_FIELDS) if (typeof flags[k] === "string") fields[k] = flags[k] === "" ? null : flags[k];
	if (typeof flags.order === "string") fields.order = Number(flags.order);
	const status = typeof flags.status === "string" ? flags.status : undefined;
	if (!Object.keys(fields).length && status === undefined) throw new Exit(1, "Nothing to update: give --title, --due, --context, --status or --json-fields.");
	const lines = [];
	/** @type {Record<string, unknown>} */
	const data = {};
	if (status !== undefined) {
		data.round = await api("PATCH", `/api/agent/rounds/${encodeURIComponent(r.slug)}`, { status });
		lines.push(`${r.slug} · status set`);
	}
	if (Object.keys(fields).length) {
		// --v N refuses the edit if anyone changed the card since you read version N.
		const res = await api("PATCH", `/api/agent${r.path}`, typeof flags.v === "string" ? { ...fields, v: Number(flags.v) } : fields);
		Object.assign(data, res);
		lines.push(await after(res, res.was));
	}
	return { data, text: lines.join("\n") };
};

/** @type {Command} */
const close = async (pos, flags) => {
	const r = refArg(pos[0]);
	const res = await api("POST", `/api/agent${r.path}/close`, { result: need(typeof flags.result === "string" ? flags.result : undefined, '--result "what happened"') });
	return { data: res, text: await after(res, res.state) };
};

/** @type {Command} */
const reopen = async (pos) => {
	const r = refArg(pos[0]);
	const res = await api("POST", `/api/agent${r.path}/reopen`, { why: need(pos[1], "why it reopens") });
	return { data: res, text: await after(res, res.state) };
};

/** @type {Command} */
const accepted = async (pos, flags) => {
	const slug = need(pos[0], "the round");
	const list = await api("GET", `/api/rounds/${encodeURIComponent(slug)}/accepted${flags.archived ? "?archived=1" : ""}`);
	await named(list);
	// An answer other than a plain Accept is named, so "kept" or "never approved" can't be read as the proposal.
	const said = (/** @type {Record<string, any>} */ a) =>
		a.text == null ? "NOT APPROVED: closed without the user's yes" + (a.result ? ` · result: ${indent(a.result, "    ")}` : "")
		: `${a.answer && a.answer !== "accepted" && a.kind !== "action" && a.kind !== "note" ? `${a.answer}: ` : ""}${indent(a.text, "    ")}`;
	const text = list.map((/** @type {Record<string, any>} */ a) => `${a.ref} · ${a.source ?? "-"} · ${said(a)}`).join("\n");
	return { data: list, text: text || "nothing accepted yet" };
};

const rounds = (/** @type {boolean} */ archived) => api("GET", archived ? "/api/archive" : "/api/rounds");
// "Round title › Card title": how a card is named to a person, so an agent never hands over a bare id.
// Open rounds first: the archive list opens every archived file, so it is read only for a card in one.
/** @type {Promise<Map<string, string>> | null} */
let titles = null;
/** @type {Promise<Map<string, string>> | null} */
let archivedTitles = null;
const titleMap = (/** @type {Record<string, any>[]} */ list) => new Map(list.map((s) => [s.slug, s.round]));
const roundTitle = async (/** @type {string} */ slug) =>
	(await (titles ??= rounds(false).then(titleMap))).get(slug) ?? (await (archivedTitles ??= rounds(true).then(titleMap))).get(slug) ?? slug;
const nameOf = async (/** @type {string} */ ref, /** @type {Record<string, any>} */ it) => {
	const p = parseRef(ref);
	return `${p ? await roundTitle(p.slug) : ref} › ${titleOf({ id: p?.id ?? ref, ...it })}`;
};
/** Gives each entry its `name`; `card` picks the card's fields out of an entry. */
const named = async (/** @type {Record<string, any>[]} */ list, card = (/** @type {Record<string, any>} */ x) => x) => {
	for (const x of list) x.name = await nameOf(x.ref, card(x));
	return list;
};
const urlOf = (/** @type {string} */ ref) => `${BASE}/#${ref}`;

/** @type {Command} */
const status = async (_pos, flags) => {
	const list = await rounds(!!flags.archived);
	const text = list.map((/** @type {Record<string, any>} */ s) =>
		[s.slug, s.round, `${s.needsAgent} need you`, `${s.needsUser} waiting on the user`, `${s.done}/${s.of} done`, `${s.later} later`, `${s.dueSoon} due soon${s.nextDue ? ` (next ${s.nextDue.slice(5)})` : ""}`].join(" · "));
	const sync = await api("GET", "/api/sync");
	return { data: list, text: [text.join("\n") || "no rounds", ...(sync.state === "off" ? [] : [syncLine(sync)])].join("\n") };
};

/** @type {Command} */
const sync = async () => {
	const s = await api("POST", "/api/agent/sync", {});
	return { data: s, text: syncLine(s) };
};

/** @type {Command} */
const find = async (_pos, flags) => {
	const where = typeof flags.where === "string" ? flags.where.toLowerCase() : null;
	const words = typeof flags.text === "string" ? flags.text.toLowerCase() : null;
	if (!where && !words) throw new Exit(1, 'Give --where <source id> or --text "…".');
	const archived = !!flags.archived;
	/** @type {Record<string, any>[]} */
	const hits = [];
	for (const s of await rounds(archived)) {
		const round = await api("GET", `/api/rounds/${encodeURIComponent(s.slug)}${archived ? "?archived=1" : ""}`);
		for (const it of round.items) {
			const said = [it.title, it.where, it.current, it.proposed, it.yours, it.context, it.outcome, it.result, ...(it.steps ?? []),
				...(it.options ?? []).flatMap((/** @type {Record<string, any>} */ o) => [o.label, o.detail]), ...it.thread.map((/** @type {Record<string, any>} */ m) => m.text)];
			if (where && !String(it.where ?? "").toLowerCase().includes(where)) continue;
			if (words && !said.some((t) => typeof t === "string" && t.toLowerCase().includes(words))) continue;
			const ref = `${s.slug}/${it.id}`;
			hits.push({ ref, kind: it.kind, state: state(it), title: titleOf(it), name: `${s.round} › ${titleOf(it)}`, url: urlOf(ref) });
		}
	}
	return { data: hits, text: hits.map((h) => `${h.ref} · ${h.kind} · ${h.state} · ${h.name}\n  ${h.url}`).join("\n") || "no cards found" };
};

/** @type {Command} */
const archive = async (pos, flags) => {
	const slug = need(pos[0], "the round");
	const res = await api("POST", `/api/agent/rounds/${encodeURIComponent(slug)}/archive`, { force: !!flags.force });
	return { data: res, text: `Archived ${slug} (${res.of} cards${res.open.length ? `, ${res.open.length} still open` : ""})` };
};

/** @type {Command} */
const restore = async (pos) => {
	const slug = need(pos[0], "the round");
	const res = await api("POST", `/api/agent/archive/${encodeURIComponent(slug)}/restore`, {});
	return { data: res, text: `Restored ${slug} (${res.of} cards): ${res.url}` };
};

/** @type {Record<string, Command>} */
const COMMANDS = { inbox, wait, show, new: newRound, add, reply, update, close, reopen, accepted, status, find, archive, restore, sync };

const USAGE = `Usage: node board.mjs <command> [--json] [--as <name>]
  inbox [--round <slug>] [--peek] [--all]     cards that need you, with what is new
  wait [--timeout 25m] [--round <slug>]       block until the user does something, then inbox
  show <ref>                                  one card and its whole thread
  new "<title>" <cards.json|-> [--intro …] [--status …]
  add <slug> <cards.json|->
  reply <ref> "<text>" [--needs-you] [--proposed "…"] [--options opts.json] [--attach f.png …] [--v N]
  update <ref> [--title …] [--due …] [--context …] [--status …] [--json-fields f.json] [--attach f.png …] [--v N]
  close <ref> --result "…"   ·   reopen <ref> "<why>"
  accepted <slug> [--archived]   ·   status [--archived]
  find [--where W19] [--text "…"] [--archived]
  archive <slug> [--force]   ·   restore <slug>
  sync                                        sync with the board's remote now, and say where it stands
  link <ref>                                  "Round › Card · link", one line to paste into a chat
  lint <cards.json|->   ·   url <ref>`;

/** @returns {Promise<Out>} */
async function run(/** @type {string[]} */ argv) {
	const { pos, flags } = parse(argv);
	if (typeof flags.as === "string") AS = flags.as;
	const [cmd, ...rest] = pos;
	if (cmd === "lint") {
		const problems = checkCards(readJson(need(rest[0], "a cards file (or - for stdin)")));
		if (problems.length) throw new Exit(1, "Some cards are not valid.", { problems });
		return { data: { problems: [] }, text: "all cards valid" };
	}
	if (cmd === "url") {
		const r = refArg(rest[0]);
		return { data: { ref: r.ref, url: `${BASE}/#${r.ref}` }, text: `${BASE}/#${r.ref}` };
	}
	if (cmd === "link") {
		// One line to paste into a chat: what the card is, and where. Needs the server for the titles.
		await ensureServer();
		const { r, round, it } = await cardOf(need(rest[0], "a card reference"));
		const name = `${round.round ?? r.slug} › ${titleOf(it)}`;
		return { data: { ref: r.ref, name, url: urlOf(r.ref) }, text: `${name} · ${urlOf(r.ref)}` };
	}
	const command = cmd ? COMMANDS[cmd] : undefined;
	if (!command) throw new Exit(1, cmd ? `No command ${cmd}.\n${USAGE}` : USAGE);
	await ensureServer();
	await whereFiles();
	return command(rest, flags);
}

const argv = process.argv.slice(2);
const json = argv.includes("--json");
run(argv).then(
	({ data, text }) => { console.log(json ? JSON.stringify(data, null, 2) : text); },
	(e) => {
		if (!(e instanceof Exit)) { console.error(e); process.exitCode = 1; return; }
		if (json) console.log(JSON.stringify({ error: e.message, ...e.data }, null, 2));
		else {
			const lines = [e.message];
			for (const p of e.data.problems ?? []) lines.push(`  ${p.index < 0 ? "cards" : `card ${p.index + 1}${p.id ? ` (${p.id})` : ""}`}: ${p.errors.join(" ")}`);
			for (const ref of e.data.open ?? []) lines.push(`  open: ${ref}`);
			if (e.data.item) lines.push(`  now at v${e.data.item.v}`);
			console.error(lines.join("\n"));
		}
		process.exitCode = e.code;
	},
);
