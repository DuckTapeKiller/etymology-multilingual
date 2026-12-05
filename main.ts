import { Plugin, type WorkspaceLeaf } from "obsidian";
import {
	EtymologyPluginSettings,
	DEFAULT_SETTINGS,
	SupportedLanguage,
} from "./types";
import { EtymologySettingTab } from "./settings";
import { LanguagePromptModal } from "./modals/LanguagePromptModal";
import { EtymologyLookupModal } from "./modals/EtymologyLookupModal";
import { EtymologyCache } from "./util/cache";
import { getSelectedText } from "./util/getSelectedText";
import { ellipsis } from "./util/ellipsis";
import { CONSULTA_VIEW, ConsultaView } from "./consulta/ConsultaView";
import { SOURCES, isSourceId, sourceById, type SourceId } from "./consulta/sources";
import { canShowSites } from "./consulta/webview";

export default class EtymologyLookupPlugin extends Plugin {
	settings: EtymologyPluginSettings = DEFAULT_SETTINGS;
	cache: EtymologyCache = new EtymologyCache();

	async onload() {
		await this.loadSettings();

		this.registerView(CONSULTA_VIEW, (leaf) => new ConsultaView(leaf, this));

		this.addSettingTab(new EtymologySettingTab(this.app, this));

		// Add ribbon icon for etymology lookup
		this.addRibbonIcon("bird", "Etymology lookup", () => {
			const selection = getSelectedText(this.app);
			this.startLookup(selection);
		});

		this.addRibbonIcon("library", "Open Consulta", () => {
			void this.openConsulta(getSelectedText(this.app));
		});

		// Add command for etymology search
		this.addCommand({
			id: "search",
			name: "Search etymology",
			callback: () => {
				const selection = getSelectedText(this.app);
				this.startLookup(selection);
			},
		});

		this.addCommand({
			id: "open-consulta",
			name: "Open Consulta",
			callback: () => {
				void this.openConsulta();
			},
		});

		for (const source of SOURCES) {
			this.addCommand({
				id: `consulta-${source.id}`,
				name: `Look up selection in ${source.label}`,
				callback: () => {
					void this.openConsulta(getSelectedText(this.app), source.id);
				},
			});
		}

		// Register context menu event
		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu, editor) => {
				const selection = editor.getSelection();
				if (selection) {
					menu.addItem((item) => {
						item.setTitle(
							`Get etymology of "${ellipsis(selection, 18)}"`,
						).onClick(() => {
							this.startLookup(selection);
						});
					});
					const source = sourceById(this.settings.consultaSource);
					menu.addItem((item) => {
						item.setTitle(
							`Look up "${ellipsis(selection, 18)}" in ${source?.label ?? "Consulta"}`,
						).onClick(() => {
							void this.openConsulta(selection, this.settings.consultaSource);
						});
					});
				}
			}),
		);
	}

	onunload() {
		this.cache.clear();
	}

	async loadSettings() {
		const data = (await this.loadData()) as Partial<EtymologyPluginSettings> | null;
		this.settings = { ...DEFAULT_SETTINGS, ...(data ?? {}) };
		if (!isSourceId(this.settings.consultaSource)) {
			this.settings.consultaSource = DEFAULT_SETTINGS.consultaSource;
		}
		this.cache = new EtymologyCache(
			this.settings.cacheDurationMinutes,
		);
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.cache.updateTTL(this.settings.cacheDurationMinutes);
	}

	/**
	 * Opens the Consulta panel in the right sidebar, or brings it forward, and looks the word up
	 * in the given source (by default the one on screen).
	 */
	async openConsulta(word?: string, source?: SourceId): Promise<void> {
		const { workspace } = this.app;
		const open = workspace.getLeavesOfType(CONSULTA_VIEW);
		let leaf: WorkspaceLeaf | null = open.length > 0 ? open[0] : null;
		if (!leaf) {
			leaf = workspace.getRightLeaf(false);
			if (!leaf) return;
			await leaf.setViewState({ type: CONSULTA_VIEW, active: true });
		}
		await workspace.revealLeaf(leaf);
		const view = leaf.view;
		if (!(view instanceof ConsultaView)) return;
		if (word?.trim()) {
			await view.lookUp(word, source);
			return;
		}
		if (source) await view.show(source);
		view.focusSearch();
	}

	private startLookup(selection: string | undefined) {
		if (!selection) return;

		if (this.settings.defaultLanguage !== "ask") {
			this.openEtymologyModal(
				selection,
				this.settings.defaultLanguage,
			);
			return;
		}

		new LanguagePromptModal(
			this.app,
			selection,
			(lang: SupportedLanguage) => {
				this.openEtymologyModal(selection, lang);
			},
		).open();
	}

	private openEtymologyModal(word: string, lang: SupportedLanguage) {
		new EtymologyLookupModal(
			this.app,
			word,
			lang,
			this.cache,
			this.settings,
			(lookup, source) => {
				if (canShowSites()) {
					void this.openConsulta(lookup, source);
					return;
				}
				const url = sourceById(source)?.wordUrl?.(lookup);
				if (url) window.open(url);
			},
		).open();
	}
}
