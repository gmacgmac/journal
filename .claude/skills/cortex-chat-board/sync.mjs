// Keeps this copy of the board and its remote the same, with nobody taking turns and nobody
// reconciling. Off unless the board's own git repo has a remote named `origin`: then nothing in
// this file touches the network or starts a timer that does.
//
// Git is the transport and the backup, never the merge. This never runs `git merge` or `git pull`
// in the board's folder, so a file the server reads can never hold a conflict marker and git can
// never refuse because the server wrote a file a moment ago. One pass:
//   1. commit what is here;
//   2. fetch the branch;
//   3. if the remote has anything this copy lacks, read its files OUT of git and hand them to the
//      server's `mergeIn` (server.mjs), which joins them into the files on disk in one synchronous
//      step (merge.mjs is the rule);
//   4. record the result as a commit whose parents are both sides, by plumbing (`commit-tree`),
//      so the push is always a fast-forward for the remote;
//   5. push. If another machine pushed meanwhile, go to 2.
// Every step can die and be run again: a join done twice changes nothing.
import { existsSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const NET = { timeout: 30_000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } }; // never ask for a password: there is no terminal
// Things only a person can put right. Anything else that fails is treated as "cannot reach it now".
const PERSON = /permission denied|authentication failed|could not read username|could not read password|repository not found|access denied|host key verification failed|remote rejected|protected branch|hook declined|invalid credentials|not authorized|unauthorized/i;
const LOST_RACE = /\[rejected\]|non-fast-forward|fetch first/i;
const NO_BRANCH = /couldn't find remote ref|could not find remote ref/i;
const ROUND_FILE = /^(archive\/)?([a-z0-9][a-z0-9-]*)\.json$/;
const STALE_LOCK_MS = 60_000;
const BACK_OFF_MAX_MS = 60_000; // a machine that comes back online is syncing again within a minute, with nobody opening the page
const OLDER_WRITER_MS = 600_000;
const OLDER_WRITER = "A machine with an older chat board (before 5.1) is still writing to this board. Its changes were taken in, but it cannot merge safely: update Cortex on that machine.";

/** A problem with a sentence for the person, not git's. */
class NeedsPerson extends Error {}

/** What git said, without the command line and without anything that could be a credential. */
const gitSaid = (/** @type {unknown} */ e) => {
	const lines = String(/** @type {Error} */ (e)?.message ?? e).split("\n").map((l) => l.trim()).filter(Boolean);
	const said = lines.filter((l) => /^(fatal|error|remote|ssh|git@|!)/i.test(l));
	return (said.length ? said : lines.slice(-1)).slice(0, 2).join(" ").replace(/:\/\/[^@/\s]+@/g, "://").slice(0, 300);
};
const address = (/** @type {string} */ url) => url.replace(/:\/\/[^@/\s]+@/, "://");

/**
 * @param {{
 *   git: (args: string[], extra?: Record<string, unknown>) => Promise<string>, gitDir: string, as: string[],
 *   queue: <T>(job: () => Promise<T>) => Promise<T>, commit: (message: string) => Promise<boolean>,
 *   mergeIn: (theirs: Map<string, string | null>, base: Map<string, string | null>, how: { diverged: boolean, common: boolean }) => { received: number, notes: number, olderWriter: boolean, replaced?: number },
 *   takeFile: (id: string, bytes: Buffer) => void, // a file from the remote, as bytes: files are never merged, only added
 *   enabled: () => boolean, machine: () => string, ownEvents: () => number, changed: () => void,
 *   stateFile: string, every: number, log: (line: string) => void,
 *   fault?: (step: "merged" | "committed") => void, // the checks stop a pass here, as a crash would
 * }} io
 */
