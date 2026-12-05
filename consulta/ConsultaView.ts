import {
	AbstractInputSuggest,
	ItemView,
	MarkdownView,
	Notice,
	setIcon,
	type App,
	type Editor,
	type IconName,
	type WorkspaceLeaf,
} from "obsidian";
import type EtymologyLookupPlugin from "../main";
import { quoteBlock } from "./citation";
import { damerUrl, fetchDamer, fetchDamerSuggestions, renderDamer } from "./damer";
import {
	CREA_START,
	SOURCES,
	cordeQueryUrl,
	sourceById,
	type CreaField,
	type Source,
	type SourceId,
} from "./sources";
import { canShowSites, onWebview, type WebviewTag } from "./webview";

export const CONSULTA_VIEW = "etymology-multilingual-consulta";

/** One persistent browser session for every RAE page, so the sites' browser check is passed once. */
const PARTITION = "persist:etymology-multilingual-rae";

/** The title of Cloudflare's "checking your browser" page, in Spanish and in English. */
const CHECK_TITLE = /^(un momento|just a moment)/i;

const delay = (ms: number) =>
	new Promise<void>((resolve) => {
		window.setTimeout(resolve, ms);
	});

/** CREA's search page: fills the lemma or form box of the first row and presses its own Concordance button. */
function creaSearchScript(word: string, field: CreaField): string {
	return `(() => {
		const word = ${JSON.stringify(word)};
		const field = ${JSON.stringify(field)};
		const other = field === "lema" ? "forma" : "lema";
		const box = (name) => document.querySelector("input[name$='__row0:asyncTable:0:" + name + "']");
		const button = document.querySelector("[name$='ListaCompleja:commandButtonConcor']");
		const target = box(field);
		if (target && button) {
			const clear = box(other);
			if (clear) { clear.value = ""; clear.dispatchEvent(new Event("change", { bubbles: true })); }
			target.focus();
			target.value = word;
			target.dispatchEvent(new Event("input", { bubbles: true }));
			target.dispatchEvent(new Event("change", { bubbles: true }));
			button.click();
			return "searched";
		}
		if (/inicioExterno/.test(location.pathname)) {
			const enter = document.querySelector("button, input[type=submit], input[type=button]");
			if (enter) { enter.click(); return "entered"; }
		}
		return "no-form";
	})()`;
}

/**
 * CORDE's result summary: asks the site for the concordances, as its own button does. With too
 * many documents CORDE shows no examples ("No se puede Recuperar"), and asking anyway is refused.
 */
const CORDE_CONCORDANCES = `(() => {
	if (/No se puede Recuperar/i.test(document.body.innerText)) return "too-many";
	const form = Array.from(document.forms).find((f) => f.elements["MfcISAPICommand"] && f.elements["MfcISAPICommand"].value === "visualizar");
	if (!form) return "no-results";
	if (form.elements["tipo1"]) form.elements["tipo1"].value = "4";
	const button = form.querySelector("input[type=submit], input[type=image], button");
	if (button) button.click(); else form.submit();
	return "shown";
})()`;

/** The text selected in the page, or in one of its own frames (the TDHLE shows its scans in one). */
const SELECTION = `(() => {
	const own = window.getSelection() ? window.getSelection().toString() : "";
	if (own.trim()) return own;
	for (const frame of Array.from(document.querySelectorAll("iframe"))) {
		try {
			const selection = frame.contentWindow.getSelection();
			const text = selection ? selection.toString() : "";
			if (text.trim()) return text;
		} catch (error) {
			// A frame from another site keeps its selection to itself.
		}
	}
	return "";
})()`;

/** The DLE and the DPD state their edition on every page ("24.ª edición"); the citation names it. */
const EDITION = `(() => {
	const match = document.body.innerText.match(/(\\d+)\\.ª edición/);
	return match ? match[1] : "";
})()`;

/** A URL as a reader writes it: "…/tdhle/caimán", not "…/tdhle/caim%C3%A1n". Spaces stay encoded. */
function readableUrl(url: string): string {
	try {
		return decodeURI(url).replace(/ /g, "%20");
	} catch {
		return url;
	}
}

