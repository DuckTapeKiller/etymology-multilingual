import { App, Modal, Notice, setIcon, type IconName } from "obsidian";
import {
	SupportedLanguage,
	Entry,
	EtymologyResult,
	EtymologyPluginSettings,
} from "../types";
import { fetchEnglishEtymology, BASE_URL } from "../fetchers/english";
import { fetchSpanishEtymology } from "../fetchers/spanish";
import { fetchFrenchEtymology } from "../fetchers/french";
import { EtymologyCache } from "../util/cache";
import { saveEtymologyToDictionary } from "../util/dictionaryUtils";
import { sourceById, type SourceId } from "../consulta/sources";
import { canShowSites } from "../consulta/webview";

export class EtymologyLookupModal extends Modal {
	private word: string;
	private lang: SupportedLanguage;
	private cache: EtymologyCache;
	private settings: EtymologyPluginSettings;
	private openConsulta: (word: string, source: SourceId) => void;

	constructor(
		app: App,
		word: string,
		lang: SupportedLanguage,
		cache: EtymologyCache,
		settings: EtymologyPluginSettings,
		openConsulta: (word: string, source: SourceId) => void,
	) {
		super(app);
		this.word = word;
		this.lang = lang;
		this.cache = cache;
		this.settings = settings;
		this.openConsulta = openConsulta;
	}

	async onOpen() {
		const { contentEl, modalEl } = this;
		contentEl.addClass("etymol-modal-content");
		modalEl.addClass("etymol-modal");

		// Show loading spinner with bird icon
		const loadingEl = contentEl.createDiv({ cls: "etymol-loading" });
		const loadingIconEl = loadingEl.createDiv({ cls: "etymol-modal-icon" });
		setIcon(loadingIconEl, "bird");
		loadingEl.createDiv({ cls: "etymol-spinner" });
		loadingEl.createEl("p", {
			text: "Searching...",
			cls: "etymol-loading-text",
		});

		const searchTerm = this.word.trim().toLowerCase();
		const cacheKey = `${this.lang}:${searchTerm}`;

		try {
			if (this.lang === "en") {
				let entries = this.cache.get<Entry[]>(cacheKey);
				if (!entries) {
					entries = await fetchEnglishEtymology(searchTerm);
					this.cache.set(cacheKey, entries);
				}
				contentEl.empty();
				contentEl.addClass("etymol-modal-content");
				this.addBirdIcon(contentEl);
				this.renderEnglishResults(entries, searchTerm);
			} else if (this.lang === "es") {
				let results = this.cache.get<EtymologyResult[]>(cacheKey);
				if (!results) {
					results = await fetchSpanishEtymology(searchTerm);
					this.cache.set(cacheKey, results);
				}
				contentEl.empty();
				contentEl.addClass("etymol-modal-content");
				this.addBirdIcon(contentEl);
				this.renderMultiSourceResults(
					results,
					searchTerm,
					"No se ha encontrado la etimología.",
				);
			} else if (this.lang === "fr") {
				let results = this.cache.get<EtymologyResult[]>(cacheKey);
				if (!results) {
					results = await fetchFrenchEtymology(searchTerm);
					this.cache.set(cacheKey, results);
				}
				contentEl.empty();
				contentEl.addClass("etymol-modal-content");
				this.addBirdIcon(contentEl);
				this.renderMultiSourceResults(
					results,
					searchTerm,
					"Aucune étymologie trouvée.",
				);
			}
		} catch (error) {
			contentEl.empty();
			contentEl.addClass("etymol-modal-content");
			this.addBirdIcon(contentEl);
			contentEl.createEl("p", {
				text: "Search failed. Are you connected to the internet?",
				cls: "etymol-error",
			});
			console.error("Etymology lookup error:", error);
		}
	}

