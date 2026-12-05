import { citeDate, citeDateNumeric } from "./citation";

export type SourceId = "dle" | "dpd" | "damer" | "tdhle" | "corde" | "crea";

/** CREA's annotated corpus can search a word as a lemma (every form) or as one form. */
export type CreaField = "lema" | "forma";

export interface CiteContext {
	/** The page on screen. */
	url: string;
	date: Date;
	/** The edition the page states ("24" for the DLE's "24.ª edición"), when it states one. */
	edition?: string;
}

export interface Source {
	readonly id: SourceId;
	/** Short name, shown on the tab. */
	readonly label: string;
	/** Full name, shown as the tab's tooltip and in settings. */
	readonly title: string;
	/** Drawn by the plugin from the site's page, on desktop and mobile alike. */
	readonly native: boolean;
	/** The page shown before any search. */
	readonly home: string;
	/** The page for one word. Corpora have none: they are searched through their own forms. */
	readonly wordUrl?: (word: string) => string;
	/** The citation the source asks for (its own "cómo citar" where it gives one), in Markdown. */
	readonly cite: (context: CiteContext) => string;
}

const path = (word: string) => encodeURIComponent(word.trim());

/**
 * CORDE's search page sends its form in ISO-8859-1, so a query URL has to encode the word
 * the same way: "corazón" is "coraz%F3n", not UTF-8's "coraz%C3%B3n".
 */
export function latin1Component(text: string): string {
	let out = "";
	for (const char of text) {
		const code = char.codePointAt(0) ?? 0;
		if (/[A-Za-z0-9\-_.!~*'()]/.test(char)) out += char;
		else if (code < 256) out += "%" + code.toString(16).toUpperCase().padStart(2, "0");
		else out += encodeURIComponent(`&#${code};`);
	}
	return out;
}

export const CORDE_SEARCH = "https://corpus.rae.es/cordenet.html";
export const CREA_START = "https://apps2.rae.es/CREA/view/inicioExterno.view";

/** CORDE's own query, as its search form sends it; the years narrow it to a span. */
export function cordeQueryUrl(word: string, fromYear = "", toYear = ""): string {
	const year = (value: string) => (/^\d{1,4}$/.test(value.trim()) ? value.trim() : "");
	const params: [string, string][] = [
		["MfcISAPICommand", "buscar"],
		["tradQuery", "1"],
		["destino", "1"],
		["texto", latin1Component(word.trim())],
		["autor", ""],
		["titulo", ""],
		["ano1", year(fromYear)],
		["ano2", year(toYear)],
		["medio", "1000"],
		["pais", "1000"],
		["tema", "1000"],
	];
	return "https://corpus.rae.es/cgi-bin/crpsrvEx.dll?" + params.map(([k, v]) => `${k}=${v}`).join("&");
}

export const SOURCES: readonly Source[] = [
	{
		id: "dle",
		label: "DLE",
		title: "Diccionario de la lengua española",
		native: false,
		home: "https://dle.rae.es/",
		wordUrl: (word) => `https://dle.rae.es/${path(word)}`,
		cite: ({ url, date, edition = "24" }) =>
			`REAL ACADEMIA ESPAÑOLA: *Diccionario de la lengua española*, ${edition}.ª ed., \\[versión ${edition} en línea\\]. <${url}> \\[${citeDate(date)}\\].`,
	},
	{
		id: "dpd",
		label: "DPD",
		title: "Diccionario panhispánico de dudas",
		native: false,
		home: "https://www.rae.es/dpd/",
		wordUrl: (word) => `https://www.rae.es/dpd/${path(word)}`,
		cite: ({ url, date, edition = "2" }) =>
			`Real Academia Española y Asociación de Academias de la Lengua Española: *Diccionario panhispánico de dudas (DPD)* \\[en línea\\], <${url}>, ${edition}.ª edición. \\[Consulta: ${citeDateNumeric(date)}\\].`,
	},
	{
		id: "damer",
		label: "DAMER",
		title: "Diccionario de americanismos",
		native: true,
		home: "https://www.asale.org/damer/",
		wordUrl: (word) => `https://www.asale.org/damer/${path(word)}`,
		cite: ({ url, date }) =>
			`ASOCIACIÓN DE ACADEMIAS DE LA LENGUA ESPAÑOLA: *Diccionario de americanismos* \\[en línea\\]. <${url}> \\[${citeDate(date)}\\].`,
	},
	{
		id: "tdhle",
		label: "TDHLE",
		title: "Tesoro de los diccionarios históricos de la lengua española",
		native: false,
		home: "https://www.rae.es/tdhle/",
		wordUrl: (word) => `https://www.rae.es/tdhle/${path(word)}`,
		cite: ({ url, date }) =>
			`REAL ACADEMIA ESPAÑOLA: *Tesoro de los diccionarios históricos de la lengua española* \\[en línea\\]. <${url}> \\[${citeDate(date)}\\].`,
	},
	{
		id: "corde",
		label: "CORDE",
		title: "Corpus diacrónico del español",
		native: false,
		home: CORDE_SEARCH,
		cite: ({ date }) =>
			`REAL ACADEMIA ESPAÑOLA: Banco de datos (CORDE) \\[en línea\\]. *Corpus diacrónico del español*. <http://www.rae.es> \\[${citeDate(date)}\\].`,
	},
	{
		id: "crea",
		label: "CREA",
		title: "Corpus de referencia del español actual (versión anotada)",
		native: false,
		home: CREA_START,
		cite: ({ date }) =>
			`REAL ACADEMIA ESPAÑOLA: Banco de datos (CREA. Versión anotada) \\[en línea\\]. *Corpus de referencia del español actual*. <http://www.rae.es> \\[${citeDate(date)}\\].`,
	},
];

export function sourceById(id: string): Source | undefined {
	return SOURCES.find((source) => source.id === id);
}

export function isSourceId(id: unknown): id is SourceId {
	return typeof id === "string" && SOURCES.some((source) => source.id === id);
}