interface Page {
	readonly source: Source;
	readonly el: HTMLElement;
	webview?: WebviewTag;
	/** Electron accepts calls on a webview only after its first dom-ready. */
	ready: boolean;
	/** The word this page shows. */
	word: string;
	/** A message for the status line (a failure, or CORDE's "too many documents") until the next load. */
	message?: string;
}

/** The site's own autocomplete, while the DAMER is the source on screen. */
class DamerSuggest extends AbstractInputSuggest<string> {
	private ticket = 0;

	constructor(
		app: App,
		inputEl: HTMLInputElement,
		private readonly active: () => boolean,
		private readonly pick: (word: string) => void,
	) {
		super(app, inputEl);
	}

	async getSuggestions(query: string): Promise<string[]> {
		const ticket = ++this.ticket;
		const prefix = query.trim();
		if (!this.active() || prefix.length < 2) return [];
		// One request when typing pauses, not one per key.
		await delay(250);
		if (ticket !== this.ticket) return [];
		return fetchDamerSuggestions(prefix);
	}

	renderSuggestion(word: string, el: HTMLElement): void {
		el.setText(word);
	}

	selectSuggestion(word: string): void {
		this.setValue(word);
		this.close();
		this.pick(word);
	}
}

export class ConsultaView extends ItemView {
	private current: SourceId;
	private word = "";
	private creaField: CreaField = "lema";
	private readonly pages = new Map<SourceId, Page>();
	private readonly tabs = new Map<SourceId, HTMLElement>();
	private input: HTMLInputElement | null = null;
	private fieldSelect: HTMLSelectElement | null = null;
	private yearsEl: HTMLElement | null = null;
	private fromYear: HTMLInputElement | null = null;
	private toYear: HTMLInputElement | null = null;
	private statusEl: HTMLElement | null = null;
	private bodyEl: HTMLElement | null = null;
	private readonly buttons = new Map<string, HTMLElement>();
	private suggest: DamerSuggest | null = null;
	/** A lookup asked for before the panel was drawn. */
	private pending: { word: string; source?: SourceId } | null = null;

	constructor(
		leaf: WorkspaceLeaf,
		private readonly plugin: EtymologyLookupPlugin,
	) {
		super(leaf);
		this.current = plugin.settings.consultaSource;
	}

	getViewType(): string {
		return CONSULTA_VIEW;
	}

	getDisplayText(): string {
		return "Consulta";
	}

	getIcon(): IconName {
		return "library";
	}

