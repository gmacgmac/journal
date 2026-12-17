/**
 * long-file: the contract is one import-free file that every plugin copies whole and compiles against; split, its parts
 * would import each other and every plugin's copy and build would change (ADR-0389).
 *
 * THE PLUGIN CONTRACT, AS BOTVOLT HOLDS IT (DESIGN_01, R1; `docs/plugins.md` § The contract). What a host gives a plugin's view
 * and engine, what they give back, and every shape that crosses a process or is stored. BotVolt is the source.
 *
 * HELD BY STRUCTURE, NOT BYTES. A plugin built to it compiles against a copy, and BotVolt compiles its host against that
 * plugin's `plugin.d.ts` (one block per plugin in the app's type checks) and pins the plugin's seam number in its row. Those
 * two are the guarantee. The sha256 a plugin's `vendored.json` gives for this file records what it was built against; it is
 * not compared for equality. A plugin built before this file is adapted to it, never the other way round.
 *
 * IT IMPORTS NOTHING AND NAMES NO DOM-ONLY TYPE, so the engine (Node's types), the app (the DOM's) and a plugin's own build
 * all compile it. `mount` names `HTMLElement`, so a plugin's `plugin.d.ts` declares it; here it is {@link Mount}.
 *
 * IT NAMES NO PLUGIN. The literals are bounds, keys and examples, and none holds a space: `shared/` is read by the words
 * guard, and nothing here is a sentence anyone reads.
 *
 * A BREAKING CHANGE HERE moves the seam of every plugin built to it: a member taken out or renamed, one the host gives that
 * now holds less, one a plugin gives that is now required, a bound made tighter. A member the host gives in addition, or a
 * bound made looser, is not breaking, and needs no plugin rebuilt (`docs/plugins.md` § The seam number).
 */

/* ── Bounded references ───────────────────────────────────────────────────────────────────────────────────────────── */

/** One value of a {@link Ref}: a short string, a safe integer, a boolean, or a short list of strings or safe integers. */
export type RefValue = string | number | boolean | readonly (string | number)[];

/**
 * A small flat object of the plugin's own keys: what an event says changed, what a change line or a sent chip reveals, what
 * a chip's answer acknowledges. The host checks every one against {@link REF_LIMITS} where it enters (`checkRef`, to be built)
 * and passes it on unread. `{}` is a catch-up: anything may have changed, read again.
 */
export type Ref = { readonly [key: string]: RefValue };

/** The bounds of a {@link Ref}. A value outside them is dropped where it enters, never trimmed. */
export const REF_LIMITS = {
	/** Its JSON, in UTF-16 code units. */
	maxChars: 4096,
	maxKeys: 16,
	/** A key: a lowercase letter, then letters and digits. */
	keyPattern: '^[a-z][A-Za-z0-9]{0,31}$',
	/** A string value, and each string in a list. */
	maxString: 256,
	/** Items in one list. */
	maxItems: 500,
} as const;

/* ── Chips ────────────────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * A reference the view stages for the person's next message. The host draws `label` and `detail`, keeps the rest unread, and
 * sends `kind` and `ref` back to the engine's {@link PluginEngine.resolve} as the message goes. `kind` is one the manifest's
 * `chips` declares; `plugin`, if given, is ignored: the host knows whose view it is.
 */
export interface Chip {
	readonly plugin?: string;
	readonly kind: string;
	/** The plugin's own JSON, at most {@link CHIP_LIMITS} `refChars` as JSON. */
	readonly ref: unknown;
	readonly label: string;
	readonly detail: string;
	readonly preview?: string;
}

/** What a chip says now: `where` it is, then its `text`, one block of the bot's message; `ack`, what its send acknowledges. */
export interface ChipText {
	where: string;
	/** '' when there is nothing to send for it: no block goes. */
	text: string;
	ack?: Ref;
}

/** Why a chip cannot go: a short code of the plugin's own (`gone`, `changed`, …) and the sentence the person reads. */
export interface ChipRefusal {
	refused: string;
	reason: string;
}

export type ResolveAnswer = ChipText | ChipRefusal;

