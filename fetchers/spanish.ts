import { fetchPageArrayBuffer } from "./shared";
import { EtymologyResult } from "../types";
import { cleanText } from "../util/cleanText";

export async function fetchSpanishEtymology(
	word: string,
): Promise<EtymologyResult[]> {
	const deChile = await fetchDeChile(word);

	// The RAE's sites answer any request that does not come from a browser with Cloudflare's
	// browser check (HTTP 403), so the DPD and the DLE cannot be fetched here. They are read in
	// the Consulta panel, a browser view, and the results offer to open the word there.
	return [
		{ source: "DPD (RAE)", content: null, consulta: "dpd" },
		{ source: "DLE (RAE)", content: null, consulta: "dle" },
		{ source: "Diccionario Etimológico de Chile", content: deChile },
	];
}

async function fetchDeChile(word: string): Promise<string | null> {
	try {
		const url = `https://etimologias.dechile.net/?${encodeURIComponent(word)}`;
		const buffer = await fetchPageArrayBuffer(url, "es");
		const text = new TextDecoder("windows-1252").decode(
			new Uint8Array(buffer),
		);

		const parser = new DOMParser();
		const doc = parser.parseFromString(text, "text/html");

		const h3Elements = Array.from(doc.querySelectorAll("h3"));
		let targetH3: Element | null = null;

		for (const h3 of h3Elements) {
			if (h3.textContent?.trim().toLowerCase() === word.toLowerCase()) {
				targetH3 = h3;
				break;
			}
		}

		if (!targetH3) return null;

		const etymologyTexts: string[] = [];
		let sibling = targetH3.nextElementSibling;

		while (sibling && sibling.tagName.toLowerCase() === "p") {
			const siblingText = sibling.textContent?.trim();
			if (siblingText) etymologyTexts.push(cleanText(siblingText));
			sibling = sibling.nextElementSibling;
		}

		if (etymologyTexts.length === 0) return null;

		return etymologyTexts.join("\n\n");
	} catch (error) {
		console.error(
			"Error fetching Spanish etymology from DeChile:",
			error,
		);
		return null;
	}
}