	async onOpen(): Promise<void> {
		const root = this.contentEl;
		root.empty();
		root.addClass("etymol-consulta");

		const tabsEl = root.createDiv({ cls: "etymol-consulta-tabs" });
		for (const source of SOURCES) {
			const tab = tabsEl.createEl("button", {
				cls: "etymol-consulta-tab",
				text: source.label,
				attr: { "aria-label": source.title },
			});
			tab.addEventListener("click", () => {
				// A word typed but not yet looked up is looked up in the dictionary picked.
				const typed = this.input?.value.trim() ?? "";
				if (typed && typed !== this.word) void this.lookUp(typed, source.id);
				else void this.select(source.id, true);
			});
			this.tabs.set(source.id, tab);
		}

		const searchEl = root.createDiv({ cls: "etymol-consulta-search" });
		const input = searchEl.createEl("input", {
			type: "search",
			attr: { placeholder: "Word", spellcheck: "false", "aria-label": "Word to look up" },
		});
		input.addEventListener("keydown", (event) => {
			if (event.key === "Enter" && !event.isComposing) {
				event.preventDefault();
				void this.lookUp(input.value);
			}
		});
		this.input = input;
		this.suggest = new DamerSuggest(
			this.app,
			input,
			() => this.current === "damer",
			(word) => {
				void this.lookUp(word);
			},
		);

		const fieldSelect = searchEl.createEl("select", {
			cls: "dropdown etymol-consulta-field",
			attr: { "aria-label": "Search CREA by" },
		});
		fieldSelect.createEl("option", { value: "lema", text: "Lemma" });
		fieldSelect.createEl("option", { value: "forma", text: "Form" });
		fieldSelect.addEventListener("change", () => {
			this.creaField = fieldSelect.value === "forma" ? "forma" : "lema";
		});
		this.fieldSelect = fieldSelect;

		const years = searchEl.createDiv({ cls: "etymol-consulta-years" });
		const yearBox = (label: string) => {
			const box = years.createEl("input", {
				type: "text",
				attr: { inputmode: "numeric", maxlength: "4", placeholder: label, "aria-label": `${label} year (CORDE)` },
			});
			box.addEventListener("keydown", (event) => {
				if (event.key === "Enter" && !event.isComposing) {
					event.preventDefault();
					void this.lookUp(input.value);
				}
			});
			return box;
		};
		this.fromYear = yearBox("From");
		this.toYear = yearBox("To");
		this.yearsEl = years;

		const go = searchEl.createEl("button", { cls: "mod-cta", text: "Look up" });
		go.addEventListener("click", () => {
			void this.lookUp(input.value);
		});

		const toolbar = root.createDiv({ cls: "etymol-consulta-toolbar" });
		this.iconButton(toolbar, "back", "arrow-left", "Back", (webview) => {
			webview.goBack();
		});
		this.iconButton(toolbar, "forward", "arrow-right", "Forward", (webview) => {
			webview.goForward();
		});
		this.iconButton(toolbar, "reload", "rotate-cw", "Reload", (webview) => {
			webview.reload();
		});
		this.actionButton(toolbar, "browser", "external-link", "Open in browser", () => {
			window.open(this.currentUrl(this.pageFor(this.current)));
		});
		toolbar.createDiv({ cls: "etymol-consulta-spacer" });
		this.actionButton(toolbar, "cite", "bookmark-plus", "Insert citation in the note", () => {
			void this.insertCitation();
		});
		this.actionButton(toolbar, "quote", "quote", "Insert the selected passage as a quote", () => {
			void this.insertQuote();
		});

		this.statusEl = root.createDiv({ cls: "etymol-consulta-status" });
		this.bodyEl = root.createDiv({ cls: "etymol-consulta-body" });

		await this.select(this.current, false);
		const pending = this.pending;
		this.pending = null;
		if (pending) await this.lookUp(pending.word, pending.source);
	}

	onClose(): Promise<void> {
		// Removing the webviews from the page closes their pages; the cookies stay in the partition.
		this.pages.clear();
		this.tabs.clear();
		this.buttons.clear();
		this.contentEl.empty();
		return Promise.resolve();
	}

	/** Shows a source; with no word, its own start page. */
	async show(source: SourceId): Promise<void> {
		if (!this.bodyEl) {
			this.current = source;
			return;
		}
		await this.select(source, true);
	}

	/** Puts the cursor in the search box, ready for a word. */
	focusSearch(): void {
		this.input?.focus();
	}

	/** Looks a word up in a source (by default the one on screen). */
	async lookUp(word: string, source?: SourceId): Promise<void> {
		const clean = word.trim().replace(/\s+/g, " ");
		if (!clean) return;
		if (!this.bodyEl || !this.input) {
			this.pending = { word: clean, source };
			if (source) this.current = source;
			return;
		}
		this.suggest?.close();
		this.word = clean;
		this.input.value = clean;
		await this.select(source ?? this.current, false);
		await this.search(this.pageFor(this.current), clean);
	}

	// ---------- sources and pages ----------

	private async select(id: SourceId, load: boolean): Promise<void> {
		this.current = id;
		for (const [tabId, tab] of this.tabs) tab.toggleClass("is-active", tabId === id);
		const page = this.pageFor(id);
		for (const other of this.pages.values()) other.el.toggleClass("is-hidden", other !== page);
		this.fieldSelect?.toggleClass("is-hidden", id !== "crea");
		this.yearsEl?.toggleClass("is-hidden", id !== "corde");
		this.refresh(page);
		if (!load) return;
		if (this.word && page.word !== this.word) await this.search(page, this.word);
		else if (!page.word && !page.webview) this.showHome(page);
	}