/** The bounds of a chip and of its answer. A chip outside them is not staged; an answer outside them is `unreadable`. */
export const CHIP_LIMITS = {
	refChars: 4096,
	kindChars: 64,
	labelChars: 200,
	detailChars: 500,
	whereChars: 500,
	reasonChars: 500,
	refusedChars: 32,
	textChars: 100000,
	/** Chips one message resolves. */
	perMessage: 32,
} as const;

/* ── What the host gives the view ─────────────────────────────────────────────────────────────────────────────────── */

/** What the bot the chat talks to is doing: nothing, its turn running, or waiting for the person's yes. */
export type ChatWork = 'idle' | 'working' | 'asking';

/** What the view may read of the chat. `on` says when any of it changes and returns the unsubscribe. */
export interface ChatStatus {
	readonly now: ChatWork;
	/** The bot's id on this plugin (the `caller.agent` its tool calls carry). */
	readonly agent?: string | undefined;
	/** A Send waits for the bot's turn to end. BotVolt gives none: its chat takes a message while the bot works. */
	readonly held?: boolean | undefined;
	/** The chat holds something Send would carry. */
	readonly staged?: boolean | undefined;
	on(listener: () => void): () => void;
}

/**
 * The plugin's own record of a Send, called once, only after the message went. `acks`: every `ack` the resolve answers of this
 * plugin's chips that went carried, in the order staged ([] when none did, or nothing went); null only from a host with no chat.
 * Resolves null when recorded, else the problem's words.
 */
export type SendRecord = (acks: readonly Ref[] | null) => Promise<string | null>;

/** The host's chat: the only way a view reaches it. */
export interface PluginChat {
	/** Adds, replaces or removes (null) the chip under `key`. A chip that went is spent until its key's `ref` changes, by value. */
	attach(key: string, chip: Chip | null): void;
	/** The person asked for this chip (an Add to chat of the view's own): it is staged even when the same went before. */
	add(chip: Chip): void;
	/** Send to agent: what is staged, with no words of the person's; then `record`. Null once done, else the problem's words. */
	send(record: SendRecord): Promise<string | null>;
	readonly status: ChatStatus;
	/** Shows the chat's newest change line of this plugin whose `reveal` holds every key and value of `ref`. */
	reveal(ref: Ref): void;
	/** Whether there is such a line. */
	hasLine(ref: Ref): boolean;
}

/** The values the host sets for this plugin (its row's `viewSettings`); a key it does not set answers `undefined`. */
export interface PluginSettings {
	get(key: string): unknown;
	on(listener: () => void): () => void;
}

/** The viewer's conveniences, as strings, per bot and plugin. It may lose anything, whenever it likes. */
export interface PluginStore {
	get(key: string): string | null;
	set(key: string, value: string): void;
}

export interface ConfirmItem {
	ref: string;
	text: string;
}

export interface ConfirmList {
	items: readonly ConfirmItem[];
	skipped?: readonly ConfirmItem[];
}

/** A question asked on the pane before something is taken away. `confirm` is the confirming button's words. */
export interface ConfirmAsk {
	heading: string;
	body: string;
	confirm: string;
	list?: ConfirmList;
}

/** Calls the engine's own routes, as the person: `path` is relative to the plugin's prefix, with its query. */
export type Transport = (path: string, init: RequestInit) => Promise<Response>;

/** A change to the plugin's data, from anyone. A `ref` of `{}` is a catch-up (said when the stream opens and on a restart). */
export interface PluginEvent {
	plugin: string;
	ref: Ref;
}

