import { requestUrl } from "obsidian";

const BASE = "https://www.asale.org/damer";

export interface DamerPage {
	word: string;
	url: string;
	/** The <entry> elements of the page; empty when the word is not in the dictionary. */
	entries: Element[];
	/** The entries the site suggests instead, when the word is not in the dictionary. */
	related: string[];
}

export function damerUrl(word: string): string {
	return `${BASE}/${encodeURIComponent(word.trim())}`;
}

/** One page of the Diccionario de americanismos, as the site serves it to a reader. */
export async function fetchDamer(word: string): Promise<DamerPage> {
	const url = damerUrl(word);
	const response = await requestUrl({ url, throw: false });
	if (response.status !== 200) {
		throw new Error(`The DAMER answered ${response.status} for ${url}`);
	}
	const doc = new DOMParser().parseFromString(response.text, "text/html");
	const results = doc.getElementById("resultados");
	if (!results) {
		throw new Error("The DAMER page has no results section; the site may have changed");
	}
	const entries = Array.from(results.getElementsByTagName("entry"));
	const related = Array.from(results.querySelectorAll(".item-list a"))
		.map((link) => link.textContent?.trim() ?? "")
		.filter((text) => text.length > 0);
	return { word: word.trim(), url, entries, related };
}

/** The site's own autocomplete: up to ten headwords that start with the prefix. */
export async function fetchDamerSuggestions(prefix: string): Promise<string[]> {
	const response = await requestUrl({
		url: `${BASE}/srv/keys?q=${encodeURIComponent(prefix)}`,
		throw: false,
	});
	if (response.status !== 200) return [];
	let data: unknown;
	try {
		data = JSON.parse(response.text);
	} catch {
		return [];
	}
	if (!Array.isArray(data)) return [];
	return data.filter((item): item is string => typeof item === "string").slice(0, 10);
}

/** The word a link of the dictionary points to: "bacano" or "/damer/guagua". */
function linkedWord(href: string | null, text: string): string {
	const last = (href ?? "").split("/").filter(Boolean).pop();
	if (!last) return text.trim();
	try {
		return decodeURIComponent(last).trim();
	} catch {
		return last.trim();
	}
}

/**
 * Copies the inline content of the site's markup into Obsidian's DOM, keeping text,
 * italics, bold and the links between entries, and dropping everything else.
 */
function appendInline(target: HTMLElement, from: Node, onWord: (word: string) => void): void {
	from.childNodes.forEach((child) => {
		if (child.nodeType === Node.TEXT_NODE) {
			target.appendText(child.textContent ?? "");
			return;
		}
		if (child.nodeType !== Node.ELEMENT_NODE) return;
		const element = child as Element;
		const tag = element.tagName.toLowerCase();
		if (tag === "a") {
			const text = element.textContent ?? "";
			const word = linkedWord(element.getAttribute("href"), text);
			const link = target.createEl("a", {
				cls: "etymol-damer-link",
				text,
				attr: { role: "link", tabindex: "0", "aria-label": `Look up ${word}` },
			});
			link.addEventListener("click", (event) => {
				event.preventDefault();
				onWord(word);
			});
			link.addEventListener("keydown", (event) => {
				if (event.key === "Enter") onWord(word);
			});
			return;
		}
		const classes = element.classList;
		let next = target;
		if (tag === "i" || tag === "em") next = target.createEl("em");
		else if (tag === "b" || tag === "strong" || classes.contains("da3") || classes.contains("da8")) {
			next = target.createEl("strong");
		} else if (classes.contains("da0") || classes.contains("da9")) {
			next = target.createSpan({ cls: "etymol-damer-gloss" });
		} else if (classes.contains("da1")) {
			next = target.createSpan({ cls: "etymol-damer-origin" });
		}
		appendInline(next, element, onWord);
	});
}

function renderEntry(target: HTMLElement, entry: Element, onWord: (word: string) => void): void {
	for (const row of Array.from(entry.querySelectorAll("tr"))) {
		const cells = Array.from(row.children).filter((cell) => cell.tagName.toLowerCase() === "td");
		const heading = cells.find((cell) => cell.classList.contains("da2"));
		if (heading) {
			// The headword, or the heading of a group of senses ("I. (De or. quech.).").
			const isHeadword = heading.querySelector(".da8") !== null;
			appendInline(
				target.createDiv({ cls: isHeadword ? "etymol-damer-headword" : "etymol-damer-group" }),
				heading,
				onWord,
			);
			continue;
		}
		const numbered = cells.filter((cell) => cell.classList.contains("da7"));
		const body = cells[cells.length - 1];
		if (!body || numbered.includes(body) || !body.textContent?.trim()) continue;
		const depth = Math.max(0, cells.indexOf(numbered[0] ?? body) - 1);
		const sense = target.createDiv({ cls: `etymol-damer-sense etymol-damer-depth-${Math.min(depth, 2)}` });
		const number = numbered.map((cell) => cell.textContent?.trim() ?? "").filter(Boolean).join(" ");
		if (number) sense.createSpan({ cls: "etymol-damer-number", text: number });
		appendInline(sense.createSpan({ cls: "etymol-damer-definition" }), body, onWord);
	}
}

/** Draws a DAMER page in the panel; links between entries look the linked word up. */
export function renderDamer(container: HTMLElement, page: DamerPage, onWord: (word: string) => void): void {
	container.empty();
	if (page.entries.length === 0) {
		container.createEl("p", { cls: "etymol-damer-missing", text: `No entry for «${page.word}» in the DAMER.` });
		if (page.related.length > 0) {
			container.createEl("p", { text: "Related entries:" });
			const list = container.createEl("ul", { cls: "etymol-damer-related" });
			for (const word of page.related) {
				const link = list.createEl("li").createEl("a", {
					cls: "etymol-damer-link",
					text: word,
					attr: { role: "link", tabindex: "0" },
				});
				link.addEventListener("click", (event) => {
					event.preventDefault();
					onWord(word);
				});
			}
		}
		return;
	}
	for (const entry of page.entries) {
		renderEntry(container.createDiv({ cls: "etymol-damer-entry" }), entry, onWord);
	}
	container.createDiv({
		cls: "etymol-damer-credit",
		text: "Diccionario de americanismos © 2010 Asociación de Academias de la Lengua Española",
	});
}