	private pageFor(id: SourceId): Page {
		const existing = this.pages.get(id);
		if (existing) return existing;
		const source = sourceById(id) ?? SOURCES[0];
		const el = (this.bodyEl ?? this.contentEl).createDiv({ cls: "etymol-consulta-page" });
		if (source.native) el.addClass("etymol-consulta-native");
		const page: Page = { source, el, ready: false, word: "" };
		this.pages.set(id, page);
		this.showHint(page);
		return page;
	}

	private showHint(page: Page): void {
		page.el.empty();
		const hint = page.el.createDiv({ cls: "etymol-consulta-hint" });
		hint.createEl("p", { cls: "etymol-consulta-hint-title", text: page.source.title });
		hint.createEl("p", { text: "Type a word above and press Enter, or select a word in a note and use the command." });
	}

	private showHome(page: Page): void {
		if (page.source.native) return;
		if (!canShowSites()) {
			this.showBrowserCard(page, page.source.home);
			return;
		}
		this.navigate(page, page.source.home);
	}

	private async search(page: Page, word: string): Promise<void> {
		page.word = word;
		page.message = undefined;
		this.refresh(page);
		const { source } = page;
		if (source.native) {
			await this.showDamer(page, word);
			return;
		}
		if (!canShowSites()) {
			this.showBrowserCard(page, this.urlFor(source, word));
			return;
		}
		if (source.id === "crea") {
			await this.searchCrea(page, word);
			return;
		}
		this.navigate(page, this.urlFor(source, word));
		if (source.id === "corde") await this.showCordeConcordances(page, word);
	}

	private urlFor(source: Source, word: string): string {
		if (source.id === "corde") return cordeQueryUrl(word, this.fromYear?.value, this.toYear?.value);
		return source.wordUrl?.(word) ?? source.home;
	}

	private currentUrl(page: Page): string {
		if (page.webview && page.ready) {
			const url = page.webview.getURL();
			if (url) return url;
		}
		return page.word ? this.urlFor(page.source, page.word) : page.source.home;
	}

	// ---------- the browser view (desktop) ----------

	private navigate(page: Page, url: string): void {
		page.message = undefined;
		const webview = page.webview;
		if (!webview) {
			this.createWebview(page, url);
			return;
		}
		if (!page.ready) {
			webview.setAttribute("src", url);
			return;
		}
		webview.loadURL(url).catch(() => {
			// A failed load is reported by did-fail-load; an interrupted one needs no report.
		});
	}

	private createWebview(page: Page, url: string): WebviewTag {
		page.el.empty();
		// The partition has to be set before the first navigation, so both go in at creation.
		const webview = createEl("webview", { attr: { partition: PARTITION, src: url } });
		page.el.appendChild(webview);
		page.webview = webview;
		page.ready = false;
		onWebview(webview, "dom-ready", () => {
			page.ready = true;
			this.refresh(page);
		});
		onWebview(webview, "did-start-loading", () => {
			page.message = undefined;
			this.refresh(page);
		});
		onWebview(webview, "did-stop-loading", () => {
			this.refresh(page);
		});
		onWebview(webview, "did-navigate", () => {
			this.refresh(page);
		});
		onWebview(webview, "did-navigate-in-page", () => {
			this.refresh(page);
		});
		onWebview(webview, "page-title-updated", () => {
			this.refresh(page);
		});
		onWebview(webview, "did-fail-load", (event) => {
			// -3 is a load replaced by another, which is also how the browser check hands over to the page.
			if (!event.isMainFrame || event.errorCode === -3) return;
			page.message = `The page did not load (${event.errorDescription || event.errorCode}).`;
			this.refresh(page);
		});
		return webview;
	}