/** What `mount` is given. The host gives every member; none is left to a default. */
export interface PluginHost {
	api: Transport;
	events(listener: (event: PluginEvent) => void): () => void;
	chat: PluginChat;
	settings: PluginSettings;
	notify(text: string, tone?: 'info' | 'error'): void;
	confirm(ask: ConfirmAsk): Promise<boolean>;
	store: PluginStore;
	/** The address a picture's path goes after (the engine's `image`). */
	imageRoute: string;
	/**
	 * Says that what `pageChip()` would answer may have changed: something else is on show, it emptied, or it filled.
	 * The host asks `pageChip()` again soon after and reads nothing from this call. Call it on every such change: the host
	 * coalesces calls. Never call it from `unmount` or after it.
	 */
	pageChanged(): void;
	/**
	 * Saves a PDF where the person chooses: `ask.content` alone when given, else the plugin's pane as it stands. Resolves once
	 * saved or cancelled; rejects, with the host's words and nothing changed, when it could not be made or one is under way.
	 */
	savePdf?(ask?: PdfAsk): Promise<void>;
	/**
	 * Saves a file the person asked for: `name` with its extension (the host never renames it), `type` its media type.
	 * Resolves once handed over (saved, downloaded, or the person cancelled the save panel); rejects, with the host's words,
	 * when it could not, or over {@link FILE_LIMITS}. Left out, the plugin draws no Export.
	 */
	saveFile?(name: string, type: string, bytes: Uint8Array): Promise<void>;
	/**
	 * Asks the person for one file of the types `accept` names (as an input's `accept`). Resolves it, or undefined when the
	 * person chose none; rejects, with the host's words, over {@link FILE_LIMITS}. Left out, the plugin draws no Import.
	 */
	openFile?(accept: string): Promise<OpenedFile | undefined>;
	/**
	 * The pane header's controls: the view gives a list and the host draws it, between the plugin's name and Add to chat,
	 * in the host's own controls (`docs/plugins.md` § Panes). Never set, the header is as it was. Left out, the plugin draws
	 * its controls in its own root.
	 */
	header?: PluginHeader;
}

/** The colours on paper: black on white with a margin, or the host's light or dark theme edge to edge. */
export type PrintLook = 'plain' | 'light' | 'dark';
export type PrintOrientation = 'portrait' | 'landscape';

/** One Save as PDF. Every member may be left out: no title is the host's default name, `look` `plain`, `orientation` `portrait`. */
export interface PdfAsk {
	/** The PDF's default name, without `.pdf`. */
	title?: string;
	/**
	 * The plugin's own element, built for paper (the DOM's `HTMLElement`, named `object` here as `Mount` names its root
	 * `Root`: this file names no DOM-only type). While saving, only it shows; the host gives it back where it was.
	 */
	content?: object;
	look?: PrintLook;
	orientation?: PrintOrientation;
	/** One page of exactly this size, in CSS px, instead of paper (`orientation` is then ignored): a board's own extent. */
	size?: { width: number; height: number };
}

/** A file the person chose to open. */
export interface OpenedFile {
	name: string;
	bytes: Uint8Array;
}

/* ── The pane header ──────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * A header control's icon, drawn by the host, never by the plugin: a `name` from the app's own icon list, as the manifest's
 * `icon` is (one the app lacks draws none, so the control keeps its words); or a `path` of the plugin's own, ONE string of
 * SVG path data on the app's 24-unit box and nothing else: no markup, colour, size, style or transform. The host strokes
 * it exactly as its own stroked icons, in the control's colour, at its size and weight; it is never filled. A path is held
 * to a strict grammar and to the box (`HEADER_LIMITS` `pathChars`, `pathCommands`; `docs/plugins.md` § Panes): one that
 * fails is dropped whole, never trimmed, and the control keeps its words.
 */
export type HeaderIcon = { name: string } | { path: string };

/** What every header control has. The host draws each in its own style, and the plugin's words as given. */
export interface HeaderItemBase {
	/** The plugin's own key for it, unique in the list ({@link HEADER_LIMITS} `idPattern`); every event names it. */
	id: string;
	/** Its words: beside its icon while there is room, and always its tooltip, and its spoken name unless `ariaLabel` says more. */
	label: string;
	/** What a screen reader says when it should say more than the label (the label "Day", spoken "Day. Switch to Journal").
	 *  The label still shows and stays the tooltip; the line in More keeps the label. Left out, the label (and detail) is spoken.
	 *  Start it with the label, so a person who speaks what they see is understood. */
	ariaLabel?: string;
	/** Every label this control may show over time (`["Journal", "Day"]`): in its words form the host keeps it as wide as the
	 *  widest of them, `label` counting whether listed or not, so a control at the row's end never moves when its word changes.
	 *  No effect on its icon alone. */
	possibleLabels?: readonly string[];
	/** A second, lesser part of the label (a date's day beside its weekday): beside it with room, stacked under it without. */
	detail?: string;
	icon?: HeaderIcon;
	/** Drawn, and cannot be pressed. */
	disabled?: boolean;
	/** Filled with the accent: what is on now, or the pane's main action. */
	primary?: boolean;
	/** Neighbours that name the same group are drawn joined, as one control ({@link HEADER_LIMITS} `idPattern`). */
	group?: string;
}