	private renderEnglishResults(entries: Entry[], searchTerm: string) {
		const { contentEl } = this;

		if (!entries.length) {
			contentEl.createEl("p", {
				text: "No etymology results found.",
			});
			return;
		}

		const infoSpan = contentEl.createSpan({ cls: "etymol-info" });
		infoSpan.appendText("Results from ");
		const linkEl = infoSpan.createEl("a");
		linkEl.href = `${BASE_URL}/search?q=${encodeURIComponent(searchTerm)}`;
		linkEl.innerText = "Online Etymology Dictionary";

		const listEl = contentEl.createEl("ul", { cls: "etymol-entries" });

		entries.forEach((entry) => {
			const itemEl = listEl.createEl("li", { cls: "etymol-entry" });

			itemEl.createEl("p", {
				text: entry.term,
				cls: "etymol-entry-title",
			});

			itemEl.createEl("p", {
				text: entry.def,
				cls: "etymol-entry-def",
			});

			const actionsEl = itemEl.createDiv({ cls: "etymol-actions" });
			this.addActionButtons(actionsEl, entry.def, searchTerm);
		});
	}

	private renderMultiSourceResults(
		results: EtymologyResult[],
		searchTerm: string,
		notFoundText: string,
	) {
		const { contentEl } = this;

		contentEl.createEl("h1", {
			text: searchTerm,
			cls: "etymol-word-heading",
		});

		results.forEach((result) => {
			contentEl.createEl("h3", {
				text: result.source,
				cls: "etymol-source-heading",
			});

			if (result.consulta) {
				this.renderConsultaLink(result.consulta, searchTerm);
				return;
			}

			const text = result.content ?? notFoundText;
			contentEl.createDiv({
				text,
				cls: "etymol-source-text",
			});

			if (result.content) {
				const actionsEl = contentEl.createDiv({
					cls: "etymol-actions",
				});
				this.addActionButtons(
					actionsEl,
					result.content,
					searchTerm,
				);
			}
		});
	}

	/** A dictionary that only opens in a browser view: offer to open the word in the Consulta panel. */
	private renderConsultaLink(source: SourceId, word: string) {
		const { contentEl } = this;
		const label = sourceById(source)?.label ?? source.toUpperCase();
		contentEl.createDiv({
			cls: "etymol-source-text etymol-source-note",
			text: canShowSites()
				? `The RAE only lets browsers read the ${label}. Open the entry in the Consulta panel, where you can quote it.`
				: `The RAE only lets browsers read the ${label}. Open the entry in your browser.`,
		});
		const actionsEl = contentEl.createDiv({ cls: "etymol-actions" });
		this.addButton(
			actionsEl,
			"library",
			canShowSites() ? `Open in ${label}` : "Open in browser",
			() => {
				this.openConsulta(word, source);
				this.close();
			},
		);
	}

	private addButton(
		container: HTMLElement,
		icon: IconName,
		label: string,
		onClick: () => void,
		extraCls = "",
	): HTMLButtonElement {
		const button = container.createEl("button", {
			cls: `etymol-action-btn ${extraCls}`.trim(),
		});
		setIcon(button.createSpan({ cls: "etymol-action-icon" }), icon);
		button.createSpan({ text: label });
		button.addEventListener("click", (e) => {
			e.stopPropagation();
			onClick();
		});
		return button;
	}

	private addActionButtons(
		container: HTMLElement,
		text: string,
		word: string,
	) {
		this.addButton(container, "copy", "Copy", () => {
			navigator.clipboard.writeText(text).then(
				() => {
					new Notice("Copied!");
				},
				() => {
					new Notice("Could not copy to the clipboard.");
				},
			);
		});

		this.addButton(container, "pen-line", "Paste at cursor", () => {
			const editor = this.app.workspace.activeEditor?.editor;
			if (editor) {
				editor.replaceSelection(text);
				new Notice("Inserted!");
				this.close();
			} else {
				new Notice("No active editor found.");
			}
		});

		// Save to dictionary button (only shown if dictionary folder is configured)
		if (this.settings.dictionaryFolder) {
			this.addButton(
				container,
				"book",
				"Save to dictionary",
				() => {
					void saveEtymologyToDictionary(
						this.app,
						word,
						text,
						this.settings.dictionaryFolder,
						this.settings.dictionaryProperty,
					);
				},
				"etymol-action-btn-save",
			);
		}
	}

	private addBirdIcon(container: HTMLElement) {
		const iconEl = container.createDiv({ cls: "etymol-modal-icon" });
		setIcon(iconEl, "bird");
	}

	onClose() {
		this.contentEl.empty();
	}
}
