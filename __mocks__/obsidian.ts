export interface RequestUrlParam {
	url: string;
	headers?: Record<string, string>;
	throw?: boolean;
}

export interface RequestUrlResponse {
	status: number;
	text: string;
	arrayBuffer: ArrayBuffer;
}

/** The pages the tests serve in place of the network, by URL. */
const pages = new Map<string, string>();

export function setMockPage(url: string, html: string): void {
	pages.set(url, html);
}

export function clearMockPages(): void {
	pages.clear();
}

/** Stands in for Obsidian's requestUrl, so the tests run offline on the pages they provide. */
export function requestUrl(request: RequestUrlParam): Promise<RequestUrlResponse> {
	const html = pages.get(request.url);
	if (html === undefined) {
		return Promise.reject(new Error(`No mock page for ${request.url}`));
	}
	const bytes = new TextEncoder().encode(html);
	return Promise.resolve({ status: 200, text: html, arrayBuffer: bytes.buffer });
}