	/** Waits until the page has loaded and is past the browser check. */
	private async settled(page: Page, timeoutMs = 45000): Promise<boolean> {
		const start = Date.now();
		await delay(400);
		while (Date.now() - start < timeoutMs) {
			const webview = page.webview;
			if (!webview || this.pages.get(page.source.id) !== page) return false;
			if (page.ready && !webview.isLoading() && !CHECK_TITLE.test(webview.getTitle())) return true;
			await delay(250);
		}
		return false;
	}

	private async searchCrea(page: Page, word: string): Promise<void> {
		const webview = page.webview ?? this.createWebview(page, CREA_START);
		for (let step = 0; step < 4; step++) {
			if (!(await this.settled(page))) break;
			if (page.word !== word) return;
			const result = await webview.executeJavaScript(creaSearchScript(word, this.creaField));
			if (result === "searched") return;
			if (result !== "entered") this.navigate(page, CREA_START);
		}
		if (page.word !== word) return;
		page.message = "CREA's search form did not answer; use the form on the page.";
		this.refresh(page);
	}

	private async showCordeConcordances(page: Page, word: string): Promise<void> {
		if (!(await this.settled(page)) || page.word !== word || !page.webview) return;
		const result = await page.webview.executeJavaScript(CORDE_CONCORDANCES);
		if (result === "too-many") {
			page.message = "CORDE finds too many documents to show examples. Narrow the search to a span of years, or use CORDE's own form.";
			this.refresh(page);
		}
	}

	// ---------- DAMER, drawn by the plugin ----------

	private async showDamer(page: Page, word: string): Promise<void> {
		page.el.empty();
		page.el.createDiv({ cls: "etymol-spinner etymol-consulta-spinner" });
		this.setStatus(page, "Loading…");
		try {
			const result = await fetchDamer(word);
			if (page.word !== word) return;
			renderDamer(page.el, result, (next) => {
				void this.lookUp(next, "damer");
			});
		} catch (error) {
			if (page.word !== word) return;
			page.el.empty();
			page.el.createEl("p", {
				cls: "etymol-error",
				text: "Could not reach the DAMER. Are you connected to the internet?",
			});
			console.error("Consulta: DAMER lookup failed", error);
		}
		this.refresh(page);
	}

	// ---------- mobile ----------

	private showBrowserCard(page: Page, url: string): void {
		page.el.empty();
		const card = page.el.createDiv({ cls: "etymol-consulta-card" });
		card.createEl("p", { cls: "etymol-consulta-hint-title", text: page.source.title });
		card.createEl("p", {
			text: "The RAE's sites only open inside Obsidian on desktop. Here they open in your browser.",
		});
		const button = card.createEl("button", { cls: "mod-cta", text: "Open in browser" });
		button.addEventListener("click", () => {
			window.open(url);
		});
	}

	// ---------- toolbar and status ----------

	private iconButton(
		parent: HTMLElement,
		key: string,
		icon: IconName,
		label: string,
		run: (webview: WebviewTag) => void,
	): void {
		this.actionButton(parent, key, icon, label, () => {
			const page = this.pageFor(this.current);
			if (page.webview && page.ready) run(page.webview);
		});
	}

	private actionButton(parent: HTMLElement, key: string, icon: IconName, label: string, run: () => void): void {
		const button = parent.createDiv({
			cls: "clickable-icon etymol-consulta-button",
			attr: { "aria-label": label, role: "button", tabindex: "0" },
		});
		setIcon(button, icon);
		button.addEventListener("click", () => {
			if (!button.hasClass("is-disabled")) run();
		});
		button.addEventListener("keydown", (event) => {
			if ((event.key === "Enter" || event.key === " ") && !button.hasClass("is-disabled")) {
				event.preventDefault();
				run();
			}
		});
		this.buttons.set(key, button);
	}

	private setEnabled(key: string, enabled: boolean): void {
		const button = this.buttons.get(key);
		if (!button) return;
		button.toggleClass("is-disabled", !enabled);
		button.setAttr("aria-disabled", enabled ? "false" : "true");
	}