/** One choice of a `menu` item. `note`: a short aside at its line's end; `chosen`: the one in force now. */
export interface HeaderOption {
	id: string;
	label: string;
	note?: string;
	chosen?: boolean;
}

/**
 * A header control. A `button` sends `press`. A `menu` opens the host's list of its `options` and sends `choose`. A `panel`
 * opens a pop-up under it and sends `open` with an empty element of the pane's for the plugin to fill, then `close` when it
 * shuts; the host empties the element after `close`.
 */
export type HeaderItem =
	| (HeaderItemBase & { kind: 'button' })
	| (HeaderItemBase & { kind: 'menu'; options: readonly HeaderOption[] })
	| (HeaderItemBase & { kind: 'panel' });

/** What the view puts in the header. */
export interface HeaderSpec {
	/** In drawing order. */
	items: readonly HeaderItem[];
	/** false hides the header's Add to chat, for a plugin that offers it on its own items; left out, it shows. */
	addToChat?: boolean;
	/** true: the host's pane settings have a part of the plugin's own, opened as the panel {@link HEADER_OPTIONS_ID}. */
	options?: boolean;
}

/** The id an `open` and a `close` carry for the plugin's own part of the pane settings: never an item's (`idPattern`). */
export const HEADER_OPTIONS_ID = ':options';

/** What the person did to a header control. `open`'s `root` is the DOM's `HTMLElement`, named `object` here as
 *  {@link PdfAsk} `content` is; its `close()` shuts that pop-up. */
export type HeaderEvent =
	| { kind: 'press'; id: string }
	| { kind: 'choose'; id: string; option: string }
	| { kind: 'open'; id: string; root: object; close(): void }
	| { kind: 'close'; id: string };

/** The header, as the view reaches it. Every listener the host calls is guarded: a throw there is the plugin's alone. */
export interface PluginHeader {
	/** Replaces the whole list. The host coalesces calls. Never call it from `unmount` or after it. */
	set(spec: HeaderSpec): void;
	on(listener: (event: HeaderEvent) => void): () => void;
}

/**
 * The bounds of a {@link HeaderSpec}, checked where it enters. An item outside them is dropped, never trimmed, and its
 * neighbours kept; an icon outside them is dropped alone, and its control keeps its words; a list of more than `items`, or
 * a value that is no spec, is dropped whole and the header keeps what it had.
 */
export const HEADER_LIMITS = {
	items: 8,
	/** An item's `id` and `group`, and an option's `id`: a lowercase letter, then lowercase letters, digits and dashes. */
	idPattern: '^[a-z][a-z0-9-]{0,31}$',
	/** An item's `label`, in UTF-16 code units, as every length here is. */
	labelChars: 40,
	detailChars: 24,
	/** An item's `ariaLabel`: its label and a sentence's worth more. */
	ariaLabelChars: 80,
	/** The labels in an item's `possibleLabels`, each within `labelChars`. */
	possibleLabels: 8,
	/** Options in one menu. */
	options: 24,
	optionChars: 60,
	noteChars: 24,
	/** An icon's `name`. */
	nameChars: 40,
	/** An icon's `path`: about twice the longest of the app's own icons (the cog's 315 characters, the board's 40 commands). */
	pathChars: 600,
	/** The segments one `path` draws, each repeat of a command counting as one. */
	pathCommands: 80,
	/** One number of a `path`, as written: its characters (the app's own icons write at most 5), and its distance from
	 *  zero (the box is 24 wide, so nothing further than this is a drawing; an arc's radius and turn are numbers too). */
	pathNumberChars: 10,
	pathNumber: 1000,
} as const;

/**
 * How long the host waits for a view: for `leave()` to answer or open the pane's confirm, and for a Send's `record` to answer.
 * A plugin that waits on something of its own inside either (a save) answers well within it.
 */
export const VIEW_ANSWER_MS = 10000;

/** The most bytes one saved or opened file may hold (the desktop shell's copy, `FILE_BYTES`, is held equal by its test). */
export const FILE_LIMITS = { bytes: 67108864 } as const;

