import { fetchEnglishEtymology } from "../fetchers/english";
import { clearMockPages, setMockPage } from "../__mocks__/obsidian";

const BASE = "https://www.etymonline.com";

/** A search page in Etymonline's markup, with a cross-reference link the search must skip. */
function searchPage(words: string[]): string {
	const links = words.map((word) => `<a href="/word/${word}"><span>${word}</span></a>`).join("");
	return `<html><body>${links}<a class="crossreference" href="/word/skipped"><span>skipped</span></a></body></html>`;
}

function wordPage(text: string): string {
	return `<html><body><section class="-mt-4 -mb-2 lg:-mb-2"><p>${text}</p><p>Second paragraph.</p></section></body></html>`;
}

describe("Etymology search", () => {
	afterEach(() => {
		clearMockPages();
	});

	test("returns at most five entries, with their definitions", async () => {
		const words = ["something", "some", "thing", "somewhat", "somehow", "someone", "somewhere"];
		setMockPage(`${BASE}/search?q=something`, searchPage(words));
		for (const word of words) setMockPage(`${BASE}/word/${word}`, wordPage(`Origin of ${word}.`));

		const entries = await fetchEnglishEtymology("something");

		expect(entries).toHaveLength(5);
		expect(entries.map((entry) => entry.term)).toEqual(words.slice(0, 5));
		expect(entries[0]).toEqual({
			term: "something",
			def: "Origin of something.\n\nSecond paragraph.",
			path: "/word/something",
			id: "something",
		});
	});

	test("keeps an entry whose page cannot be read, without its definition", async () => {
		setMockPage(`${BASE}/search?q=lost`, searchPage(["lost"]));

		const entries = await fetchEnglishEtymology("lost");

		expect(entries).toEqual([
			{ term: "lost", def: "Definition unavailable", path: "/word/lost", id: "lost" },
		]);
	});
});