export function openSync(io) {
	const kept = (() => { try { return JSON.parse(readFileSync(io.stateFile, "utf8")); } catch { return {}; } })();
	const st = {
		remote: "", branch: "", running: false,
		/** @type {string | null} */ lastSynced: kept.lastSynced ?? null,
		/** @type {string | null} */ checkedAt: null,
		/** @type {{ count: number, at: string } | null} */ received: kept.received ?? null,
		/** @type {{ count: number, at: string } | null} */ replaced: kept.replaced ?? null, // unsent answers here that a later one from elsewhere overtook
		/** @type {{ kind: "offline" | "needs-person", message: string, detail: string, since: string } | null} */ problem: null,
		remoteOwn: 0, // how many of this machine's events the remote holds
		fails: 0,
		olderWriterAt: 0,
	};
	const keep = () => { try { writeFileSync(io.stateFile, JSON.stringify({ lastSynced: st.lastSynced, received: st.received, replaced: st.replaced }) + "\n"); } catch { /* only a convenience */ } };

	/** What the page and the CLI show. `unsynced` is the number a person must not forget. */
	const status = () => {
		const on = io.enabled();
		const unsynced = on ? Math.max(0, io.ownEvents() - st.remoteOwn) : 0;
		const older = Date.now() - st.olderWriterAt < OLDER_WRITER_MS;
		const state = !on ? "off" : st.problem ? st.problem.kind : older ? "needs-person" : st.running ? "syncing" : unsynced ? "waiting" : "in-sync";
		return {
			state, unsynced, lastSynced: st.lastSynced, checkedAt: st.checkedAt, received: st.received, replaced: st.replaced, machine: io.machine(),
			...(on && st.remote ? { remote: address(st.remote), branch: st.branch } : {}),
			...(!on ? {} : st.problem ? { message: st.problem.message, detail: st.problem.detail, since: st.problem.since } : older ? { message: OLDER_WRITER } : {}),
		};
	};
	/** Fetch and push are the only commands that leave this machine. A failure there is "offline" unless git says a person must act. */
	const net = (/** @type {string[]} */ args) => io.git(args, NET).catch((e) => { throw Object.assign(e, { net: true }); });

	const rev = (/** @type {string} */ name) => io.git(["rev-parse", "-q", "--verify", name]).then((s) => s.trim() || null, () => null);
	const ancestor = (/** @type {string} */ a, /** @type {string} */ b) => io.git(["merge-base", "--is-ancestor", a, b]).then(() => true, () => false);
	const show = (/** @type {string | null} */ commit, /** @type {string} */ path) => (commit ? io.git(["show", `${commit}:${path}`]).catch(() => null) : Promise.resolve(null));

	/** How many of this machine's events the remote holds: local ones beyond that are not backed up. */
	const measure = async (/** @type {string} */ ref) => {
		const text = await show(await rev(ref), `log/${io.machine()}.jsonl`);
		st.remoteOwn = text ? text.split("\n").filter(Boolean).length : 0;
	};

	/** Join the remote's copy into the files here, and record it as a commit on top of both. */
	async function takeIn(/** @type {string | null} */ head, /** @type {string} */ theirs) {
		// Never take a branch of something else into the board's folder (a wrong branch name would
		// otherwise copy a whole code tree in here).
		if (!((await show(theirs, ".gitignore")) ?? "").includes(".cursors.json"))
			throw new NeedsPerson(`The branch "${st.branch}" on the remote does not hold a chat board, so nothing was sent to it or taken from it. To use another branch: git config chatboard.branch <name> in the board's folder.`);
		const base = head ? (await io.git(["merge-base", head, theirs]).catch(() => "")).trim() || null : null;
		const names = (await io.git(head ? ["diff", "--name-only", "--no-renames", "-z", head, theirs] : ["ls-tree", "-r", "--name-only", "-z", theirs])).split("\0").filter(Boolean);
		/** @type {Set<string>} */
		const paths = new Set();
		for (const name of names) {
			// A file is added once and never changes (its name is its hash): read its bytes, never as text.
			if (name.startsWith("files/")) {
				const bytes = await io.git(["show", `${theirs}:${name}`], { encoding: "buffer" }).catch(() => null);
				if (bytes) io.takeFile(name.slice(6), /** @type {Buffer} */ (/** @type {unknown} */ (bytes)));
				continue;
			}
			const round = ROUND_FILE.exec(name);
			if (round) { paths.add(`${round[2]}.json`); paths.add(`archive/${round[2]}.json`); } // a round may be open on one side and archived on the other
			else paths.add(name);
		}
		/** @type {Map<string, string | null>} */ const theirText = new Map();
		/** @type {Map<string, string | null>} */ const baseText = new Map();
		for (const path of paths) { theirText.set(path, await show(theirs, path)); baseText.set(path, await show(base, path)); }

		const got = io.mergeIn(theirText, baseText, { diverged: !!head && base !== head, common: !!base });
		io.fault?.("merged");

		await io.git(["add", "-A"]);
		const tree = (await io.git(["write-tree"])).trim();
		if (tree === (await rev(`${theirs}^{tree}`)) && (!head || (await ancestor(head, theirs)))) await io.git(["update-ref", "HEAD", theirs]); // this copy had nothing of its own: now it IS the remote's
		else {
			const commit = (await io.git([...io.as, "commit-tree", tree, ...(head ? ["-p", head] : []), "-p", theirs, "-m", `sync: ${got.received} change(s) from the remote${got.notes ? `, ${got.notes} note(s) written` : ""}`])).trim();
			await io.git(["update-ref", "HEAD", commit]);
		}
		io.fault?.("committed");
		if (got.received) st.received = { count: got.received, at: new Date().toISOString() };
		if (got.replaced) st.replaced = { count: got.replaced, at: new Date().toISOString() };
		if (got.olderWriter) st.olderWriterAt = Date.now();
	}

	async function once() {
		// No remote: sync is off, and this pass ends before it has started a single process.
		if (!io.enabled()) { st.problem = null; return; }
		st.remote = (await io.git(["remote", "get-url", "origin"])).trim();
		st.branch = (await io.git(["config", "--get", "chatboard.branch"]).catch(() => "")).trim() || "board";
		const ref = `refs/remotes/origin/${st.branch}`;
		// Every git command on this repo runs from this one queue, so an old lock belongs to a process that died.
		const lock = join(io.gitDir, "index.lock");
		if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > STALE_LOCK_MS) unlinkSync(lock);
		await io.commit("changes made here");
		let there = true;
		const fetch = async () => {
			try { await net(["fetch", "-q", "--no-tags", "origin", `+refs/heads/${st.branch}:${ref}`]); there = true; }
			catch (e) { if (!NO_BRANCH.test(String(/** @type {Error} */ (e).message))) throw e; there = false; } // the first push makes the branch
		};
		try {
			await fetch();
			for (let tries = 0; ; tries++) {
				const head = await rev("HEAD"), theirs = there ? await rev(ref) : null;
				if (theirs && theirs !== head && !(head && (await ancestor(theirs, head)))) await takeIn(head, theirs);
				const mine = await rev("HEAD");
				if (!mine || mine === theirs) break;
				try {
					await net(["push", "-q", "origin", `${mine}:refs/heads/${st.branch}`]);
					await io.git(["update-ref", ref, mine]);
					break;
				} catch (e) {
					// Another machine pushed first. Take that in too and try again; never force.
					if (tries >= 4 || !LOST_RACE.test(String(/** @type {Error} */ (e).message)) || PERSON.test(String(/** @type {Error} */ (e).message))) throw e;
					await fetch();
				}
			}
		} finally { await measure(ref).catch(() => {}); st.checkedAt = new Date().toISOString(); }
		st.problem = null;
		st.fails = 0;
		st.lastSynced = st.checkedAt;
		keep();
	}

	const failed = (/** @type {unknown} */ e) => {
		const ours = e instanceof NeedsPerson || !!(/** @type {any} */ (e)?.status); // a sentence written for a person already
		const refused = PERSON.test(String(/** @type {Error} */ (e)?.message ?? e));
		const person = ours || refused || !(/** @type {any} */ (e)?.net);
		const detail = ours ? "" : gitSaid(e);
		const message = ours ? /** @type {Error} */ (e).message
			: refused ? "The remote refused this machine. Check that git can push from the board's folder without asking for a password."
			: person ? "Git failed in the board's folder, so nothing is being synced. What you do here is still saved."
			: "Cannot reach the remote. What you do here is kept and is sent when the connection is back.";
		if (!st.problem || st.problem.message !== message) io.log(`chat board sync: ${message}${detail ? ` (${detail})` : ""}`);
		st.problem = { kind: person ? "needs-person" : "offline", message, detail, since: st.problem?.since ?? new Date().toISOString() };
		st.fails += 1;
		keep();
	};

	/** @type {Promise<unknown> | null} */
	let running = null;
	/** @type {Promise<ReturnType<typeof status>> | null} */
	let next = null;
	let stopped = false, notBefore = 0;
	/** @type {ReturnType<typeof setTimeout> | null} */
	let debounce = null;
	const shown = () => { const { state, unsynced, message, received, replaced, lastSynced } = status(); return JSON.stringify([state, unsynced, message, received?.at, replaced?.at, !!lastSynced]); };
	/** One pass now. If one is in flight it may have begun before the change behind this call, so one more follows it. Resolves to the state after. */
	const run = () => {
		if (stopped) return Promise.resolve(status());
		if (running) return (next ??= running.then(() => { next = null; return run(); }));
		const before = shown();
		st.running = true;
		running = io.queue(once).catch(failed).finally(() => {
			running = null;
			st.running = false;
			// Backing off while it fails keeps a machine with no network from trying every few seconds all day.
			notBefore = st.problem ? Date.now() + Math.min(io.every * 2 ** Math.min(st.fails, 4), BACK_OFF_MAX_MS) : 0;
			if (shown() !== before) io.changed();
		});
		return running.then(status);
	};
	/** Soon, and only once for a burst of calls. `force`: a person asked (the page opened), so do not wait out a back-off. */
	const soon = (force = false) => {
		if (!auto || stopped || (!force && Date.now() < notBefore) || debounce) return;
		debounce = setTimeout(() => { debounce = null; run(); }, 50);
	};
	// `every` of 0 is for the checks: no pass unless one is asked for, so they choose every order of events.
	const auto = io.every > 0;
	const timer = auto ? setInterval(() => soon(), io.every) : null;
	timer?.unref?.();
	soon(true);
	const stop = () => { stopped = true; if (timer) clearInterval(timer); if (debounce) clearTimeout(debounce); };

	return { on: io.enabled, status, run, soon, stop };
}