/** What `mount` gives back. Every call the host makes into it is guarded: a throw or a hang there is the plugin's alone. */
export interface PluginView {
	/** Removes every listener it added and empties `root`. Never asks: the host calls `leave()` first. */
	unmount(): void;
	/** Synchronous: the view holds the person's words not yet saved. */
	unsaved(): boolean;
	/**
	 * Saves or asks before words are lost: true when the view may be unmounted, false when the person kept it open. When it
	 * throws, or neither answers nor opens the pane's confirm within {@link VIEW_ANSWER_MS}, the host reads `unsaved()`
	 * (guarded): false, it closes the view; true or a throw, it asks the person on the pane whether to close a plugin that is
	 * not answering. An answer that comes after is dropped. A plugin switched off is closed without asking.
	 */
	leave(): Promise<boolean>;
	/** The chip for what is on show, for the pane header's Add to chat; null when nothing is, or when the plugin's own `resolve`
	 *  would refuse it as too much: it never offers more than `resolve` accepts. */
	pageChip(): Chip | null;
	/** Brings into view what a change line or a sent chip names. A ref it cannot show is said through `notify`, never thrown. */
	reveal(ref: Ref): void;
}

/** The view module's one export, with the DOM's element as `Root`. */
export type Mount<Root> = (root: Root, host: PluginHost) => PluginView;

/* ── What the host gives the engine, and what it gives back ───────────────────────────────────────────────────────── */

/** Who is calling, set by the host from the route, never from a request. A bot is always an agent with an id. */
export type Caller = { by: 'person' } | { by: 'agent'; agent: string };

/** Every call carries both: the host always vouches for a caller, and the signal ends with the request or the run. */
export interface EngineContext {
	caller: Caller;
	signal: AbortSignal;
}

/** One request to the plugin's own routes: `path` after its prefix (`days`), the query, and the parsed JSON body. */
export interface EngineRequest {
	method: string;
	path: string;
	query: URLSearchParams;
	body?: unknown;
}

/**
 * An answer. A problem is `{ title, status, … }` with `status` equal to the reply's; the host drops every header but `Allow`.
 * As JSON it is at most {@link REPLY_LIMITS} `bytes`, as is every other answer but a picture's.
 */
export interface EngineReply {
	status: number;
	body: unknown;
	headers?: Record<string, string>;
}

/** One tool as MCP's `tools/list` sends it. */
export interface ListedTool {
	readonly name: string;
	readonly title?: string;
	readonly description: string;
	readonly inputSchema: { readonly [keyword: string]: unknown };
	readonly annotations?: { readonly [hint: string]: boolean };
}

/** MCP's `CallToolResult`, text content only. A refusal is `isError: true`, never a throw. `_meta` may carry {@link CHANGE_META}. */
export interface ToolResult {
	content: { type: 'text'; text: string }[];
	structuredContent?: unknown;
	isError: boolean;
	_meta?: Record<string, unknown>;
}

export interface EngineTools {
	list(): readonly ListedTool[];
	call(name: string, input: Record<string, unknown>, ctx: EngineContext): Promise<ToolResult>;
	/** What BotVolt's MCP server tells the bot before its first call. */
	readonly instructions?: string;
}

/** What `createEngine` gives back. It runs in a jailed child, one per bot; every value it sends is checked by the host. */
export interface PluginEngine {
	route(req: EngineRequest, ctx: EngineContext): Promise<EngineReply | null>;
	/**
	 * A picture under the data folder, for `imageRoute`; left out, every picture is a 404. The host asks only a GET. A picture
	 * is status 200, `body` its bytes (a `Uint8Array`), `headers['Content-Type']` one of {@link IMAGE_LIMITS} `types`, at most
	 * `bytes` long; any other status is a problem. The host checks all of it, sets every header it sends itself, and answers
	 * `If-None-Match` from the bytes.
	 */
	image?(req: { method: string; path: string }): EngineReply | Promise<EngineReply>;
	/** What a chip says now, or why it cannot go. Every `ref` shape the plugin ever made is answered or refused, never thrown at. */
	resolve(kind: string, ref: unknown): ResolveAnswer | Promise<ResolveAnswer>;
	readonly tools: EngineTools;
	/** Every change to the data, from anyone (another writer on the folder included). Returns the stop. */
	watch(onChange: (ref: Ref) => void): () => void;
}

