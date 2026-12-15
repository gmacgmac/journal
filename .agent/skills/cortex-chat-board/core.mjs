// The chat board's shared rules: which fields belong to whom, what state a card is in, and what
// makes a card valid. The server, the CLI and the page all import this file, so a card can never
// mean one thing on the page and another to the agent. Plain JS, no Node imports: it runs in both.

export const SCHEMA = 3;
export const KINDS = /** @type {const} */ (["words", "decision", "action", "note"]);

/** Fields only the agent writes (CLI). `v` and `av` are the server's. */
export const AGENT_FIELDS = /** @type {const} */ ([
	"kind", "group", "order", "title", "where", "audience", "current", "proposed", "context",
	"steps", "actor", "options", "outcome", "result", "due", "fyi", "links", "files",
]);
/** Fields only the user writes (page). */
export const USER_FIELDS = /** @type {const} */ (["ok", "yours", "choice", "later", "doIt", "keep"]);
/**
 * Set by the server beside the user's fields; nobody sends them. `v` is this machine's lock and never
 * leaves it. The rest is what lets two machines merge a card without a person: `made` and `stamps`
 * say when and where the card and each part of it were last written, the three `…Seen` fields say
 * what an accept, a close and the agent's last reply had in front of them, and `was` is the id a
 * card had before two machines turned out to have used it for different cards.
 */
export const SERVER_FIELDS = /** @type {const} */ (["v", "av", "acceptedAv", "acceptedSeen", "acceptedAt", "changedAt", "closedSeen", "agentSeen", "made", "stamps", "was"]);
/** Agent fields the user reads: changing one after an Accept means the user accepted something else. */
export const READ_FIELDS = /** @type {const} */ (["title", "proposed", "current", "context", "steps", "options", "outcome", "actor", "due", "files"]);

const ID = /^[A-Za-z0-9_-]{1,20}$/;
// A heading is read at a glance and `where` is a pointer. Reasoning goes in `context`, where it has room.
export const TITLE_MAX = 100;
export const WHERE_MAX = 120;
const clip = (/** @type {string} */ s, n = 80) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const DAY = /^\d{4}-\d\d-\d\d$/;

