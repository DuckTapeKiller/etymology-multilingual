import type { SourceId } from "./consulta/sources";

export type SupportedLanguage = "en" | "es" | "fr";

export interface Entry {
	term: string;
	def: string;
	path: string;
	id: string;
}

export interface EtymologyResult {
	source: string;
	content: string | null;
	/** A dictionary read in the Consulta panel instead: the result offers to open the word there. */
	consulta?: SourceId;
}

export interface EtymologyPluginSettings {
	defaultLanguage: SupportedLanguage | "ask";
	dictionaryFolder: string;
	dictionaryProperty: string;
	cacheDurationMinutes: number;
	/** The source the Consulta panel opens on, and the editor menu looks words up in. */
	consultaSource: SourceId;
}

export const DEFAULT_SETTINGS: EtymologyPluginSettings = {
	defaultLanguage: "ask",
	dictionaryFolder: "",
	dictionaryProperty: "Etimología",
	cacheDurationMinutes: 30,
	consultaSource: "dle",
};

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
	en: "English",
	es: "Español",
	fr: "Français",
};