/**
 * The most bytes one answer of the engine may hold as JSON (a route's, a tool's, a resolve's, a tool list's). An answer over it
 * is answered by the host as too large (a problem, a tool refusal, an unreadable chip), and the engine keeps running.
 */
export const REPLY_LIMITS = {
	bytes: 1048576,
} as const;

/** A picture's limits: its size and the content types it may name. */
export const IMAGE_LIMITS = {
	bytes: 8388608,
	types: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'],
} as const;

/** What the host gives `createEngine`, every member. `flags` are the plugin row's `engineFlags`. */
export interface PluginEngineOptions {
	/** The data folder's real path: the only place the engine writes. */
	dir: string;
	/** The bot's name, for anything the plugin shows in place of `dir`. */
	name: () => string;
	/** A line for the engine's log. */
	warn: (message: string) => void;
	flags: Readonly<Record<string, boolean>>;
}

/** The engine module's one export. */
export type CreateEngine = (options: PluginEngineOptions) => PluginEngine;

/* ── The manifest ─────────────────────────────────────────────────────────────────────────────────────────────────── */

export interface ToolDecl {
	name: string;
	/** The words key of its description. */
	words: string;
	/** JSON Schema; the engine checks every input against it itself. */
	input: { type: string; [keyword: string]: unknown };
	writes: boolean;
}

export interface ChipDecl {
	kind: string;
	words: string;
}

export type SettingDecl =
	| { key: string; type: 'choice'; options: string[]; default: string; words: string }
	| { key: string; type: 'switch'; default: boolean; words: string };

/** `manifest.json`, read before anything of the plugin loads. Text is always a words key of `words`, never the text. */
export interface PluginManifest {
	id: string;
	name: string;
	version: string;
	seam: number;
	/** A name from the app's own icon list; one the app lacks draws its plugin glyph. */
	icon?: string;
	/** The prefix every selector of its stylesheets starts with (`.<scope>`), and of every custom property they read
	 *  (`--<scope>-`); absent, its id. Lowercase letters and digits, 2 to 16, never `host` or `ui`, never another plugin's. */
	scope?: string;
	/** `fonts`: the `.woff2` faces its sheets declare (`docs/plugins.md` § A guest in the app's page, Fonts). */
	view: { module: string; styles: string[]; export: string; fonts?: string[] };
	engine: { module: string; export: string };
	chips: ChipDecl[];
	tools: ToolDecl[];
	settings?: SettingDecl[];
	skill: string;
	words: string;
	/** The words keys a change line may name (see {@link ChangeMeta}), each starting `<id>.`. */
	changeWords?: string[];
}

/** The most bytes a `skill.md` may hold unless the plugin's row grants more: it rides every turn while the plugin is on. */
export const SKILL_BYTES = 8192;
/** The most bytes one font file a plugin brings may hold: a whole variable face fits well under it. */
export const FONT_BYTES = 512 * 1024;

/**
 * A file of the plugin folder: the sha256 of each BotVolt source file the plugin carries a copy of, by its path in BotVolt. A
 * copy of code the plugin runs (the Markdown parser) is held equal by BotVolt's tests; the entry for this file is a record of
 * what the plugin was built against, never compared.
 */
export const VENDORED_FILE = 'vendored.json';
export type Vendored = Readonly<Record<string, string>>;

/* ── The change line ──────────────────────────────────────────────────────────────────────────────────────────────── */

/** The `_meta` key of a tool result that names what the call changed. */
export const CHANGE_META = 'plugin/change';

/**
 * What a write says it changed, under {@link CHANGE_META}: a words key of the plugin's (one its manifest's `changeWords`
 * lists), whose text may hold `{count}` and `{subject}`; the count; the subject (a date, a title); and what a click reveals.
 */
export interface ChangeMeta {
	words: string;
	count: number;
	subject: string;
	reveal?: Ref;
}

/** The `plugin_change` event body the engine stores for a {@link ChangeMeta}: `v` first, then `plugin`, then the meta's own. */
export interface StoredChange {
	v: 2;
	plugin: string;
	words: string;
	count: number;
	subject: string;
	reveal?: Ref;
}