	private refresh(page: Page): void {
		if (page.source.id !== this.current) return;
		const webview = page.webview && page.ready ? page.webview : null;
		this.setEnabled("back", webview?.canGoBack() ?? false);
		this.setEnabled("forward", webview?.canGoForward() ?? false);
		this.setEnabled("reload", webview !== null);
		this.setEnabled("browser", true);
		const hasContent = webview !== null || (page.source.native && page.word !== "");
		this.setEnabled("cite", hasContent);
		this.setEnabled("quote", hasContent);
		this.setStatus(page, this.statusFor(page));
	}

	private statusFor(page: Page): string {
		if (page.message) return page.message;
		const webview = page.webview;
		if (!webview) return "";
		if (!page.ready) return "Loading…";
		if (CHECK_TITLE.test(webview.getTitle())) {
			return "The site is checking the browser. The first time this takes a few seconds; if a checkbox appears, tick it.";
		}
		return webview.isLoading() ? "Loading…" : "";
	}

	private setStatus(page: Page, text: string): void {
		if (page.source.id !== this.current || !this.statusEl) return;
		this.statusEl.setText(text);
		this.statusEl.toggleClass("is-hidden", text === "");
	}

	// ---------- into the note ----------

	/** The note to write into: the last one active in the main area. */
	private targetEditor(): Editor | null {
		const leaf = this.app.workspace.getMostRecentLeaf();
		return leaf?.view instanceof MarkdownView ? leaf.view.editor : null;
	}

	/** Inserts a block (a quote) on lines of its own, with one blank line before and after it. */
	private insertBlock(editor: Editor, block: string): void {
		const from = editor.getCursor("from");
		const to = editor.getCursor("to");
		const textBefore = editor.getLine(from.line).slice(0, from.ch);
		const textAfter = editor.getLine(to.line).slice(to.ch);
		let before = "";
		if (textBefore.trim()) before = "\n\n";
		else if (from.line > 0 && editor.getLine(from.line - 1).trim()) before = "\n";
		// The block ends with a line break; text after the cursor, or the end of the note, needs one more
		// for the blank line. Otherwise the line's own break supplies it.
		const isLastLine = to.line >= editor.lineCount() - 1;
		const after = textAfter.trim() || isLastLine ? "\n" : "";
		editor.replaceSelection(`${before}${block}${after}`);
	}

	private async citation(page: Page): Promise<string> {
		let edition: string | undefined;
		if ((page.source.id === "dle" || page.source.id === "dpd") && page.webview && page.ready) {
			const found = await page.webview.executeJavaScript(EDITION);
			if (typeof found === "string" && found) edition = found;
		}
		const url = page.source.native && page.word ? damerUrl(page.word) : this.currentUrl(page);
		return page.source.cite({ url: readableUrl(url), date: new Date(), edition });
	}

	private async selectedPassage(page: Page): Promise<string> {
		if (page.webview && page.ready) {
			const text = await page.webview.executeJavaScript(SELECTION);
			return typeof text === "string" ? text : "";
		}
		const selection = page.el.win.getSelection();
		if (selection && page.el.contains(selection.anchorNode)) return selection.toString();
		return "";
	}

	private async insertCitation(): Promise<void> {
		const page = this.pageFor(this.current);
		const editor = this.targetEditor();
		if (!editor) {
			new Notice("Open a note first: the citation goes where its cursor is.");
			return;
		}
		editor.replaceSelection(await this.citation(page));
		new Notice("Citation inserted.");
	}

	private async insertQuote(): Promise<void> {
		const page = this.pageFor(this.current);
		const passage = (await this.selectedPassage(page)).trim();
		if (!passage) {
			new Notice("Select a passage in the panel first.");
			return;
		}
		const editor = this.targetEditor();
		if (!editor) {
			new Notice("Open a note first: the quote goes where its cursor is.");
			return;
		}
		this.insertBlock(editor, quoteBlock(passage, await this.citation(page)));
		new Notice("Quote inserted.");
	}
}