/** Local calendar day as YYYY-MM-DD: due dates are days, not instants. */
export const todayISO = (d = new Date()) =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const daysBetween = (/** @type {string} */ from, /** @type {string} */ to) =>
	Math.round((Date.parse(to + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) / 864e5);

// A stamp is when and where something was written: an ISO time, "~", the machine's id. Text order
// is time order, then machine order, so the later of two stamps is simply the greater string.
export const stampAt = (/** @type {string} */ stamp) => stamp.slice(0, 24);
export const stampBy = (/** @type {string} */ stamp) => stamp.slice(25);

/**
 * What a card held at one moment, as one time per machine: that machine's latest write on it.
 * A machine's times only go up and a card always travels whole, so a later write from the same
 * machine is exactly a write this moment had not seen. Counting messages cannot say that once two
 * machines have both added some.
 * @param {Record<string, any>} it @param {number} [upTo] only the first `upTo` messages (a 5.0 card's counter)
 * @returns {Record<string, string>}
 */
export function frontier(it, upTo = Infinity) {
	/** @type {Record<string, string>} */
	const seen = {};
	const note = (/** @type {string} */ by, /** @type {string} */ at) => { if (!(at <= seen[by])) seen[by] = at; };
	for (const m of (it.thread ?? []).slice(0, upTo)) note(m.o ?? "", m.at);
	for (const s of [it.made, ...Object.values(it.stamps ?? {})]) if (s) note(stampBy(s), stampAt(s));
	return Object.fromEntries(Object.entries(seen).sort(([a], [b]) => (a < b ? -1 : 1)));
}
const unseen = (/** @type {Record<string, string> | undefined} */ seen, /** @type {string | undefined} */ by, /** @type {string} */ at) => !(at <= (seen?.[by ?? ""] ?? ""));
const unseenStamp = (/** @type {Record<string, string> | undefined} */ seen, /** @type {string | undefined} */ stamp) => !!stamp && unseen(seen, stampBy(stamp), stampAt(stamp));

// cyrb53: 53 bits is far more than a board needs to tell two versions of a card apart.
const hash = (/** @type {string} */ text) => {
	let a = 0xdeadbeef, b = 0x41c6ce57;
	for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
	a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
	b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
	return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
};
export const hashOf = (/** @type {unknown} */ value) => hash(JSON.stringify(value));
/**
 * The version of what the user reads, as a fingerprint of the text itself. An accept is kept
 * against it, so it holds for exactly the words that were on the page: a counter would let two
 * machines call two different rewrites "version 2".
 */
// `files` came after the others and is last: a card without files keeps the fingerprint it had
// before, so adding the field did not make every accepted card read as changed.
export const avOf = (/** @type {Record<string, any>} */ it) => hashOf(READ_FIELDS.filter((k) => k !== "files" || it.files != null).map((k) => it[k] ?? null));

export const refOf = (/** @type {string} */ slug, /** @type {string} */ id) => `${slug}/${id}`;
/** @returns {{ slug: string, id: string } | null} */
export const parseRef = (/** @type {string} */ ref) => {
	const i = ref.lastIndexOf("/");
	return i > 0 && i < ref.length - 1 ? { slug: ref.slice(0, i), id: ref.slice(i + 1) } : null;
};

/** A round title as a dated slug: `2026-12-07-gate-decisions`. The caller adds `-2` on a clash. */
export const slugify = (/** @type {string} */ title, /** @type {string} */ day) => {
	const words = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
	return `${day}-${words || "round"}`.slice(0, 60).replace(/-+$/, "");
};

/**
 * A row as the board uses it. A word-review (schema 1) row loads as a words card whose one
 * comment and one reply become the first two messages. Never mutates the input.
 * @param {Record<string, any>} row
 */
export function normalise(row) {
	const item = { ...row };
	item.kind ??= "words";
	if (!Array.isArray(item.thread)) {
		const at = item.changedAt ?? item.added ?? new Date(0).toISOString();
		item.thread = [];
		if ((item.comment ?? "").trim()) item.thread.push({ n: 1, from: "user", at, text: item.comment });
		if ((item.reply ?? "").trim()) item.thread.push({ n: item.thread.length + 1, from: "agent:agent", at, text: item.reply });
	}
	delete item.comment;
	delete item.reply;
	item.v ??= 1;
	item.av ??= 1;
	if (approved(item) && item.acceptedAv == null) { item.acceptedAv = item.av; item.acceptedN = item.thread.length; }
	// A 5.0 card counted versions and messages. Those counters become a fingerprint and "what was seen".
	const av = avOf(item);
	if (typeof item.acceptedAv === "number") item.acceptedAv = item.acceptedAv === item.av ? av : "";
	item.av = av;
	if (item.acceptedN != null) item.acceptedSeen ??= frontier(item, item.acceptedN);
	if (item.closedN != null) item.closedSeen ??= frontier(item, item.closedN);
	if (item.result != null) item.closedSeen ??= frontier(item);
	item.agentSeen ??= frontier({ thread: item.thread }, item.thread.findLastIndex((/** @type {Record<string, any>} */ m) => m.from !== "user") + 1);
	delete item.acceptedN;
	delete item.closedN;
	return item;
}

/** The user wrote their own wording, and it differs from the proposal. */
export const isMine = (/** @type {Record<string, any>} */ it) =>
	it.kind === "words" && typeof it.yours === "string" && it.yours.trim() !== "" && it.yours !== it.proposed;
/** One of a pair where only the user can choose: Accept all leaves it. */
export const isPickOne = (/** @type {Record<string, any>} */ it) => /CHOOSE ONE/.test(it.where ?? "");
/**
 * The user chose to keep today's wording. Accept and their own wording outrank it: the page clears
 * `keep` when either is set, but a board too old to know `keep` would leave it beside them.
 */
export const isKept = (/** @type {Record<string, any>} */ it) =>
	it.kind === "words" && it.keep === true && !it.ok && !isMine(it) && typeof it.current === "string" && it.current !== "";
const approved = (/** @type {Record<string, any>} */ it) => !!it.ok || isMine(it) || isKept(it);

export const recommended = (/** @type {Record<string, any>} */ it) => (it.options ?? []).find((o) => o.recommended) ?? null;
/** The option the user picked, or the recommended one if they picked none. */
export const chosen = (/** @type {Record<string, any>} */ it) =>
	(it.options ?? []).find((o) => o.id === it.choice) ?? recommended(it);

/**
 * The card's state. The only definition: server, CLI and page all call this.
 * @param {Record<string, any>} it a normalised item
 * @param {string} [today] YYYY-MM-DD
 * @returns {"closed" | "needs-agent" | "later" | "fyi" | "accepted" | "changed" | "open"}
 */
export function state(it, today = todayISO()) {
	const thread = it.thread ?? [];
	// What the user wrote that `seen` did not have in front of it. An unsent message is seen by nobody.
	const wrote = (/** @type {Record<string, string> | undefined} */ seen) => thread.some((m) => m.from === "user" && (m.unsent || unseen(seen, m.o, m.at)));
	// A closed card reopens when the user writes after the close ("this broke"), or when an answer
	// they gave on another machine was not there when the agent closed it: the agent must see it.
	if (it.result) return it.closedSeen && (wrote(it.closedSeen) || unseenStamp(it.closedSeen, it.stamps?.answer) || unseenStamp(it.closedSeen, it.stamps?.doIt)) ? "needs-agent" : "closed";
	// The user spoke and no agent has answered since. "Last in the thread" would miss a message
	// written on another machine at an earlier minute than the agent's reply.
	if (wrote(it.agentSeen)) return "needs-agent";
	if (it.kind === "action" && (it.doIt || (it.actor === "agent" && it.ok))) return "needs-agent";
	if (it.later && (!it.later.until || it.later.until >= today)) return "later";
	if (it.kind === "note" && it.fyi) return "fyi";
	if (approved(it)) {
		const asked = thread.some((m) => m.from !== "user" && m.needsYou && unseen(it.acceptedSeen, m.o, m.at));
		return it.acceptedAv === it.av && !asked ? "accepted" : "changed";
	}
	return "open";
}

/** @param {ReturnType<typeof state>} s */
export const bucket = (s) =>
	s === "open" || s === "changed" ? "needs-user" : s === "needs-agent" ? "needs-agent" : s === "later" ? "parked" : "done";

export const isDueSoon = (/** @type {Record<string, any>} */ it, today = todayISO()) =>
	!!it.due && DAY.test(it.due) && daysBetween(today, it.due) <= 3 && bucket(state(it, today)) !== "done";

/** The agent answered something the user wrote, and it is the user's turn: the card says "Replied". Not "unread": nothing records what the user has looked at. */
export const isReplied = (/** @type {Record<string, any>} */ it, today = todayISO()) => {
	const thread = it.thread ?? [];
	return bucket(state(it, today)) === "needs-user" && /^agent/.test(thread.at(-1)?.from ?? "") && thread.some((/** @type {{ from: string }} */ m) => m.from === "user");
};

/** What was approved, word for word: the text that goes into a task or a decision record. */
export function finalText(/** @type {Record<string, any>} */ it) {
	if (it.kind === "words") return isKept(it) ? it.current : isMine(it) ? it.yours : it.proposed;
	if (it.kind === "decision") return chosen(it)?.label ?? "";
	return it.kind === "action" ? "done" : "read";
}

/**
 * What the user said on a card, in one word. `none` = they never approved it: a card the agent
 * closed without their yes has no approved text, and must never be read as the proposal.
 * `picked` = an option chosen on a decision without pressing Accept: their choice, not yet their yes.
 * @returns {"kept" | "yours" | "accepted" | "picked" | "do-it" | "none"}
 */
export function answerOf(/** @type {Record<string, any>} */ it) {
	if (isKept(it)) return "kept";
	if (isMine(it)) return "yours";
	if (it.ok) return "accepted";
	if (it.kind === "decision" && it.choice) return "picked";
	return it.kind === "action" && it.doIt ? "do-it" : "none";
}

/** A round's counts, as the round list shows them. */
export function summarise(/** @type {string} */ slug, /** @type {Record<string, any>} */ round, today = todayISO()) {
	const items = (round.items ?? []).map(normalise);
	const states = items.map((it) => state(it, today));
	const count = (/** @type {string} */ b) => states.filter((s) => bucket(s) === b).length;
	const dues = items.filter((it) => it.due && bucket(state(it, today)) !== "done").map((it) => it.due).sort();
	return {
		slug, round: round.round, created: round.created ?? null, intro: round.intro ?? "", status: round.status ?? "",
		of: items.length, done: count("done"), needsUser: count("needs-user"), needsAgent: count("needs-agent"),
		later: count("parked"), dueSoon: items.filter((it) => isDueSoon(it, today)).length, nextDue: dues[0] ?? null,
		replied: items.filter((it) => isReplied(it, today)).length,
	};
}

/**
 * Why a card the agent sends is not valid, one plain sentence per problem. Empty = valid.
 * New cards need a short title and a short `where`; an update to an older card checks only what it sets.
 * @param {Record<string, any>} it
 * @param {{ added?: boolean, touched?: string[] }} [opts]
 * @returns {string[]}
 */
export function validate(it, { added = true, touched = [] } = {}) {
	const e = [];
	const kind = it.kind ?? "words";
	const text = (/** @type {string} */ k) => it[k] == null || typeof it[k] === "string" || e.push(`${k} must be text.`);
	if (typeof it.id !== "string" || !ID.test(it.id)) e.push("id must be 1–20 letters, digits, - or _.");
	if (!KINDS.includes(kind)) e.push(`kind must be one of ${KINDS.join(", ")}.`);
	for (const k of ["group", "title", "where", "audience", "current", "proposed", "context", "outcome", "result"]) text(k);
	for (const k of Object.keys(it)) if ([...USER_FIELDS, ...SERVER_FIELDS, "thread"].includes(k)) e.push(`${k} is not the agent's to set.`);
	if (kind === "words" && !(typeof it.proposed === "string" && it.proposed.trim())) e.push("A words card needs proposed.");
	if (added && !(typeof it.title === "string" && it.title.trim())) e.push("A card needs a short title: what this card is, in a few words.");
	if (typeof it.title === "string" && it.title.length > TITLE_MAX) e.push(`title is ${it.title.length} characters; keep it under ${TITLE_MAX} and put the detail in context.`);
	if ((added || touched.includes("where")) && typeof it.where === "string" && it.where.length > WHERE_MAX)
		e.push(`where is ${it.where.length} characters; keep it to "<source id> · <short label>" under ${WHERE_MAX}, and put reasoning, measurements and rules in context, one point per line.`);
	if (kind !== "words" && !(it.title || it.context)) e.push(`A ${kind} card needs a title or context.`);
	if (it.order != null && typeof it.order !== "number") e.push("order must be a number.");
	if (it.due != null && !(typeof it.due === "string" && DAY.test(it.due))) e.push("due must be YYYY-MM-DD.");
	if (it.actor != null && !["user", "agent"].includes(it.actor)) e.push("actor must be user or agent.");
	if (it.fyi != null && (typeof it.fyi !== "boolean" || kind !== "note")) e.push("fyi is true or false, on a note only.");
	if (it.steps != null && !(Array.isArray(it.steps) && it.steps.every((s) => typeof s === "string"))) e.push("steps must be a list of text.");
	// A card's files are uploaded first; the board checks each one is on it (server.mjs filesOf).
	if (it.files != null && !(Array.isArray(it.files) && it.files.length <= 10 && it.files.every((f) => typeof f === "string" || (f && typeof f.id === "string"))))
		e.push("files must be a list of up to 10 files the board holds (board.mjs uploads them from paths).");
	if (it.links != null) {
		const ok = Array.isArray(it.links) && it.links.every((l) => l && typeof l.label === "string" && typeof l.href === "string" && (/^https?:\/\//.test(l.href) || !/^[a-z]+:/i.test(l.href)));
		if (!ok) e.push("links must be a list of { label, href }, href a repo path or an http(s) URL.");
	}
	if (kind === "decision" || it.options != null) {
		const o = it.options;
		if (!Array.isArray(o) || o.length < 2) e.push("A decision needs 2 or more options.");
		else {
			if (!o.every((x) => x && typeof x.id === "string" && ID.test(x.id) && typeof x.label === "string" && x.label.trim())) e.push("Every option needs an id and a label.");
			if (new Set(o.map((x) => x?.id)).size !== o.length) e.push("Option ids must be unique.");
			if (o.filter((x) => x?.recommended).length !== 1) e.push("Exactly one option must be recommended.");
		}
	}
	return e;
}

/** Approved by the user: Accept, or their own wording. The same test `state` uses. */
export const isApproved = approved;

/** The card's heading: `title`, else the description part of `where`, else `where`, else the id. */
export const titleOf = (/** @type {Record<string, any>} */ it) => {
	if (it.title) return it.title;
	const where = it.where ?? "";
	const i = where.indexOf(" · ");
	return clip((i >= 0 ? where.slice(i + 3) : where).split(" · ")[0].trim()) || it.id;
};

/** The source id at the front of `where` (`W19 · the tagline` → `W19`), or null. */
export const sourceOf = (/** @type {Record<string, any>} */ it) => {
	const where = (it.where ?? "").trim();
	return where ? where.split(" · ")[0].trim() : null;
};

/**
 * Every problem in a batch of new cards, by position: `validate` per card, plus fields no card
 * has and ids already used. The CLI's lint and the server both call this, so lint passing means
 * the server accepts. Empty = all valid.
 * @param {unknown} items
 * @param {string[]} [taken] ids already in the round
 * @returns {{ index: number, id: string | null, errors: string[] }[]}
 */
export function checkCards(items, taken = [], /** @type {{ added?: boolean, touched?: string[] }} */ opts = {}) {
	if (!Array.isArray(items)) return [{ index: -1, id: null, errors: ["Send a list of cards."] }];
	const known = new Set(["id", ...AGENT_FIELDS, ...USER_FIELDS, ...SERVER_FIELDS, "thread"]);
	const seen = new Set(taken);
	/** @type {{ index: number, id: string | null, errors: string[] }[]} */
	const out = [];
	items.forEach((it, index) => {
		if (!it || typeof it !== "object" || Array.isArray(it)) return void out.push({ index, id: null, errors: ["A card must be an object."] });
		const errors = validate(it, opts);
		for (const k of Object.keys(it)) if (!known.has(k)) errors.push(`${k} is not a card field.`);
		if (typeof it.id === "string") {
			if (seen.has(it.id)) errors.push(`id ${it.id} is already used in this round.`);
			seen.add(it.id);
		}
		if (errors.length) out.push({ index, id: typeof it.id === "string" ? it.id : null, errors });
	});
	return out;
}
