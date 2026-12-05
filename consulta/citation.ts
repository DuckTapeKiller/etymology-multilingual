const MONTHS = [
	"enero",
	"febrero",
	"marzo",
	"abril",
	"mayo",
	"junio",
	"julio",
	"agosto",
	"septiembre",
	"octubre",
	"noviembre",
	"diciembre",
];

/** The date of consultation as the RAE writes it: "5 de diciembre de 2026". */
export function citeDate(date: Date): string {
	return `${date.getDate()} de ${MONTHS[date.getMonth()]} de ${date.getFullYear()}`;
}

/** The date of consultation as the DPD asks for it: "05/12/2026". */
export function citeDateNumeric(date: Date): string {
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/**
 * A passage as a Markdown blockquote, followed by its citation inside the same quote.
 * Blank lines inside the passage stay inside the quote.
 */
export function quoteBlock(passage: string, citation: string): string {
	const lines = passage
		.replace(/\r\n?/g, "\n")
		.trim()
		.split("\n")
		.map((line) => (line.trim() ? `> ${line.trimEnd()}` : ">"));
	return `${lines.join("\n")}\n>\n> ${citation}\n`;
}
