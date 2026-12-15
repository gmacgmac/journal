// The chat-board server: the only writer of the board. Serves page.html, core.mjs and a JSON API
// over the round files. Zero dependencies, plain JavaScript, any Node 18 or newer.
// Run from anywhere in the project: node .kiro/skills/cortex-chat-board/server.mjs
// (any mirror of the skill works: .kiro/, .agent/ or .claude/). board.mjs starts it when needed.
//
// Two roles, kept apart by the endpoint, never by what the caller claims: the page (same-origin
// requests) writes only the user's fields and messages from "user"; the agent (header
// x-chat-board-agent, no Origin) writes only agent fields and messages from "agent:<name>".
// Browsers always send Origin on a write and cannot add the agent header cross-site without a
// preflight this server never answers, so a web page cannot pose as the agent. Another local
// process can pose as either: this stops mistakes, not an attacker on the same machine.
//
// Every change gets a line in the event log (the audit trail and what `wait` and the page's live
// updates read), and the board folder is its own git repo, committed after 5 s of quiet, so the
// project's own branches never carry board churn.
//
// More than one machine: if the board's repo has a remote named `origin`, the server keeps this
// copy and the remote's the same by itself (sync.mjs fetches and pushes, merge.mjs says how two
// copies become one). With no remote nothing of that runs. What makes it safe is in the files:
// - Round files hold only what every machine agrees on. This machine's own things (its id, each
//   card's lock number `v`, the user's unsent drafts, the numbered event log, agents' cursors)
//   live in `.local/` and `.cursors.json`, which git ignores, so no merge ever sees them.
// - Every write is stamped with the time and this machine's id (`tick`), which is all a merge needs.
// - Events are logged per machine (`log/<machine>.jsonl`: one writer per file, so two machines
//   never write the same line), and numbered again here, in the order this machine learned of them.
//
// Settings (environment): CHAT_BOARD_PORT (default 3391, so it runs beside word review on 3390),
// CHAT_BOARD_DIR (default cortex-tasks/chat-board in the main checkout, shared by every worktree),
// CHAT_BOARD_SYNC_SECONDS (how often to look at the remote, default 20; only when the board has one).
import { execFile, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
	AGENT_FIELDS, SCHEMA, SERVER_FIELDS, USER_FIELDS, answerOf, avOf, bucket, checkCards, chosen, finalText, frontier, isApproved,
	isPickOne, normalise, refOf, slugify, sourceOf, stampAt, stampBy, state, summarise, titleOf, todayISO,
} from "./core.mjs";
import { CARD_PARTS, ROUND_PARTS, canonical, contested, joinLog, joinRound, joinSeen, noteFor, preferChanged, roundSeen, stampOf } from "./merge.mjs";
import { openSync } from "./sync.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PORT = 3391;
export const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const AGENT_NAME = /^[A-Za-z0-9_.-]{1,40}$/;
const DAY = /^\d{4}-\d\d-\d\d$/;
const MAX_BODY = 1_000_000;
// Files on cards and in messages. Every file stays in the board's git history and syncs to every
// machine, so each is capped, and only kinds that cannot carry a script are taken (no SVG, no HTML).
export const MAX_FILE = 5_000_000;
/** The id is the file's own hash: the same bytes are one file everywhere, and a name never clashes. */
export const FILE_ID = /^[a-f0-9]{32}\.(?:png|jpg|gif|webp|pdf|txt|md|csv)$/;
const IMAGE_TYPES = /** @type {Record<string, string>} */ ({ png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp" });
const FILE_TYPES = /** @type {Record<string, string>} */ ({ ...IMAGE_TYPES, pdf: "application/pdf", txt: "text/plain", md: "text/plain", csv: "text/plain" });
/**
 * What a file is, from its first bytes, never from its name: a renamed file is still what it is.
 * Text (txt, md, csv) is taken only from the agent, only by name, and only if it is UTF-8 with no NUL.
 * @param {Buffer} b @param {string} name @param {boolean} images only images (the page)
 * @returns {string | null} the extension, or null when it is not a kind the board takes
 */
export function sniff(b, name, images) {
	const at = (/** @type {number} */ i, /** @type {string} */ s) => b.subarray(i, i + s.length).toString("latin1") === s;
	if (b.length > 8 && b.readUInt32BE(0) === 0x89504e47) return "png";
	if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
	if (at(0, "GIF87a") || at(0, "GIF89a")) return "gif";
	if (at(0, "RIFF") && at(8, "WEBP")) return "webp";
	if (images) return null;
	if (at(0, "%PDF-")) return "pdf";
	const ext = /\.(txt|md|csv)$/i.exec(name)?.[1].toLowerCase();
	if (ext && !b.includes(0) && Buffer.from(b.toString("utf8"), "utf8").equals(b)) return ext;
	return null;
}
const fileName = (/** @type {unknown} */ v) => basename(String(v ?? "file")).replace(/[\u0000-\u001f]/g, "").slice(0, 120) || "file";
const MAX_TEXT = 20_000;
const MAX_WAIT = 60;

const ROUND_KEYS = ["schema", "slug", "round", "created", "intro", "status", "migratedFrom", "archivedAt", "archivedSeen", "stamps"];
const MACHINE = /^[a-z0-9]{4}$/;
// What a merge may never write: this machine's own files, and git's.
const NOT_SHARED = /^(?:\.local\/|\.git\/|\.cursors\.json$)|(?:^|\/)\.\.(?:\/|$)|^\/|\.tmp$/;
const ROUND_FILE = /^(archive\/)?([a-z0-9][a-z0-9-]*)\.json$/;
// Server-set fields beside the user's; `v` is left out because callers send it as the lock.
const STAMPS = [...SERVER_FIELDS.filter((k) => k !== "v"), "accepted"];
const ITEM_KEYS = ["id", ...AGENT_FIELDS, ...USER_FIELDS, "accepted", ...SERVER_FIELDS, "thread"];
// The user's unsent work: a list of their writes, replayed through the same code when they press Send.
const DRAFT = "draft";

export class HttpError extends Error {
	constructor(/** @type {number} */ status, /** @type {string} */ message, /** @type {Record<string, unknown>} */ extra = {}) {
		super(message);
		this.status = status;
		this.extra = extra;
	}
}

/** The main checkout's board, so every git worktree shares one. Outside git: the project root. */
export function defaultDir() {
	try {
		const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: HERE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
		return join(dirname(common), "cortex-tasks", "chat-board");
	} catch {
		// The skill sits three levels down in every mirror (.kiro/skills/<name>/).
		return resolve(HERE, "../../../cortex-tasks/chat-board");
	}
}

/** @param {Record<string, any>} obj @param {string[]} keys */
const ordered = (obj, keys) => {
	/** @type {Record<string, any>} */
	const out = {};
	for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
	for (const k of Object.keys(obj).sort()) if (!(k in out) && obj[k] !== undefined) out[k] = obj[k];
	return out;
};

/**
 * A round as its file holds it: stable key order and one item per line, so a tick is a one-line
 * diff in the board's history.
 * @param {Record<string, any>} round
 */
export function serialiseRound(round) {
	const head = JSON.stringify(ordered({ ...round, items: undefined }, ROUND_KEYS));
	const items = (round.items ?? []).map((/** @type {Record<string, any>} */ it) => JSON.stringify(ordered(it, ITEM_KEYS)));
	const body = items.length ? `\n${items.join(",\n")}\n` : "";
	return `${head.slice(0, -1)}${head.length > 2 ? "," : ""}"items":[${body}]}\n`;
}

/** Atomic: a reader sees the old file or the new one, never half. */
const writeAtomic = (/** @type {string} */ file, /** @type {string} */ text) => {
	const tmp = `${file}.${process.pid}.tmp`;
	writeFileSync(tmp, text);
	renameSync(tmp, file);
};

/** What the user approved, kept beside their fields so a later edit can be told apart from it. */
export const snapshot = (/** @type {Record<string, any>} */ it) => (it.kind === "decision" ? chosen(it)?.id ?? "" : finalText(it));

const isText = (/** @type {unknown} */ v) => typeof v === "string";
const nonBlank = (/** @type {unknown} */ v) => typeof v === "string" && v.trim() !== "";

/**
 * The board store: every read and write of the board folder goes through here. The HTTP server
 * and the migration both use it, so there is one writer's code.
 * @param {{ dir: string, git?: boolean, log?: (line: string) => void, commitDelay?: number, urlOf?: (ref: string) => string, machine?: string, syncEvery?: number, clock?: () => number, fault?: (step: "merged" | "committed") => void }} opts
 * `machine`, `clock` and `fault` are for the checks: a fixed id, a clock they can set, and a sync that dies at a named step.
 */
export async function openBoard(opts) {
	const dir = resolve(opts.dir);
	const log = opts.log ?? ((/** @type {string} */ line) => console.warn(line));
	const urlOf = opts.urlOf ?? ((/** @type {string} */ ref) => `http://127.0.0.1:${DEFAULT_PORT}/#${ref}`);
	const archiveDir = join(dir, "archive");
	mkdirSync(archiveDir, { recursive: true });
	const filesDir = join(dir, "files"); // shared: synced and kept in git. Made on the first file.
	// This machine's own files. Nothing in here is ever committed or merged.
	const localDir = join(dir, ".local");
	mkdirSync(localDir, { recursive: true });
	const localFiles = join(localDir, "files"); // the user's unsent files: on this machine only, until Send
	const logDir = join(dir, "log"); // every machine's events, one file per machine, shared
	const eventsFile = join(localDir, "events.jsonl"); // the same events, numbered in the order this machine learned of them
	const cursorsFile = join(dir, ".cursors.json");

	// Who this copy is. Made once per folder: a clone gets its own, a folder copied by hand does not
	// (the sync step notices another writer under the same id and takes a new one).
	const machineFile = join(localDir, "machine.json");
	let origin = opts.machine ?? "";
	const newOrigin = () => {
		do origin = Math.random().toString(36).slice(2, 6).padEnd(4, "0"); while (origin === "sync");
		writeAtomic(machineFile, JSON.stringify({ id: origin }) + "\n");
	};
	if (!origin) { try { origin = JSON.parse(readFileSync(machineFile, "utf8")).id; } catch { /* first run here */ } }
	if (!MACHINE.test(origin)) newOrigin();

	// The clock every stamp comes from. Always later than this machine's last stamp, and later than
	// what the write replaces or follows (`over`), so a machine whose clock runs behind can still
	// answer what it has just read. Between machines that have not seen each other, real time decides.
	const clock = opts.clock ?? Date.now;
	let lastTick = 0;
	const tick = (/** @type {(string | undefined)[]} */ ...over) => {
		lastTick = Math.max(clock(), lastTick + 1, ...over.map((s) => (s ? Date.parse(stampAt(s)) + 1 || 0 : 0)));
		return `${new Date(lastTick).toISOString()}~${origin}`;
	};
	const now = (/** @type {(string | undefined)[]} */ ...over) => stampAt(tick(...over));
	/** Stamp one part of a card or a round as written now. */
	const touch = (/** @type {Record<string, any>} */ it, /** @type {string} */ part) => { (it.stamps ??= {})[part] = tick(it.stamps[part]); };
	const addedFile = join(dir, ".added.json"); // word review's dates, if a schema-1 round was copied in
	/** @type {Map<string, Promise<unknown>>} */
	const queues = new Map(); // one write at a time per file

	/** @template T @returns {Promise<T>} */
	const serialised = (/** @type {string} */ key, /** @type {() => T} */ job) => {
		const run = (queues.get(key) ?? Promise.resolve()).then(job);
		queues.set(key, run.catch(() => {}));
		return run;
	};

	const pathOf = (/** @type {string} */ slug, archived = false) => join(archived ? archiveDir : dir, `${slug}.json`);
	const fileOf = (/** @type {string} */ slug, archived = false) => {
		const file = pathOf(slug, archived);
		if (!SLUG.test(slug) || !existsSync(file)) throw new HttpError(404, "No such round.");
		return file;
	};
	const slugs = (archived = false) =>
		readdirSync(archived ? archiveDir : dir)
			.filter((f) => f.endsWith(".json"))
			.map((f) => f.slice(0, -5))
			.filter((s) => SLUG.test(s));

	const localFile = (/** @type {string} */ slug) => join(localDir, `${slug}.json`);
	/** @returns {Record<string, { v: number, draft?: any[] }>} */
	const readLocal = (/** @type {string} */ slug) => { try { return JSON.parse(readFileSync(localFile(slug), "utf8")); } catch { return {}; } };
	/** A round's text as the board uses it. @returns {Record<string, any>} */
	const parseRound = (/** @type {string} */ text) => {
		const raw = JSON.parse(text);
		if (raw.schema > SCHEMA) throw new HttpError(409, "This round was written by a newer chat board. Update Cortex on this machine.");
		return raw;
	};
	/**
	 * A round as the board uses it: every item normalised, with this machine's lock number and the
	 * user's unsent draft laid on each card. A 5.0 file still holds both itself. Never writes.
	 */
	const load = (/** @type {string} */ slug, archived = false) => {
		const file = fileOf(slug, archived);
		const raw = parseRound(readFileSync(file, "utf8"));
		const mine = readLocal(slug);
		let created = raw.created;
		if (!created) {
			try { created = JSON.parse(readFileSync(addedFile, "utf8"))[slug]?.added; } catch { /* no dates kept */ }
			created ??= statSync(file).mtime.toISOString();
		}
		const items = (Array.isArray(raw.items) ? raw.items : []).map((/** @type {Record<string, any>} */ row) => {
			const it = normalise(row);
			const own = mine[it.id];
			it.v = own?.v ?? row.v ?? 1;
			const draft = own ? own[DRAFT] : row[DRAFT];
			if (draft?.length) it[DRAFT] = draft; else delete it[DRAFT];
			return it;
		});
		return { ...raw, schema: SCHEMA, slug, round: raw.round ?? slug, created, items };
	};
	/**
	 * The round file gets only what every machine agrees on, in the one form a merge would also
	 * write (merge.mjs `canonical`), so the same round is the same bytes everywhere. Lock numbers
	 * and drafts go to this machine's own file.
	 */
	const save = (/** @type {Record<string, any>} */ data, archived = false) => {
		/** @type {Record<string, any>} */
		const mine = {};
		for (const it of data.items) if (it.v > 1 || it[DRAFT]?.length) mine[it.id] = { v: it.v, ...(it[DRAFT]?.length ? { [DRAFT]: it[DRAFT] } : {}) };
		// The lock first. If the process dies between the two writes, a lock number is one ahead and
		// a page reloads; the other way round, a page holding the old card could write over the new one.
		writeAtomic(localFile(data.slug), JSON.stringify(mine) + "\n");
		writeAtomic(pathOf(data.slug, archived), serialiseRound(canonical({ ...data, items: data.items.map(normalise) })));
	};

	// --- events -------------------------------------------------------------------------------
	// An event is one thing to every machine: machine `o` wrote it as its `k`th. Its number `n` is
	// this machine's alone: the order events were learned of HERE, which is what a cursor counts in.
	// So an event from another machine always gets a number above every cursor, however late it comes.
	/** @type {Record<string, any>[]} */
	let events = [];
	let eventsSize = -1;
	/** @type {Set<string>} */
	let known = new Set(); // every event numbered here, by what it is
	let ownCount = 0;
	const eventKey = (/** @type {Record<string, any>} */ e) => `${e.o ?? ""}:${e.k ?? e.n}:${e.at}:${e.type}:${e.ref}`;
	const parseLines = (/** @type {string} */ text) => text.split("\n").flatMap((l) => { try { return l ? [JSON.parse(l)] : []; } catch { return []; } });
	// Re-read only when the file is not the size this process left it, so a migration run
	// beside the server never makes two events share a number.
	const syncEvents = () => {
		const size = existsSync(eventsFile) ? statSync(eventsFile).size : 0;
		if (size === eventsSize) return;
		events = size ? parseLines(readFileSync(eventsFile, "utf8")) : [];
		eventsSize = size;
		known = new Set(events.map(eventKey));
		for (const e of events) if (e.o === origin) lastTick = Math.max(lastTick, Date.parse(e.at) || 0); // never stamp earlier than this machine already has
		ownCount = events.reduce((k, e) => (e.o === origin && e.k > k ? e.k : k), 0);
	};
	const lastN = () => { syncEvents(); return events.at(-1)?.n ?? 0; };
	/** @type {Set<(force?: boolean) => void>} */
	const waiters = new Set();
	/** Give events their numbers here, and wake whoever waits. */
	const number = (/** @type {Record<string, any>[]} */ list) => {
		let n = events.at(-1)?.n ?? 0;
		const added = list.map((e) => ({ n: ++n, ...e }));
		const text = added.map((e) => JSON.stringify(e) + "\n").join("");
		appendFileSync(eventsFile, text);
		eventsSize += Buffer.byteLength(text);
		events.push(...added);
		for (const e of added) known.add(eventKey(e));
		for (const wake of waiters) wake();
		return added;
	};
	/** @param {{ type: string, ref: string, by: string, [k: string]: unknown }[]} list */
	const emit = (list) => {
		if (!list.length) return [];
		syncEvents();
		const at = now();
		const mine = list.map(({ type, ref, by, ...rest }) => ({ o: origin, k: ++ownCount, at, type, ref, by, ...rest }));
		// The shared log first: an event in it that was not numbered here is picked up at the next
		// start (`absorb`). The other way round, no other machine would ever hear of it.
		mkdirSync(logDir, { recursive: true });
		appendFileSync(join(logDir, `${origin}.jsonl`), mine.map(({ o: _, ...e }) => JSON.stringify(e) + "\n").join(""));
		const added = number(mine);
		gitLater(added);
		return added;
	};
	/**
	 * Number, here, every event in the shared logs that this machine has not numbered yet: other
	 * machines' after a sync, its own after a crash. Each exactly once: an event is known by what
	 * it is, so merging the same log twice, or in another order, adds nothing.
	 */
	const absorb = () => {
		syncEvents();
		if (!existsSync(logDir)) return 0;
		/** @type {Record<string, any>[]} */
		const fresh = [];
		for (const file of readdirSync(logDir).filter((f) => f.endsWith(".jsonl")).sort()) {
			const o = file === "legacy.jsonl" ? "" : file.slice(0, -6);
			for (const { n, ...e } of parseLines(readFileSync(join(logDir, file), "utf8"))) {
				const event = { o, ...e, k: e.k ?? n };
				if (!known.has(eventKey(event))) fresh.push(event);
			}
		}
		fresh.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || (a.o < b.o ? -1 : a.o > b.o ? 1 : 0) || a.k - b.k);
		if (fresh.length) number(fresh);
		ownCount = events.reduce((k, e) => (e.o === origin && e.k > k ? e.k : k), 0);
		return fresh;
	};
	// A 5.0 board kept one numbered events.jsonl, in git. Its lines become the shared legacy log,
	// and this machine keeps its copy as its numbered log, so every agent's cursor still points at
	// the same event.
	const oldEvents = join(dir, "events.jsonl");
	if (existsSync(oldEvents)) {
		mkdirSync(logDir, { recursive: true });
		if (!existsSync(eventsFile)) copyFileSync(oldEvents, eventsFile);
		const legacy = join(logDir, "legacy.jsonl");
		writeAtomic(legacy, joinLog(existsSync(legacy) ? readFileSync(legacy, "utf8") : "", readFileSync(oldEvents, "utf8")));
		unlinkSync(oldEvents);
	}
	absorb();
	const eventsAfter = (/** @type {number} */ after) => { syncEvents(); return events.filter((e) => e.n > after); };
	/** Resolves when an event newer than `after` exists, or after `seconds`. */
	const waitFor = (/** @type {number} */ after, /** @type {number} */ seconds) =>
		new Promise((/** @type {(v: void) => void} */ done) => {
			if (lastN() > after || seconds <= 0) return done();
			const wake = (force = false) => { if (force || lastN() > after) finish(); };
			const finish = () => { clearTimeout(timer); waiters.delete(wake); done(); };
			const timer = setTimeout(finish, seconds * 1000);
			waiters.add(wake);
		});

	// --- git: the board's own repo ------------------------------------------------------------
	let gitOn = opts.git !== false;
	/** @type {Record<string, any>[]} */
	let pending = [];
	/** @type {ReturnType<typeof setTimeout> | null} */
	let timer = null;
	/** @type {Promise<unknown>} */
	let committing = Promise.resolve();
	const git = (/** @type {string[]} */ args, cwd = dir, /** @type {Record<string, unknown>} */ extra = {}) =>
		new Promise((/** @type {(out: string) => void} */ ok, fail) =>
			execFile("git", args, { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, ...extra }, (e, out) => (e ? fail(e) : ok(out))));
	// Always the board's repo, named explicitly: a cwd lookup could find the project's repo instead.
	const boardGit = (/** @type {string[]} */ args, /** @type {Record<string, unknown>} */ extra = {}) => git(["--git-dir", join(dir, ".git"), "--work-tree", dir, ...args], dir, extra);
	const AS_BOARD = ["-c", "user.name=Chat board", "-c", "user.email=chat-board@localhost"];
	/** Commit whatever the folder holds now. @returns {Promise<boolean>} whether there was anything */
	const commitAll = async (/** @type {string} */ message) => {
		await boardGit(["add", "-A"]);
		if (!(await boardGit(["status", "--porcelain"])).trim()) return false;
		await boardGit([...AS_BOARD, "commit", "-q", "--no-verify", "-m", message]);
		return true;
	};
	/** One git job at a time on this repo: the commits and the sync step never overlap. @template T @returns {Promise<T>} */
	const queue = (/** @type {() => Promise<T>} */ job) => {
		const run = committing.then(job);
		committing = run.catch(() => {});
		return run;
	};
	const gitFailed = (/** @type {unknown} */ e) => {
		// Another git process holds the repo for a moment (someone ran git in the folder). Nothing is lost:
		// the next commit takes everything that is in the folder by then.
		if (/\.lock\b/.test(String(/** @type {Error} */ (e)?.message ?? e))) return;
		if (!gitOn) return;
		gitOn = false;
		log(`chat board: git is not working here (${String(/** @type {Error} */ (e)?.message ?? e).split("\n")[0]}); the board keeps working without history.`);
	};
	const commitNow = () => {
		if (timer) clearTimeout(timer);
		timer = null;
		const batch = pending;
		pending = [];
		if (!gitOn || !batch.length || !existsSync(join(dir, ".git"))) return committing;
		const what = [...new Set(batch.map((e) => `${e.type} ${e.ref}`))];
		const message = what.length > 20 ? `${what.slice(0, 20).join("; ")}; and ${what.length - 20} more` : what.join("; ");
		committing = committing.then(() => commitAll(message)).catch(gitFailed).then(() => sync.soon()); // a change is pushed as soon as it is committed
		return committing;
	};
	const gitLater = (/** @type {Record<string, any>[]} */ added) => {
		if (!gitOn) return;
		pending.push(...added);
		if (timer) clearTimeout(timer);
		timer = setTimeout(commitNow, opts.commitDelay ?? 5000);
	};
	if (gitOn) {
		try {
			if (!existsSync(join(dir, ".git"))) await git(["init", "-q", dir]);
			const ignore = join(dir, ".gitignore");
			const had = existsSync(ignore) ? readFileSync(ignore, "utf8") : "";
			const missing = [".cursors.json", "*.tmp", ".local/"].filter((line) => !had.split("\n").includes(line));
			if (missing.length) writeFileSync(ignore, `${had}${had && !had.endsWith("\n") ? "\n" : ""}${missing.join("\n")}\n`);
		} catch (e) { gitFailed(e); }
	}
	if (opts.git !== false) {
		// The board must stay out of the project's branches: say so once if it is not ignored there.
		try {
			const real = realpathSync(dir);
			const top = (await git(["rev-parse", "--show-toplevel"], dirname(real))).trim();
			const ignored = await git(["check-ignore", "-q", real], top).then(() => true, (e) => (e.code === 1 ? false : true));
			if (!ignored) log(`chat board: ${relative(top, real)}/ is inside the project's git and not ignored. Add "${relative(top, real)}/" to .gitignore.`);
		} catch { /* not inside a project repo */ }
	}

	// --- writes -------------------------------------------------------------------------------
	/** What every item write returns. `was` is the state before, so a caller can tell a reopen. */
	/**
	 * When a card was added: its creation stamp (5.1 and later), else the event that posted it.
	 * Given with every card a reader gets, never stored, so an older card needs no migration.
	 */
	/** @type {Map<string, string>} */
	const posted = new Map();
	let postedUpTo = 0;
	const addedOf = (/** @type {string} */ slug, /** @type {Record<string, any>} */ it) => {
		if (it.made) return stampAt(it.made);
		syncEvents();
		if (postedUpTo > events.length) { posted.clear(); postedUpTo = 0; } // the log was read again from the start
		for (; postedUpTo < events.length; postedUpTo++) { const e = events[postedUpTo]; if (e.type === "card-added" && !posted.has(e.ref)) posted.set(e.ref, e.at); }
		return posted.get(refOf(slug, it.id)) ?? null;
	};
	const view = (/** @type {string} */ slug, /** @type {Record<string, any>} */ it, /** @type {string} */ was) => {
		const ref = refOf(slug, it.id);
		const { [DRAFT]: _, ...item } = it;
		return { ref, url: urlOf(ref), state: state(item), was, item: { ...item, added: addedOf(slug, it) } };
	};
	const itemOf = (/** @type {Record<string, any>} */ data, /** @type {string} */ id) => {
		const it = data.items.find((/** @type {Record<string, any>} */ x) => x.id === id);
		if (!it) throw new HttpError(404, "No such card.");
		return it;
	};
	const checkV = (/** @type {Record<string, any>} */ it, /** @type {unknown} */ v, required = false, shown = view("", it, "").item) => {
		if (v === undefined && !required) return;
		if (!Number.isInteger(v)) throw new HttpError(400, "v must be the card's version number.");
		if (v !== it.v) throw new HttpError(409, "This card changed since you read it.", { item: shown });
	};
	/**
	 * Read, change, save and log one round, one write at a time per file. `job` throws to leave
	 * the file as it was; the events it returns are logged only once the file is saved.
	 * @template T
	 * @param {string} slug
	 * @param {(data: Record<string, any>, events: { type: string, ref: string, by: string, [k: string]: unknown }[]) => T} job
	 */
	const mutate = (slug, job) =>
		serialised(slug, () => {
			const data = load(slug);
			/** @type {{ type: string, ref: string, by: string, [k: string]: unknown }[]} */
			const list = [];
			let dirty = false;
			const result = job(data, list, () => { dirty = true; });
			if (list.length || dirty) save(data);
			if (list.length) emit(list);
			return result;
		});
	// --- files ---------------------------------------------------------------------------------
	/** Where a file is: shared, or this machine's unsent one. null: not on this machine. */
	const fileAt = (/** @type {string} */ id) => (!FILE_ID.test(id) ? null : existsSync(join(filesDir, id)) ? join(filesDir, id) : existsSync(join(localFiles, id)) ? join(localFiles, id) : null);
	/**
	 * Keep a file. The page's go to `.local/files` (unsent, never synced: a pasted image the user then
	 * removes never reaches git); the agent's go straight to `files/`.
	 * @param {Buffer} bytes @param {string} name @param {"user" | "agent"} who
	 */
	const storeFile = (bytes, name, who) => {
		if (!bytes.length) throw new HttpError(400, "The file is empty.");
		if (bytes.length > MAX_FILE) throw new HttpError(413, `The file is larger than ${MAX_FILE / 1e6} MB.`);
		const ext = sniff(bytes, name, who === "user");
		if (!ext) throw new HttpError(415, who === "user" ? "Only PNG, JPEG, GIF and WebP images can be added." : "Only PNG, JPEG, GIF and WebP images, PDF, and UTF-8 .txt, .md and .csv files can be attached.");
		const id = `${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}.${ext}`;
		if (!fileAt(id)) {
			const into = who === "user" ? localFiles : filesDir;
			mkdirSync(into, { recursive: true });
			writeAtomic(join(into, id), bytes);
		}
		return { id, name: fileName(name), type: FILE_TYPES[ext], size: bytes.length };
	};
	/** A message's or a card's files, checked: each one must be on this machine. Names are the sender's, cleaned. */
	const filesOf = (/** @type {unknown} */ v) => {
		if (v == null) return [];
		if (!Array.isArray(v) || v.length > 10) throw new HttpError(400, "files must be a list of up to 10 files.");
		return v.map((/** @type {any} */ f) => {
			const id = typeof f === "string" ? f : f?.id;
			const at = typeof id === "string" ? fileAt(id) : null;
			if (!at) throw new HttpError(400, `No file ${String(id)} on this board. Upload it first.`);
			return { id, name: fileName(f?.name ?? `file.${id.split(".")[1]}`), type: FILE_TYPES[id.split(".")[1]], size: statSync(at).size }; // the hash is no name for a person
		});
	};
	/** On Send, an unsent file joins the shared ones, so it syncs with the message that holds it. */
	const publish = (/** @type {{ id: string }[]} */ files) => {
		for (const { id } of files) {
			const from = join(localFiles, id);
			if (!existsSync(from)) continue;
			mkdirSync(filesDir, { recursive: true });
			if (!existsSync(join(filesDir, id))) copyFileSync(from, join(filesDir, id));
			unlinkSync(from);
		}
	};
	/** The bytes of a file another machine sent, if they are what their name says. */
	const takeFile = (/** @type {string} */ id, /** @type {Buffer} */ bytes) => {
		if (!FILE_ID.test(id) || existsSync(join(filesDir, id))) return;
		if (`${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}.${id.split(".")[1]}` !== id) { log(`chat board sync: the file ${id} from the remote does not match its name, so it was not taken in.`); return; }
		mkdirSync(filesDir, { recursive: true });
		writeAtomic(join(filesDir, id), bytes);
	};

	const keysOnly = (/** @type {Record<string, unknown>} */ body, /** @type {string[]} */ allowed, /** @type {string[]} */ theirs, /** @type {string} */ role) => {
		for (const k of Object.keys(body)) {
			if (theirs.includes(k)) throw new HttpError(403, `${k} is not the ${role}'s to set.`);
			if (!allowed.includes(k)) throw new HttpError(400, `${k} cannot be set here.`);
		}
	};
	const text = (/** @type {unknown} */ v, /** @type {string} */ name) => {
		if (!nonBlank(v)) throw new HttpError(400, `${name} must be text that is not blank.`);
		if (/** @type {string} */ (v).length > MAX_TEXT) throw new HttpError(413, `${name} is longer than ${MAX_TEXT} characters.`);
		return /** @type {string} */ (v);
	};
	const fresh = (/** @type {Record<string, any>} */ card) => {
		/** @type {Record<string, any>} */
		const it = { id: card.id, kind: card.kind ?? "words" };
		for (const k of AGENT_FIELDS) if (card[k] != null && k !== "kind") it[k] = card[k];
		if (it.files) it.files = filesOf(it.files);
		return { ...it, v: 1, av: avOf(it), made: tick(), agentSeen: {}, thread: [] };
	};
	const refuseCards = (/** @type {unknown} */ items, /** @type {string[]} */ taken) => {
		const problems = checkCards(items, taken);
		if (problems.length) throw new HttpError(400, "Some cards are not valid; nothing was written.", { problems });
	};
	/** A message as the thread holds it: when, and on which machine. Always after the one before it, whatever the clocks say. */
	const say = (/** @type {Record<string, any>} */ it, /** @type {string} */ from, /** @type {string} */ words, /** @type {string} */ at, extra = {}) => {
		const m = { n: it.thread.length + 1, from, at, o: origin, text: words, ...extra };
		it.thread.push(m);
		return { n: m.n, mid: `${at}~${origin}` };
	};
	const nextAt = (/** @type {Record<string, any>} */ it) => now(it.thread.at(-1)?.at);
	/** The agent has now seen everything on the card. Only ever grows, so two machines' agents add up. */
	const agentSaw = (/** @type {Record<string, any>} */ it) => { it.agentSeen = joinSeen(it.agentSeen, frontier(it)); };
	const roundFields = (/** @type {Record<string, unknown>} */ body, /** @type {boolean} */ creating) => {
		if (creating ? !nonBlank(body.round) : body.round !== undefined && !nonBlank(body.round)) throw new HttpError(400, "round must be a title that is not blank.");
		for (const k of ["intro", "status"]) if (body[k] != null && !isText(body[k])) throw new HttpError(400, `${k} must be text.`);
	};

	/** @param {Record<string, any>} body @param {string} by */
	const createRound = (body, by) =>
		serialised("\0slugs", () => {
			keysOnly(body, ["round", "intro", "status", "items"], [], "agent");
			roundFields(body, true);
			refuseCards(body.items ?? [], []);
			// While this board syncs, a round's name carries its machine, so two machines can never
			// give one name to two rounds.
			const dated = slugify(String(body.round), todayISO());
			const base = sync.on() ? `${dated.slice(0, 55).replace(/-+$/, "")}-${origin}` : dated;
			let slug = base;
			for (let i = 2; existsSync(pathOf(slug)) || existsSync(pathOf(slug, true)); i++) slug = `${base.slice(0, 56).replace(/-+$/, "")}-${i}`;
			const items = (/** @type {Record<string, any>[]} */ (body.items ?? [])).map(fresh);
			const data = { schema: SCHEMA, slug, round: body.round, created: now(), intro: body.intro ?? undefined, status: body.status ?? undefined, items };
			save(data);
			emit([{ type: "round-created", ref: slug, by }, ...items.map((it) => ({ type: "card-added", ref: refOf(slug, it.id), by }))]);
			return { slug, url: urlOf(slug), refs: items.map((it) => refOf(slug, it.id)), urls: items.map((it) => urlOf(refOf(slug, it.id))), items: items.map((it) => view(slug, it, "new")) };
		});

	/** @param {string} slug @param {Record<string, any>} body @param {string} by */
	const addCards = (slug, body, by) =>
		mutate(slug, (data, list) => {
			keysOnly(body, ["items"], [], "agent");
			refuseCards(body.items, data.items.flatMap((/** @type {Record<string, any>} */ it) => [it.id, ...(it.was ? [it.was] : [])]));
			const items = /** @type {Record<string, any>[]} */ (body.items).map(fresh);
			data.items.push(...items);
			list.push(...items.map((it) => ({ type: "card-added", ref: refOf(slug, it.id), by })));
			return { refs: items.map((it) => refOf(slug, it.id)), urls: items.map((it) => urlOf(refOf(slug, it.id))), items: items.map((it) => view(slug, it, "new")) };
		});

	/** @param {string} slug @param {Record<string, any>} body @param {string} by */
	const patchRound = (slug, body, by) =>
		mutate(slug, (data, list) => {
			keysOnly(body, ["round", "intro", "status"], [], "agent");
			roundFields(body, false);
			const fields = Object.keys(body).filter((k) => (body[k] ?? undefined) !== data[k]);
			for (const k of fields) { data[k] = body[k] ?? undefined; touch(data, k); }
			if (fields.length) list.push({ type: "round-updated", ref: slug, by, fields });
			const { items, ...round } = data;
			return { ...round, url: urlOf(slug) };
		});

	/** @param {string} slug @param {string} id @param {Record<string, any>} body @param {string} by */
	const patchCard = (slug, id, body, by) =>
		mutate(slug, (data, list) => {
			keysOnly(body, [...AGENT_FIELDS, "v"], [...USER_FIELDS, ...STAMPS, "thread", "id", "from", DRAFT], "agent");
			const it = itemOf(data, id);
			checkV(it, body.v);
			const was = state(it);
			/** @type {Record<string, any>} */
			const next = { id: it.id };
			for (const k of AGENT_FIELDS) {
				const v = k in body ? body[k] : it[k];
				if (v != null) next[k] = v;
			}
			const problems = checkCards([next], [], { added: false, touched: Object.keys(body) });
			if (problems.length) throw new HttpError(400, problems[0].errors.join(" "), { problems });
			if ("files" in body && next.files) next.files = filesOf(next.files);
			const same = (/** @type {string} */ k) => JSON.stringify(next[k]) === JSON.stringify(it[k]);
			const fields = AGENT_FIELDS.filter((k) => !same(k));
			if (!fields.length) return view(slug, it, was);
			for (const k of fields) { if (next[k] === undefined) delete it[k]; else it[k] = next[k]; touch(it, k); }
			it.v += 1;
			it.av = avOf(it); // changes exactly when something the user reads did
			list.push({ type: "card-updated", ref: refOf(slug, id), by, fields });
			return view(slug, it, was);
		});

	/** @param {string} slug @param {string} id @param {Record<string, any>} body @param {string} by */
	const addMessage = (slug, id, body, by) =>
		mutate(slug, (data, list, dirty) => {
			const agent = by !== "user";
			keysOnly(body, agent ? ["text", "needsYou", "files"] : ["text", "files"], ["from", "n", "at", ...(agent ? [] : ["needsYou"])], agent ? "agent" : "user");
			const files = filesOf(body.files);
			// A message may be only a picture: the words can then be blank.
			const words = files.length && (body.text == null || body.text === "") ? "" : text(body.text, "text");
			if (body.needsYou != null && typeof body.needsYou !== "boolean") throw new HttpError(400, "needsYou must be true or false.");
			if (agent && files.some((f) => !existsSync(join(filesDir, f.id)))) throw new HttpError(400, "An agent attaches files it uploaded itself.");
			const it = itemOf(data, id);
			if (!agent) { const was = state(effective(slug, it)); addDraft(slug, it, { op: "message", text: words, ...(files.length ? { files } : {}) }); dirty(); return pageView(slug, it, was); }
			const was = state(it);
			const { n, mid } = say(it, by, words, nextAt(it), { ...(body.needsYou ? { needsYou: true } : {}), ...(files.length ? { files } : {}) });
			agentSaw(it);
			it.v += 1;
			list.push({ type: "message", ref: refOf(slug, id), by, msg: n, mid, needsYou: !!body.needsYou });
			return view(slug, it, was);
		});

	/** @param {string} slug @param {string} id @param {Record<string, any>} body @param {string} by */
	const close = (slug, id, body, by) =>
		mutate(slug, (data, list) => {
			keysOnly(body, ["result", "v"], [], "agent");
			const it = itemOf(data, id);
			checkV(it, body.v);
			const was = state(it);
			it.result = text(body.result, "result");
			touch(it, "result");
			it.closedSeen = frontier(it);
			it.v += 1;
			list.push({ type: "closed", ref: refOf(slug, id), by });
			return view(slug, it, was);
		});

	/** @param {string} slug @param {string} id @param {Record<string, any>} body @param {string} by */
	const reopen = (slug, id, body, by) =>
		mutate(slug, (data, list) => {
			keysOnly(body, ["why", "v"], [], "agent");
			const it = itemOf(data, id);
			checkV(it, body.v);
			const was = state(it);
			const why = text(body.why, "why");
			delete it.result;
			delete it.closedSeen;
			touch(it, "result");
			const { n, mid } = say(it, by, why, nextAt(it), { needsYou: true });
			agentSaw(it);
			it.v += 1;
			const ref = refOf(slug, id);
			list.push({ type: "reopened", ref, by }, { type: "message", ref, by, msg: n, mid, needsYou: true });
			return view(slug, it, was);
		});

	// Acceptance is kept against the version the user saw: an agent edit after it shows as changed.
	const stamp = (/** @type {Record<string, any>} */ it, /** @type {string} */ at, av = it.av) => {
		if (isApproved(it)) Object.assign(it, { accepted: snapshot(it), acceptedAt: at, acceptedAv: av, acceptedSeen: frontier(it) });
		else for (const k of ["accepted", "acceptedAt", "acceptedAv", "acceptedSeen"]) delete it[k];
	};

	/**
	 * Apply one of the user's writes to a card: the checks and the changes, no saving. Used to
	 * check a draft, to show it, and to send it, so all three always agree.
	 * @param {string} slug @param {Record<string, any>} it @param {Record<string, any>} body
	 * @param {{ type: string, ref: string, by: string, [k: string]: unknown }[]} list @param {string} at @param {number} av the version the user saw
	 */
	const applyUser = (slug, it, body, list, at, av) => {
		const ref = refOf(slug, it.id);
		const keys = USER_FIELDS.filter((k) => k in body);
		if (!keys.length) throw new HttpError(400, "Nothing to change.");
		if ("ok" in body && typeof body.ok !== "boolean") throw new HttpError(400, "ok must be true or false.");
		if ("yours" in body) {
			if (it.kind !== "words") throw new HttpError(400, "yours is for words cards.");
			if (!isText(body.yours) || body.yours.length > MAX_TEXT) throw new HttpError(400, "yours must be text.");
		}
		if ("choice" in body) {
			if (it.kind !== "decision") throw new HttpError(400, "choice is for decision cards.");
			if (body.choice !== null && !(it.options ?? []).some((/** @type {{ id: string }} */ o) => o.id === body.choice)) throw new HttpError(400, "choice must be one of the card's option ids, or null.");
		}
		if (body.later != null) {
			const l = body.later;
			const ok = typeof l === "object" && !Array.isArray(l) && Object.keys(l).every((k) => k === "until" || k === "reason")
				&& (l.until == null || (isText(l.until) && DAY.test(l.until))) && (l.reason == null || (isText(l.reason) && l.reason.length <= 2000));
			if (!ok) throw new HttpError(400, "later must be { until?: YYYY-MM-DD, reason?: text }, or null.");
		}
		if ("keep" in body) {
			if (body.keep !== true && body.keep !== false && body.keep !== null) throw new HttpError(400, "keep must be true, false or null.");
			if (body.keep && (it.kind !== "words" || !nonBlank(it.current))) throw new HttpError(400, "Keep as it is is for words cards that show today's wording.");
			if (body.keep && (body.ok === true || nonBlank(body.yours))) throw new HttpError(400, "Keep, Accept and your own wording are three different answers. Send one.");
		}
		if (body.doIt != null && (it.kind !== "action" || !(body.doIt === true || (typeof body.doIt === "object" && !Object.keys(body.doIt).length)))) throw new HttpError(400, "doIt is true or null, on an action card.");
		const set = (/** @type {string} */ k, /** @type {unknown} */ v) => { if (v == null || v === "") delete it[k]; else it[k] = v; };
		if ("ok" in body) { set("ok", body.ok || undefined); list.push({ type: body.ok ? "accept" : "unaccept", ref, by: "user" }); }
		if ("yours" in body) { set("yours", body.yours); list.push({ type: "yours", ref, by: "user" }); }
		if ("choice" in body) { set("choice", body.choice); list.push({ type: "choose", ref, by: "user", choice: body.choice ?? null }); }
		if ("later" in body) {
			set("later", body.later == null ? null : { at, ...(body.later.until ? { until: body.later.until } : {}), ...(nonBlank(body.later.reason) ? { reason: body.later.reason } : {}) });
			list.push({ type: "later", ref, by: "user", cleared: body.later == null });
		}
		if ("doIt" in body) { set("doIt", body.doIt == null ? null : { at }); list.push({ type: "do-it", ref, by: "user", cleared: body.doIt == null }); }
		// Keep, Accept and their own wording are one answer between three: setting one clears the others.
		if (body.keep === true) { delete it.ok; delete it.yours; }
		else if (body.ok === true || nonBlank(body.yours)) delete it.keep;
		if ("keep" in body) { set("keep", body.keep || undefined); list.push({ type: "keep", ref, by: "user", cleared: !body.keep }); }
		// One stamp for the whole answer: a merge takes the later answer whole, never half of each.
		if ("ok" in body || "yours" in body || "choice" in body || "keep" in body) touch(it, "answer");
		if ("later" in body) touch(it, "later");
		if ("doIt" in body) touch(it, "doIt");
		if (body.ok === true || "yours" in body || "keep" in body || ("choice" in body && isApproved(it)) || !isApproved(it)) stamp(it, at, av);
		it.changedAt = at;
	};
	/** @param {string} slug @param {Record<string, any>} it @param {string} words @param {any[]} list @param {string} at */
	const applyMessage = (slug, it, words, list, at, files = []) => {
		const { n, mid } = say(it, "user", words, at, files.length ? { files } : {});
		it.changedAt = at;
		list.push({ type: "message", ref: refOf(slug, it.id), by: "user", msg: n, mid });
		return n;
	};
	/** Replay a card's draft. `send` = for real; otherwise a copy, with unsent messages marked. */
	const replay = (/** @type {string} */ slug, /** @type {Record<string, any>} */ it, /** @type {any[]} */ list, send = false) => {
		for (const op of it[DRAFT] ?? []) {
			const at = send ? nextAt(it) : op.at;
			try {
				if (op.op === "message") {
					if (send) publish(op.files ?? []);
					const n = applyMessage(slug, it, op.text, list, at, op.files ?? []);
					if (!send) Object.assign(it.thread[n - 1], { unsent: true, d: op.d });
				}
				else applyUser(slug, it, op.body, list, at, op.av);
			} catch (e) { if (!(e instanceof HttpError)) throw e; } // the agent changed the card since: that write no longer applies
		}
		delete it[DRAFT];
		return it;
	};
	/** The card as the user sees it: what was sent, plus their draft on top, and which parts are unsent. */
	const effective = (/** @type {string} */ slug, /** @type {Record<string, any>} */ it) => {
		const ops = it[DRAFT] ?? [];
		if (!ops.length) { const { [DRAFT]: _, ...rest } = it; return { ...rest, added: addedOf(slug, it) }; }
		const eff = replay(slug, structuredClone(it), []);
		eff.unsent = { changes: ops.filter((o) => o.op === "patch").length, messages: ops.filter((o) => o.op === "message").length };
		eff.added = addedOf(slug, it);
		return eff;
	};
	const pageView = (/** @type {string} */ slug, /** @type {Record<string, any>} */ it, /** @type {string} */ was) => {
		const eff = effective(slug, it), ref = refOf(slug, it.id);
		return { ref, url: urlOf(ref), state: state(eff), was, item: eff };
	};
	// A draft that ends where the card already is (accept, then untick) is no draft.
	// state(x) is in the view because a second yes after the agent asks moves only acceptedN, which state reads.
	const USER_VIEW = (/** @type {Record<string, any>} */ x) => JSON.stringify([...USER_FIELDS.map((k) => x[k] ?? null), x.acceptedAv ?? null, x.thread.length, state(x)]); // re-accepting a changed card is a change
	/** Add one write to a card's draft, after checking it would apply. Nothing reaches the agent. */
	const addDraft = (/** @type {string} */ slug, /** @type {Record<string, any>} */ it, /** @type {Record<string, any>} */ op) => {
		const at = new Date(clock()).toISOString(); // the clock the stamps use: a sync compares the two
		const ops = [...(it[DRAFT] ?? [])];
		const d = Math.max(0, ...ops.map((o) => o.d)) + 1;
		const trial = structuredClone({ ...it, [DRAFT]: [] });
		for (const o of ops) replay(slug, Object.assign(trial, { [DRAFT]: [o] }), []);
		if (op.op === "message") applyMessage(slug, trial, op.text, [], at, op.files ?? []); else applyUser(slug, trial, op.body, [], at, it.av); // throws if it would not apply
		ops.push({ d, ...op, av: it.av, at });
		const net = replay(slug, structuredClone({ ...it, [DRAFT]: ops }), []);
		if (USER_VIEW(net) === USER_VIEW({ ...it, thread: it.thread })) delete it[DRAFT]; else it[DRAFT] = ops;
		it.v += 1;
	};

	/** The user's fields, saved as a draft until Send. `v` is required: a stale page is refused, never merged. */
	const patchUser = (/** @type {string} */ slug, /** @type {string} */ id, /** @type {Record<string, any>} */ body) =>
		mutate(slug, (data, _list, dirty) => {
			keysOnly(body, [...USER_FIELDS, "v"], [...AGENT_FIELDS, ...STAMPS, "thread", "id", "from", DRAFT], "user");
			const it = itemOf(data, id);
			checkV(it, body.v, true, effective(slug, it));
			const was = state(effective(slug, it));
			const { v: _v, ...fields } = body;
			addDraft(slug, it, { op: "patch", body: fields });
			dirty();
			return pageView(slug, it, was);
		});

	// Accept all and its undo are drafts too, judged on the card as the user sees it.
	const acceptAll = (/** @type {string} */ slug, /** @type {Record<string, any>} */ body) =>
		mutate(slug, (data, _list, dirty) => {
			keysOnly(body, ["items"], [], "user");
			const want = body.items;
			if (!Array.isArray(want) || !want.every((x) => x && isText(x.id) && Number.isInteger(x.v))) throw new HttpError(400, "items must be a list of { id, v }.");
			/** @type {string[]} */ const done = [];
			/** @type {string[]} */ const skipped = [];
			for (const { id, v } of want) {
				const it = data.items.find((/** @type {Record<string, any>} */ x) => x.id === id);
				// Actions and pick-one pairs need the user's own choice; a stale version means they have not seen it.
				if (!it || it.v !== v || it.kind === "action" || isPickOne(it) || state(effective(slug, it)) !== "open") { skipped.push(id); continue; }
				addDraft(slug, it, { op: "patch", body: { ok: true } });
				done.push(id);
			}
			if (done.length) dirty();
			return { done, skipped, items: done.map((id) => pageView(slug, itemOf(data, id), "open")) };
		});

	const unaccept = (/** @type {string} */ slug, /** @type {Record<string, any>} */ body) =>
		mutate(slug, (data, _list, dirty) => {
			keysOnly(body, ["ids"], [], "user");
			if (!Array.isArray(body.ids) || !body.ids.every(isText)) throw new HttpError(400, "ids must be a list.");
			/** @type {string[]} */ const done = [];
			/** @type {string[]} */ const skipped = [];
			for (const id of body.ids) {
				const it = data.items.find((/** @type {Record<string, any>} */ x) => x.id === id);
				if (!it || !effective(slug, it).ok) { skipped.push(id); continue; }
				addDraft(slug, it, { op: "patch", body: { ok: false } });
				done.push(id);
			}
			if (done.length) dirty();
			return { done, skipped, items: done.map((id) => pageView(slug, itemOf(data, id), "accepted")) };
		});

	/** Change or remove an unsent message. Blank text removes it. */
	const editDraft = (/** @type {string} */ slug, /** @type {string} */ id, /** @type {string} */ d, /** @type {Record<string, any>} */ body) =>
		mutate(slug, (data, _list, dirty) => {
			keysOnly(body, ["text", "remove"], [], "user");
			const it = itemOf(data, id);
			const was = state(effective(slug, it));
			const ops = it[DRAFT] ?? [];
			const op = ops.find((/** @type {any} */ o) => String(o.d) === d && o.op === "message");
			if (!op) throw new HttpError(404, "No such unsent message.");
			// Blank words take the message out, unless it holds a picture: then only the words go.
			if (body.remove === true || (!nonBlank(body.text) && !op.files?.length)) it[DRAFT] = ops.filter((/** @type {any} */ o) => o !== op);
			else op.text = nonBlank(body.text) ? text(body.text, "text") : "";
			if (!it[DRAFT].length) delete it[DRAFT];
			it.v += 1;
			dirty();
			return pageView(slug, it, was);
		});
	/** Drop everything unsent on a card. */
	const discard = (/** @type {string} */ slug, /** @type {string} */ id) =>
		mutate(slug, (data, _list, dirty) => {
			const it = itemOf(data, id);
			const was = state(effective(slug, it));
			if (it[DRAFT]) { delete it[DRAFT]; it.v += 1; dirty(); }
			return pageView(slug, it, was);
		});
	/** Hand drafts to the agent: one card (Send now) or the whole round (Send). One wake for all of it. */
	const sendDrafts = (/** @type {string} */ slug, /** @type {string | null} */ id) =>
		mutate(slug, (data, list) => {
			const cards = id ? [itemOf(data, id)] : data.items.filter((/** @type {any} */ it) => it[DRAFT]?.length);
			let sent = 0;
			for (const it of cards) {
				if (!it[DRAFT]?.length) continue;
				replay(slug, it, list, true);
				it.v += 1;
				sent += 1;
			}
			list.push({ type: "send", ref: id ? refOf(slug, id) : slug, by: "user", cards: sent });
			const send = list.at(-1);
			return { sent, send, items: cards.map((it) => view(slug, it, "")) };
		});

	/** Cards that keep the round from being done: anything that needs the user or the agent. */
	const openRefs = (/** @type {Record<string, any>} */ data) =>
		data.items.filter((/** @type {Record<string, any>} */ it) => it[DRAFT]?.length || ["needs-user", "needs-agent"].includes(bucket(state(it)))).map((/** @type {Record<string, any>} */ it) => refOf(data.slug, it.id));

	const archive = (/** @type {string} */ slug, /** @type {boolean} */ force, /** @type {string} */ by) =>
		serialised(slug, () => {
			const data = load(slug);
			const open = openRefs(data);
			const unsent = data.items.filter((/** @type {any} */ it) => it[DRAFT]?.length).map((/** @type {any} */ it) => refOf(slug, it.id));
			// Not even forced: an archived round can't be sent, so the user's drafts would be stranded.
			if (unsent.length) throw new HttpError(409, `${unsent.length} card(s) hold the user's unsent work. They must press Send first.`, { open: unsent });
			if (open.length && !force) throw new HttpError(409, `${open.length} card(s) still need the user or the agent.`, { open });
			if (existsSync(pathOf(slug, true))) throw new HttpError(409, "An archived round already has this name.");
			data.archivedAt = now();
			touch(data, "archived");
			data.archivedSeen = roundSeen(data); // the archive covers what was here now, nothing written elsewhere since
			save(data, true);
			unlinkSync(pathOf(slug));
			emit([{ type: "archived", ref: slug, by, ...(open.length ? { forced: open.length } : {}) }]);
			return { slug, archivedAt: data.archivedAt, of: data.items.length, open };
		});

	const restore = (/** @type {string} */ slug, /** @type {string} */ by) =>
		serialised(slug, () => {
			const data = load(slug, true);
			if (existsSync(pathOf(slug))) throw new HttpError(409, "An open round already has this name.");
			delete data.archivedAt;
			delete data.archivedSeen;
			touch(data, "archived");
			save(data);
			unlinkSync(pathOf(slug, true));
			emit([{ type: "restored", ref: slug, by }]);
			return { slug, url: urlOf(slug), of: data.items.length };
		});

	const signal = (/** @type {string} */ slug) => sendDrafts(slug, null);

	// --- reads --------------------------------------------------------------------------------
	const readable = (/** @type {boolean} */ archived) =>
		slugs(archived).flatMap((slug) => { try { return [load(slug, archived)]; } catch { return []; } });
	/** Newest first, by the date each round was created. */
	/** A round for a reader. Only the page (`drafts`) sees the user's unsent work; everyone else sees what was sent. */
	/**
	 * When a card was added: its creation stamp (5.1 and later), else the event that posted it, else
	 * the round's own date. Shown on every card; never stored, so an older card needs no migration.
	 */
	const readRound = (/** @type {string} */ slug, archived = false, drafts = false) => {
		const data = load(slug, archived);
		return { ...data, items: data.items.map((/** @type {Record<string, any>} */ it) => {
			const out = drafts ? effective(slug, it) : view(slug, it, "").item;
			return out.added ? out : { ...out, added: data.created ?? null };
		}) };
	};
	const listRounds = (archived = false, drafts = false) => {
		const today = todayISO();
		return readable(archived)
			.map((data) => {
				const unsent = data.items.filter((/** @type {any} */ it) => it[DRAFT]?.length).length;
				const seen = drafts ? { ...data, items: data.items.map((/** @type {any} */ it) => effective(data.slug, it)) } : data;
				return { ...summarise(data.slug, seen, today), unsent, created: data.created, ...(archived ? { archivedAt: data.archivedAt ?? null } : {}) };
			})
			.sort((a, b) => String(archived ? b.archivedAt : b.created).localeCompare(String(archived ? a.archivedAt : a.created)) || b.slug.localeCompare(a.slug, undefined, { numeric: true })); // same instant: a clash's -2 is the newer one
	};

	/** Who finished a card and when: the user's accept, the agent's close, or the agent who posted an FYI note. */
	const doneBy = (/** @type {string} */ ref, /** @type {Record<string, any>} */ it, /** @type {string} */ s) => {
		if (s === "accepted") return { by: "user", at: it.acceptedAt ?? it.changedAt ?? null };
		syncEvents();
		const type = s === "closed" ? "closed" : "card-added";
		const e = events.findLast((x) => x.ref === ref && x.type === type);
		return { by: e?.by ?? null, at: e?.at ?? null };
	};
	/**
	 * The text the user approved, from the snapshot taken when they did: an agent edit after it, or
	 * a close, must not change what they said yes to. Never approved → null, never the proposal.
	 */
	const approvedText = (/** @type {Record<string, any>} */ it, /** @type {string} */ answer) => {
		if (it.kind !== "words" && it.kind !== "decision") return finalText(it);
		if (answer === "none") return null;
		if (it.kind === "decision") {
			const id = answer === "accepted" && typeof it.accepted === "string" && it.accepted ? it.accepted : it.choice;
			return (it.options ?? []).find((/** @type {{ id: string }} */ o) => o.id === id)?.label ?? finalText(it);
		}
		return typeof it.accepted === "string" ? it.accepted : finalText(it);
	};
	const acceptedList = (/** @type {string} */ slug, archived = false) => {
		const data = load(slug, archived);
		const today = todayISO();
		return data.items.flatMap((/** @type {Record<string, any>} */ it) => {
			const s = state(it, today);
			if (bucket(s) !== "done") return [];
			const ref = refOf(slug, it.id), answer = answerOf(it);
			return [{ ref, url: urlOf(ref), title: titleOf(it), source: sourceOf(it), kind: it.kind, state: s, answer, text: approvedText(it, answer), ...doneBy(ref, it, s), ...(it.result ? { result: it.result } : {}) }];
		});
	};

	const readCursors = () => { try { return JSON.parse(readFileSync(cursorsFile, "utf8")); } catch { return {}; } };

	/**
	 * What needs agent `name` now: cards in needs-agent with anything new from someone else since
	 * this reader last looked (`all` lists every such card), each with only its new messages.
	 * Advances the reader's cursor unless `peek`.
	 * @param {string} name @param {{ round?: string, peek?: boolean, all?: boolean }} o
	 */
	const inbox = (name, o = {}) =>
		serialised("\0cursors", () => {
			if (o.round) fileOf(o.round);
			const key = o.round ? `${name}@${o.round}` : name;
			const cursors = readCursors();
			const since = Number(cursors[key]?.at ?? 0);
			const self = `agent:${name}`;
			// "Me" is this name on this machine: an agent of the same name on another machine is someone else.
			const mine = (/** @type {string} */ by, /** @type {string | undefined} */ o) => by === self && (o ?? origin) === origin;
			syncEvents();
			const last = events.at(-1)?.n ?? 0;
			const newer = events.filter((e) => e.n > since && !mine(e.by, e.o));
			const today = todayISO();
			/** @type {Record<string, any>[]} */
			const cards = [];
			const counts = { needsYou: 0, waitingOnUser: 0, done: 0, later: 0 };
			for (const data of o.round ? [load(o.round)] : readable(false)) {
				const roundIsNew = since === 0 || newer.some((e) => e.ref === data.slug && e.type === "round-created");
				for (const it of data.items) {
					const b = bucket(state(it, today));
					counts[b === "needs-agent" ? "needsYou" : b === "needs-user" ? "waitingOnUser" : b === "parked" ? "later" : "done"] += 1;
					if (b !== "needs-agent") continue;
					const ref = refOf(data.slug, it.id);
					const here = newer.filter((e) => e.ref === ref);
					const isNew = roundIsNew || here.some((e) => e.type === "card-added");
					if (!o.all && !isNew && !here.length) continue;
					// A message is known by when and where it was written: its place in the thread moves when another machine's messages arrive.
					const msgs = new Set(here.filter((e) => e.type === "message" || e.type === "sync-note").map((e) => e.mid ?? e.msg));
					const lastUser = events.findLast((e) => e.ref === ref && e.by === "user" && e.type !== "send"); // Send is the hand-over, not the move
					const lastUserMsg = it.thread.findLast((/** @type {Record<string, any>} */ m) => m.from === "user");
					cards.push({
						ref, url: urlOf(ref), kind: it.kind, title: it.title ?? null, where: it.where ?? null, due: it.due ?? null, state: state(it, today), v: it.v,
						user: lastUser ? { type: lastUser.type, at: lastUser.at } : lastUserMsg ? { type: "message", at: lastUserMsg.at } : null,
						messages: it.thread.filter((/** @type {Record<string, any>} */ m) => !mine(m.from, m.o) && (isNew || msgs.has(m.o ? `${m.at}~${m.o}` : m.n))),
						...(it.kind === "decision" && it.choice ? { picked: chosen(it)?.label ?? it.choice } : {}),
						...(it.doIt ? { doIt: it.doIt } : {}),
					});
				}
			}
			if (!o.peek) {
				cursors[key] = { at: last, readAt: new Date().toISOString() };
				writeAtomic(cursorsFile, JSON.stringify(cursors, null, "\t") + "\n");
			}
			// What a sync had to settle between two machines, wherever the card now stands.
			const notes = newer.filter((e) => e.type === "sync-note" && (!o.round || e.ref.startsWith(`${o.round}/`))).map((e) => ({ ref: e.ref, part: e.part, at: e.at }));
			return { cards, counts, since, last, notes, sync: sync.status() };
		});

	// --- another machine's copy ---------------------------------------------------------------
	const readText = (/** @type {string} */ file) => (existsSync(file) ? readFileSync(file, "utf8") : null);
	/** The stamped parts a user write touches: an Accept is part of the answer, Later its own part. */
	const partsOf = (/** @type {Record<string, any>} */ body) => Object.keys(CARD_PARTS).filter((part) => CARD_PARTS[part].some((k) => k in body));
	const sameCard = (/** @type {Record<string, any>} */ it) => `${it.was ?? it.id}|${it.made ?? ""}`;

	/**
	 * One round from this machine's copy and the remote's. Returns how many notes it had to write.
	 * @param {string} slug @param {Map<string, string | null>} theirs @param {Map<string, string | null>} base @param {boolean} diverged
	 * @param {{ type: string, ref: string, by: string, [k: string]: unknown }[]} list
	 * @param {string[]} changed the cards this merge changed here, by reference
	 */
	/** Unsent answers here that a sync dropped in this pass, because a later one came from elsewhere. */
	let replaced = { count: 0 };
	const mergeRound = (slug, theirs, base, diverged, list, changed) => {
		const places = [`${slug}.json`, `archive/${slug}.json`];
		const read = (/** @type {string} */ text) => {
			let raw;
			try { raw = parseRound(text); } catch (e) { throw e instanceof HttpError ? e : new HttpError(409, `The remote's copy of the round ${slug} cannot be read, so nothing of it was taken in. Look at that file on the remote.`); }
			return { ...raw, slug, round: raw.round ?? slug, items: (Array.isArray(raw.items) ? raw.items : []).map(normalise) };
		};
		const texts = (/** @type {Map<string, string | null>} */ from) => places.map((p) => from.get(p)).filter((t) => t != null).map((t) => read(/** @type {string} */ (t)));
		const their = texts(theirs);
		if (!their.length) return 0; // they do not have this round: nothing to take in
		const mine = [false, true].filter((archived) => existsSync(pathOf(slug, archived))).map((archived) => load(slug, archived));
		const was = texts(base)[0] ?? null;
		const find = (/** @type {Record<string, any>[]} */ rounds, /** @type {Record<string, any>} */ it) => rounds.flatMap((r) => r.items).find((x) => sameCard(x) === sameCard(it)) ?? null;

		// Parts written before stamps existed: keep the copy that changed since the last common state.
		const bridged = (/** @type {Record<string, any>} */ theirRound) => {
			const local = mine[0];
			if (!local) return theirRound;
			const [, head] = preferChanged(was, local, theirRound, ROUND_PARTS);
			return { ...head, items: theirRound.items.map((/** @type {Record<string, any>} */ it) => { const a = find(mine, it); return a ? preferChanged(was && find([was], it), a, it)[1] : it; }) };
		};
		const theirBridged = their.map(bridged);
		const mineBridged = mine.map((r) => {
			const other = their[0];
			const [head] = preferChanged(was, r, other, ROUND_PARTS);
			return { ...head, items: r.items.map((/** @type {Record<string, any>} */ it) => { const b = find(their, it); return b ? preferChanged(was && find([was], it), it, b)[0] : it; }) };
		});
		let joined = [...mineBridged, ...theirBridged].reduce((acc, r) => joinRound(acc, r), canonical(mineBridged[0] ?? theirBridged[0]));

		// Both machines wrote the same part, differently, without seeing each other: the earlier
		// write goes into the thread, so the later one never replaces it silently.
		let notes = 0;
		if (diverged && mine.length) {
			for (const it of joined.items) {
				const a = find(mine, it), b = find(their, it);
				if (!a || !b) continue;
				for (const c of contested(was && find([was], it), a, b)) {
					const note = noteFor(c);
					if (it.thread.some((/** @type {Record<string, any>} */ m) => m.from === "sync" && m.text === note.text)) continue; // a sync that died after writing it
					const { n, mid } = say(it, "sync", note.text, nextAt(it), note.needsYou ? { needsYou: true } : {});
					list.push({ type: "sync-note", ref: refOf(slug, it.id), by: "sync", part: c.part, msg: n, mid, needsYou: note.needsYou });
					notes += 1;
				}
			}
			if (notes) joined = canonical(joined);
		}

		// An answer clicked here and never sent, that a later answer sent from another machine has
		// overtaken, is dropped: the user settled that card elsewhere. "Later" is the rule two sent
		// answers already follow. An unsent message is never dropped: it adds and replaces nothing.
		let overtaken = 0;
		for (const r of mine) for (const it of r.items) {
			const now = it[DRAFT]?.length ? find([joined], it) : null;
			if (!now) continue;
			const left = it[DRAFT].filter((/** @type {Record<string, any>} */ op) => op.op !== "patch" || !partsOf(op.body).some((part) => {
				const s = stampOf(now, part);
				return s && s !== stampOf(it, part) && stampBy(s) !== origin && stampAt(s) > op.at;
			}));
			overtaken += it[DRAFT].length - left.length;
			if (left.length) it[DRAFT] = left; else delete it[DRAFT];
		}
		replaced.count += overtaken;

		// An archive made elsewhere must not bury what the user has typed here and not sent: an archived
		// round cannot be sent. This machine restores it, as the user would have to, and says so.
		if (joined.archivedAt && mine.some((r) => r.items.some((/** @type {Record<string, any>} */ it) => it[DRAFT]?.length))) {
			const { archivedAt: _, archivedSeen: __, ...open } = joined;
			touch(open, "archived");
			joined = canonical(open);
			list.push({ type: "restored", ref: slug, by: "sync", unsent: true });
		}

		// Onto the disk, with this machine's lock numbers and drafts. A card the merge changed gets a
		// new lock number, so a page still showing the old card is refused and reloads.
		const before = new Map(mine.flatMap((r) => canonical(r).items.map((/** @type {Record<string, any>} */ it) => [sameCard(it), JSON.stringify(it)])));
		const own = new Map(mine.flatMap((r) => r.items.map((/** @type {Record<string, any>} */ it) => [sameCard(it), it])));
		const items = joined.items.map((/** @type {Record<string, any>} */ it) => {
			const had = own.get(sameCard(it));
			const same = before.get(sameCard(it)) === JSON.stringify(it);
			if (had && it.id !== had.id) list.push({ type: "card-renamed", ref: refOf(slug, it.id), by: "sync", was: refOf(slug, had.id) });
			if (!same) changed.push(refOf(slug, it.id));
			return { ...it, v: same ? had?.v ?? 1 : (had?.v ?? 0) + 1, ...(had?.[DRAFT]?.length ? { [DRAFT]: had[DRAFT] } : {}) };
		});
		const archived = !!joined.archivedAt;
		if (overtaken || readText(pathOf(slug, archived)) !== serialiseRound(joined)) save({ ...joined, items }, archived); // dropped drafts live in the local file
		if (existsSync(pathOf(slug, !archived))) unlinkSync(pathOf(slug, !archived));
		return notes;
	};

	/**
	 * Take in the remote's copy of the board (sync.mjs read it out of git; nothing here touches
	 * git or the network). ONE synchronous step: no request can land between reading a file and
	 * writing it, so a click on this machine is never lost to a merge and never waits for one.
	 * It may be run again with the same input, or die half way: every part of it is a join.
	 * @param {Map<string, string | null>} theirs the remote's text for every path where the two copies differ (null: not there)
	 * @param {Map<string, string | null>} base the same paths in the last state both copies had
	 * @param {{ diverged: boolean, common: boolean }} how `diverged`: both sides wrote since that state; `common`: there is such a state
	 */
	const mergeIn = (theirs, base, { diverged, common }) => {
		/** @type {{ type: string, ref: string, by: string, [k: string]: unknown }[]} */
		const list = [];
		/** @type {Set<string>} */
		const done = new Set();
		/** @type {string[]} */
		const changed = [];
		let notes = 0, olderWriter = false;
		replaced = { count: 0 };
		for (const path of theirs.keys()) {
			if (NOT_SHARED.test(path) || path.startsWith("files/")) continue; // files came in as bytes, in sync.mjs
			const round = ROUND_FILE.exec(path);
			if (round) {
				if (!done.has(round[2])) notes += mergeRound(round[2], theirs, base, diverged, list, changed);
				done.add(round[2]);
				continue;
			}
			const their = theirs.get(path) ?? null, file = join(dir, path), mine = readText(file), was = base.get(path) ?? null;
			if (path === "events.jsonl" || /^log\/[^/]+\.jsonl$/.test(path)) {
				if (their == null) continue;
				// A 5.0 board's one log. If the last common state had already moved it, a 5.0 server is still writing.
				if (path === "events.jsonl" && was == null && common) olderWriter = true;
				const target = path === "events.jsonl" ? join(logDir, "legacy.jsonl") : file;
				const have = readText(target) ?? "";
				// Lines in "my" log that I did not write: another folder carries this machine's id (a copy made by hand, or a restore). Take a new one.
				const mineLines = new Set(have.split("\n"));
				if (target === join(logDir, `${origin}.jsonl`) && their.split("\n").some((line) => line && !mineLines.has(line))) { newOrigin(); eventsSize = -1; }
				const all = joinLog(have, their);
				if (all !== have) { mkdirSync(logDir, { recursive: true }); writeAtomic(target, all); }
				continue;
			}
			if (path === ".gitignore") {
				// Sorted, so both machines write the same file whichever side each started from: two
				// orders of the same lines are two trees, and each machine would merge the other's for ever.
				const lines = [...new Set([...(mine ?? "").split("\n"), ...(their ?? "").split("\n")].filter(Boolean))].sort();
				if (lines.join("\n") + "\n" !== mine) writeAtomic(file, lines.join("\n") + "\n");
				continue;
			}
			// Any other file is not board data: the side that changed it since the common state wins;
			// if both did, the same one on every machine.
			const take = their === mine || their === was ? mine : mine === was ? their : [mine ?? "", their ?? ""].sort()[1] || null;
			if (take === mine) continue;
			if (take == null) unlinkSync(file);
			else { mkdirSync(dirname(file), { recursive: true }); writeAtomic(file, take); }
		}
		if (list.length) emit(list);
		const arrived = absorb();
		// A card that changed here with no event to say so (the machine that changed it died before
		// it logged the change) is announced all the same: an inbox must not depend on another
		// machine's log being whole. Numbered here only; it is not this machine's change to log.
		const told = new Set([...list, ...arrived].map((e) => e.ref));
		const silent = changed.filter((ref) => !told.has(ref));
		if (silent.length) number(silent.map((ref) => ({ o: "sync", k: 0, at: now(), type: "changed-elsewhere", ref, by: "sync" })));
		return { received: arrived.length + silent.length, notes, olderWriter, replaced: replaced.count };
	};

	const sync = openSync({
		git: boardGit, gitDir: join(dir, ".git"), queue, commit: commitAll, mergeIn, takeFile, as: AS_BOARD, stateFile: join(localDir, "sync.json"), log,
		// Read from the config file, so a board with no remote never starts a git process to find that out.
		enabled: () => { try { return gitOn && /^\[remote "origin"\]/m.test(readFileSync(join(dir, ".git", "config"), "utf8")); } catch { return false; } },
		machine: () => origin,
		ownEvents: () => { syncEvents(); return ownCount; },
		every: opts.syncEvery ?? 20_000,
		fault: opts.fault,
		// The page and a waiting agent hear of a change of state at once: their long polls return.
		changed: () => { for (const wake of [...waiters]) wake(true); },
	});

	const close_ = () => {
		sync.stop();
		for (const wake of [...waiters]) wake(true);
		return commitNow();
	};

	return {
		dir, storeFile, fileAt, takeFile, load, save, emit, serialised, listRounds, archivedCount: () => (existsSync(archiveDir) ? slugs(true).length : 0), readRound, acceptedList, eventsAfter, lastN, waitFor, inbox,
		createRound, addCards, patchRound, patchCard, addMessage, close, reopen,
		patchUser, acceptAll, unaccept, editDraft, discard, sendDrafts, archive, restore, signal,
		/** This copy's id, and the state of its sync with the remote (off when the board's repo has none). */
		machine: () => origin, syncStatus: () => sync.status(), syncSoon: () => sync.soon(true), syncNow: () => sync.run(),
		/** Commit whatever is waiting now, instead of after the quiet period. */
		flush: commitNow,
		/** Wake every long poll and commit what is waiting. */
		shutdown: close_,
	};
}

/** @returns {Promise<Record<string, any>>} */
const readBody = (/** @type {import("node:http").IncomingMessage} */ req) =>
	new Promise((ok, fail) => {
		/** @type {Buffer[]} */
		const chunks = [];
		let size = 0;
		req.on("data", (/** @type {Buffer} */ c) => {
			size += c.length;
			if (size > MAX_BODY) { fail(new HttpError(413, "Too large.")); req.destroy(); return; }
			chunks.push(c);
		});
		req.on("end", () => {
			try {
				const v = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
				if (v && typeof v === "object" && !Array.isArray(v)) ok(v);
				else fail(new HttpError(400, "Send a JSON object."));
			} catch { fail(new HttpError(400, "Send valid JSON.")); }
		});
		req.on("error", fail);
	});

/** A file upload: the bytes as they are, up to the file limit. @returns {Promise<Buffer>} */
const readBytes = (/** @type {import("node:http").IncomingMessage} */ req) =>
	new Promise((ok, fail) => {
		/** @type {Buffer[]} */
		const chunks = [];
		let size = 0;
		// Too large: read on and throw it away, so the answer says why instead of a cut connection.
		// Only a body far past the limit is cut off.
		if (Number(req.headers["content-length"] ?? 0) > 4 * MAX_FILE) { fail(new HttpError(413, `The file is larger than ${MAX_FILE / 1e6} MB.`)); req.destroy(); return; }
		req.on("data", (/** @type {Buffer} */ c) => {
			size += c.length;
			if (size > 4 * MAX_FILE) { req.destroy(); return; }
			if (size <= MAX_FILE) chunks.push(c);
		});
		req.on("end", () => (size > MAX_FILE ? fail(new HttpError(413, `The file is larger than ${MAX_FILE / 1e6} MB.`)) : ok(Buffer.concat(chunks))));
		req.on("error", fail);
	});

const send = (/** @type {import("node:http").ServerResponse} */ res, /** @type {number} */ status, /** @type {unknown} */ body, type = "application/json") => {
	res.writeHead(status, { "content-type": type + "; charset=utf-8", "cache-control": "no-store" });
	res.end(type === "application/json" ? JSON.stringify(body) : String(body));
};

const PLACEHOLDER = "<!doctype html><title>Chat board</title><p>The chat board page is not built yet.</p>\n";

/**
 * @param {{ dir?: string, port?: number, git?: boolean, log?: (line: string) => void, commitDelay?: number, machine?: string, syncEvery?: number, clock?: () => number, fault?: (step: "merged" | "committed") => void }} [opts]
 * @returns {Promise<{ server: import("node:http").Server, port: number, dir: string, board: Awaited<ReturnType<typeof openBoard>>, close: () => Promise<void> }>}
 */
export async function startServer(opts = {}) {
	let port = 0;
	const board = await openBoard({ ...opts, dir: opts.dir ?? defaultDir(), urlOf: (ref) => `http://127.0.0.1:${port}/#${ref}` });

	async function handle(/** @type {import("node:http").IncomingMessage} */ req, /** @type {import("node:http").ServerResponse} */ res) {
		// A page on another site must not reach this server, even through a rebound DNS name.
		const host = req.headers.host ?? "";
		if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) throw new HttpError(403, "Wrong host.");
		const url = new URL(req.url ?? "/", "http://x");
		const path = url.pathname;
		const q = url.searchParams;
		const write = req.method !== "GET" && req.method !== "HEAD";
		const origin = req.headers.origin;
		const agentHeader = req.headers["x-chat-board-agent"];
		let by = "";
		if (path.startsWith("/api/agent/")) {
			if (origin !== undefined || typeof agentHeader !== "string") throw new HttpError(403, "Agent endpoints take the x-chat-board-agent header and no Origin.");
			if (!AGENT_NAME.test(agentHeader)) throw new HttpError(400, "The agent name must be 1–40 letters, digits, . - or _.");
			by = `agent:${agentHeader}`;
		} else if (write) {
			if (origin !== `http://${host}` || agentHeader !== undefined) throw new HttpError(403, "Only the board page writes here.");
			by = "user";
		}
		// Uploads are the file's bytes, not JSON. The page's land in this machine's unsent files.
		if (req.method === "POST" && (path === "/api/files" || path === "/api/agent/files")) {
			if (String(req.headers["content-type"] ?? "") !== "application/octet-stream") throw new HttpError(415, "Send the file's bytes as application/octet-stream.");
			return send(res, 200, board.storeFile(await readBytes(req), q.get("name") ?? "file", by === "user" ? "user" : "agent"));
		}
		if (req.method === "GET" && path === "/api/agent/where") return send(res, 200, { dir: board.dir });
		if (write && !String(req.headers["content-type"] ?? "").startsWith("application/json")) throw new HttpError(415, "Send JSON.");
		const body = write ? await readBody(req) : {};
		const m = (/** @type {string} */ method, /** @type {RegExp} */ re) => (req.method === method ? path.match(re)?.slice(1).map(decodeURIComponent) ?? null : null);
		const archived = q.get("archived") === "1";
		/** @type {string[] | null} */
		let p;

		if (req.method === "GET" && path === "/") {
			const page = join(HERE, "page.html");
			return send(res, 200, existsSync(page) ? readFileSync(page, "utf8") : PLACEHOLDER, "text/html");
		}
		if (req.method === "GET" && path === "/core.mjs") return send(res, 200, readFileSync(join(HERE, "core.mjs"), "utf8"), "text/javascript");
		if ((p = m("GET", /^\/files\/([^/]+)$/))) {
			const at = board.fileAt(p[0]);
			if (!at) throw new HttpError(404, "No such file.");
			const ext = p[0].split(".")[1];
			// A file is data, never a page: no scripts, no sniffing, and text is shown as plain text.
			res.writeHead(200, {
				"content-type": FILE_TYPES[ext] + (FILE_TYPES[ext].startsWith("text/") ? "; charset=utf-8" : ""),
				"x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
				"cache-control": "private, max-age=31536000, immutable", // the name is the content's hash
			});
			return res.end(readFileSync(at));
		}
		const drafts = q.get("drafts") === "1";
		if (req.method === "GET" && path === "/api/rounds") return send(res, 200, board.listRounds(false, drafts));
		// ?count=1: how many, from the folder listing alone. The page asks this on every change; the
		// whole list opens every archived file, so it is read only when someone looks at the archive.
		if (req.method === "GET" && path === "/api/archive" && q.get("count") === "1") return send(res, 200, { count: board.archivedCount() });
		if (req.method === "GET" && path === "/api/archive") return send(res, 200, board.listRounds(true, drafts));
		if ((p = m("GET", /^\/api\/rounds\/([^/]+)$/))) return send(res, 200, board.readRound(p[0], archived, drafts));
		if ((p = m("GET", /^\/api\/rounds\/([^/]+)\/accepted$/))) return send(res, 200, board.acceptedList(p[0], archived));
		if (req.method === "GET" && path === "/api/sync") return send(res, 200, board.syncStatus());
		// The page asks when it opens or comes back into view. It never waits for the network: the answer is the state now.
		if (req.method === "POST" && path === "/api/sync") { board.syncSoon(); return send(res, 200, board.syncStatus()); }
		if (req.method === "POST" && path === "/api/agent/sync") return send(res, 200, await board.syncNow());
		if (req.method === "GET" && path === "/api/events") {
			const after = Number(q.get("after") ?? 0);
			const wait = Math.min(Math.max(Number(q.get("wait") ?? 0) || 0, 0), MAX_WAIT);
			if (!Number.isInteger(after) || after < 0) throw new HttpError(400, "after must be an event number.");
			await board.waitFor(after, wait);
			return send(res, 200, { events: board.eventsAfter(after), last: board.lastN() });
		}

		if ((p = m("PATCH", /^\/api\/rounds\/([^/]+)\/items\/([^/]+)$/))) return send(res, 200, await board.patchUser(p[0], p[1], body));
		if ((p = m("POST", /^\/api\/rounds\/([^/]+)\/items\/([^/]+)\/messages$/))) return send(res, 200, await board.addMessage(p[0], p[1], body, "user"));
		if ((p = m("PATCH", /^\/api\/rounds\/([^/]+)\/items\/([^/]+)\/draft\/([^/]+)$/))) return send(res, 200, await board.editDraft(p[0], p[1], p[2], body));
		if ((p = m("POST", /^\/api\/rounds\/([^/]+)\/items\/([^/]+)\/discard$/))) return send(res, 200, await board.discard(p[0], p[1]));
		if ((p = m("POST", /^\/api\/rounds\/([^/]+)\/items\/([^/]+)\/send$/))) return send(res, 200, await board.sendDrafts(p[0], p[1]));
		if ((p = m("POST", /^\/api\/rounds\/([^/]+)\/accept-all$/))) return send(res, 200, await board.acceptAll(p[0], body));
		if ((p = m("POST", /^\/api\/rounds\/([^/]+)\/unaccept$/))) return send(res, 200, await board.unaccept(p[0], body));
		if ((p = m("POST", /^\/api\/rounds\/([^/]+)\/archive$/))) return send(res, 200, await board.archive(p[0], false, "user"));
		if ((p = m("POST", /^\/api\/archive\/([^/]+)\/restore$/))) return send(res, 200, await board.restore(p[0], "user"));
		if (req.method === "POST" && path === "/api/signal") return send(res, 200, await board.signal(String(body.slug ?? "")));

		if (req.method === "POST" && path === "/api/agent/rounds") return send(res, 200, await board.createRound(body, by));
		if ((p = m("POST", /^\/api\/agent\/rounds\/([^/]+)\/items$/))) return send(res, 200, await board.addCards(p[0], body, by));
		if ((p = m("PATCH", /^\/api\/agent\/rounds\/([^/]+)$/))) return send(res, 200, await board.patchRound(p[0], body, by));
		if ((p = m("PATCH", /^\/api\/agent\/rounds\/([^/]+)\/items\/([^/]+)$/))) return send(res, 200, await board.patchCard(p[0], p[1], body, by));
		if ((p = m("POST", /^\/api\/agent\/rounds\/([^/]+)\/items\/([^/]+)\/messages$/))) return send(res, 200, await board.addMessage(p[0], p[1], body, by));
		if ((p = m("POST", /^\/api\/agent\/rounds\/([^/]+)\/items\/([^/]+)\/close$/))) return send(res, 200, await board.close(p[0], p[1], body, by));
		if ((p = m("POST", /^\/api\/agent\/rounds\/([^/]+)\/items\/([^/]+)\/reopen$/))) return send(res, 200, await board.reopen(p[0], p[1], body, by));
		if ((p = m("POST", /^\/api\/agent\/rounds\/([^/]+)\/archive$/))) {
			if (body.force != null && typeof body.force !== "boolean") throw new HttpError(400, "force must be true or false.");
			return send(res, 200, await board.archive(p[0], !!body.force, by));
		}
		if ((p = m("POST", /^\/api\/agent\/archive\/([^/]+)\/restore$/))) return send(res, 200, await board.restore(p[0], by));
		if (req.method === "GET" && path === "/api/agent/inbox") {
			const name = by.slice("agent:".length);
			return send(res, 200, await board.inbox(name, { round: q.get("round") ?? undefined, peek: q.get("peek") === "1", all: q.get("all") === "1" }));
		}
		throw new HttpError(404, "Not found.");
	}

	const server = createServer((req, res) => {
		handle(req, res).catch((e) => {
			if (e instanceof HttpError) send(res, e.status, { error: e.message, ...e.extra });
			else if (e instanceof URIError) send(res, 404, { error: "Not found." });
			else { console.error(e); send(res, 500, { error: "Something went wrong in the chat board server." }); }
		});
	});
	await new Promise((ok, fail) => {
		server.once("error", fail);
		server.listen(opts.port ?? DEFAULT_PORT, "127.0.0.1", () => ok(undefined));
	});
	port = /** @type {import("node:net").AddressInfo} */ (server.address()).port;
	const close = async () => {
		await board.shutdown();
		await new Promise((ok) => { server.close(() => ok(undefined)); server.closeAllConnections?.(); });
	};
	return { server, port, dir: board.dir, board, close };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const want = Number(process.env.CHAT_BOARD_PORT ?? DEFAULT_PORT);
	const every = Number(process.env.CHAT_BOARD_SYNC_SECONDS);
	startServer({ port: want, dir: process.env.CHAT_BOARD_DIR ? resolve(process.env.CHAT_BOARD_DIR) : undefined, ...(every > 0 ? { syncEvery: every * 1000 } : {}) }).then(
		({ port, dir, close }) => {
			console.log(`Chat board: http://127.0.0.1:${port}/  (board in ${dir})`);
			const stop = () => close().then(() => process.exit(0));
			process.once("SIGINT", stop);
			process.once("SIGTERM", stop);
		},
		(e) => {
			console.error(e.code === "EADDRINUSE" ? `Port ${want} is already in use. Stop the other chat board server, or set CHAT_BOARD_PORT.` : e.message);
			process.exit(1);
		},
	);
}