/** The bounds of a change. A meta outside them records nothing. */
export const CHANGE_LIMITS = {
	/** A whole number from 0. */
	maxCount: 1000000,
	/** No control or format character (Unicode `Cc` and `Cf`: C0, DEL, C1, bidi controls, zero-width marks). */
	subjectChars: 120,
} as const;

/**
 * THE CONTRACT'S WORKED EXAMPLE, the fixture both halves test against (R8): a plugin `example` whose manifest's `changeWords` is
 * `['example.change.edited']` writes {@link CHANGE_EXAMPLES} `meta`; the engine stores exactly `stored`; each of `none`
 * stores nothing.
 */
export const CHANGE_EXAMPLES = {
	meta: { [CHANGE_META]: { words: 'example.change.edited', count: 2, subject: 'plans', reveal: { date: '2026-11-07', key: 'a1b2c3d4-0' } } },
	stored: '{"v":2,"plugin":"example","words":"example.change.edited","count":2,"subject":"plans","reveal":{"date":"2026-11-07","key":"a1b2c3d4-0"}}',
	none: [
		{},
		{ [CHANGE_META]: 'edited' },
		{ [CHANGE_META]: { words: 'other.change.edited', count: 1, subject: 'plans' } },
		{ [CHANGE_META]: { words: 'example.change.unlisted', count: 1, subject: 'plans' } },
		{ [CHANGE_META]: { words: 'example.change.edited', count: -1, subject: 'plans' } },
		{ [CHANGE_META]: { words: 'example.change.edited', count: 1.5, subject: 'plans' } },
		{ [CHANGE_META]: { words: 'example.change.edited', count: 1, subject: 'x'.repeat(121) } },
		{ [CHANGE_META]: { words: 'example.change.edited', count: 1, subject: 'plans\u0007' } },
		{ [CHANGE_META]: { words: 'example.change.edited', count: 1, subject: 'plans', reveal: { Date: '2026-11-07' } } },
	],
} as const;

/* ── Host styling ─────────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * Every custom property a host may set for a plugin to read, on the view's root or above it, each a finished value for the
 * mode the root is in. Any of them may be unset: the plugin then uses its own. A plugin reads these and its own
 * `--<scope>-*`, and declares none of these. Contrast is APCA Lc, measured in each mode the host gives; a pair the host leaves
 * half unset counts the plugin's own value for the other half.
 */
export const HOST_PROPERTIES = [
	'--host-font', // the text face, a font-family list; no tier
	'--host-font-mono', // the face of code and figures, a font-family list; no tier
	'--host-text-scale', // the plugin's text size, a number; no tier
	'--host-accent', // the selection, the active state, a ring; a primary fill when no accent-fill is set; no tier of its own
	'--host-accent-strong', // the accent where it carries text, and the fill's hover when none is set; Lc 45 as text on surface and canvas
	'--host-accent-fill', // a primary button's fill; carries on-accent at Lc 60
	'--host-accent-fill-hover', // that fill under the pointer; carries on-accent at Lc 60
	'--host-on-accent', // text and icons on the fill and its hover; Lc 60 on each
	'--host-secondary', // a second hue beside the accent, for small marks and short text (times, ticks, bullets, quote bars); Lc 45 as text on surface and canvas
	'--host-secondary-fill', // a fill in the second hue, under a mark drawn in on-accent (a ticked box); carries on-accent at Lc 60
	'--host-canvas', // the ground behind containers; carries ink and ink-muted at Lc 60
	'--host-surface', // containers, cards, menus; carries ink and ink-muted at Lc 60
	'--host-surface-sunken', // wells and fields; carries ink and ink-muted at Lc 60
	'--host-ink', // body and strong text; Lc 60 on canvas, surface and sunken
	'--host-ink-muted', // secondary text; Lc 60 on canvas, surface and sunken
	'--host-line', // hairlines and borders; no tier, faint by design
	'--host-line-strong', // borders that must be seen; no tier
	'--host-focus', // the focus ring, the accent when unset; Lc 30 on surface and canvas
	'--host-color-scheme', // light, dark, or both (the system's), for the root's color-scheme; no tier
] as const;

export type HostProperty = (typeof HOST_PROPERTIES)[number];
