import {
	App,
	Notice,
	PluginSettingTab,
	Setting,
	type SettingDefinitionItem,
} from "obsidian";
import { LANGUAGE_LABELS, SupportedLanguage } from "./types";
import { SOURCES, isSourceId } from "./consulta/sources";
import type EtymologyLookupPlugin from "./main";

/** One row of the settings, drawn the same way by both ways of showing them. */
interface Row {
	name: string;
	desc?: string;
	render: (setting: Setting) => void;
}

/** Rows under one heading. */
interface Section {
	heading?: string;
	rows: Row[];
}

export class EtymologySettingTab extends PluginSettingTab {
	plugin: EtymologyLookupPlugin;

	constructor(app: App, plugin: EtymologyLookupPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	// ---------- Obsidian 1.13 and later: Obsidian draws the rows, and can search them ----------

	getSettingDefinitions(): SettingDefinitionItem[] {
		return this.sections().map((section) => ({
			type: "group",
			heading: section.heading,
			items: section.rows.map((row) => ({
				name: row.name,
				desc: row.desc,
				render: (setting: Setting) => {
					this.draw(setting, row);
				},
			})),
		}));
	}

	// ---------- before Obsidian 1.13, which calls display() ----------

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		for (const section of this.sections()) {
			if (section.heading) new Setting(containerEl).setName(section.heading).setHeading();
			for (const row of section.rows) this.draw(new Setting(containerEl), row);
		}
	}

	private draw(setting: Setting, row: Row): void {
		setting.setName(row.name);
		if (row.desc) setting.setDesc(row.desc);
		row.render(setting);
	}

	// ---------- the rows ----------

	private sections(): Section[] {
		return [
			{ rows: this.lookupRows() },
			{ heading: "Dictionary integration", rows: this.dictionaryRows() },
			{ heading: "Consulta", rows: this.consultaRows() },
		];
	}

	private lookupRows(): Row[] {
		const settings = this.plugin.settings;
		return [
			{
				name: "Default language",
				desc: "Skip the language prompt and always search in this language.",
				render: (setting) => {
					setting.addDropdown((dropdown) => {
						dropdown.addOption("ask", "Always ask");
						(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).forEach((lang) => {
							dropdown.addOption(lang, LANGUAGE_LABELS[lang]);
						});
						dropdown.setValue(settings.defaultLanguage);
						dropdown.onChange(async (value) => {
							settings.defaultLanguage = value as SupportedLanguage | "ask";
							await this.plugin.saveSettings();
						});
					});
				},
			},
			{
				name: "Cache duration (minutes)",
				desc: "How long to keep etymology results in memory. Set to 0 to disable caching.",
				render: (setting) => {
					setting.addText((text) => {
						text.setPlaceholder("30");
						text.setValue(String(settings.cacheDurationMinutes));
						text.onChange(async (value) => {
							const num = parseInt(value, 10);
							if (!isNaN(num) && num >= 0) {
								settings.cacheDurationMinutes = num;
								await this.plugin.saveSettings();
							}
						});
					});
				},
			},
			{
				name: "Clear cache",
				desc: "Clear all cached etymology results from memory.",
				render: (setting) => {
					setting.addButton((button) => {
						button.setButtonText("Clear");
						button.onClick(() => {
							this.plugin.cache.clear();
							new Notice("Etymology cache cleared.");
						});
					});
				},
			},
		];
	}

	private dictionaryRows(): Row[] {
		const settings = this.plugin.settings;
		return [
			{
				name: "Dictionary folder",
				desc: 'Save etymologies straight into the frontmatter of your dictionary notes. This is the folder that holds them (e.g. "Diccionario"); leave it empty to turn this off.',
				render: (setting) => {
					setting.addText((text) => {
						text.setPlaceholder("path/to/dictionary");
						text.setValue(settings.dictionaryFolder);
						text.onChange(async (value) => {
							settings.dictionaryFolder = value.trim();
							await this.plugin.saveSettings();
						});
					});
				},
			},
			{
				name: "Dictionary property",
				desc: "The frontmatter property name where etymology will be saved.",
				render: (setting) => {
					setting.addText((text) => {
						text.setPlaceholder("Etimología");
						text.setValue(settings.dictionaryProperty);
						text.onChange(async (value) => {
							settings.dictionaryProperty = value.trim();
							await this.plugin.saveSettings();
						});
					});
				},
			},
		];
	}

	private consultaRows(): Row[] {
		const settings = this.plugin.settings;
		return [
			{
				name: "Default source",
				desc: "The dictionary or corpus the Consulta panel opens on, and the one the editor menu looks words up in.",
				render: (setting) => {
					setting.addDropdown((dropdown) => {
						for (const source of SOURCES) {
							dropdown.addOption(source.id, `${source.label}: ${source.title}`);
						}
						dropdown.setValue(settings.consultaSource);
						dropdown.onChange(async (value) => {
							if (!isSourceId(value)) return;
							settings.consultaSource = value;
							await this.plugin.saveSettings();
						});
					});
				},
			},
		];
	}
}
