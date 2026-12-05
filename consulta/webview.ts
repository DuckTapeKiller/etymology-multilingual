import { Platform } from "obsidian";

/**
 * Obsidian's desktop app runs on Electron with the <webview> tag enabled (its own Web viewer is
 * built on it). These are the parts of Electron's WebviewTag that the Consulta panel uses.
 */
export interface WebviewTag extends HTMLElement {
	loadURL(url: string): Promise<void>;
	getURL(): string;
	getTitle(): string;
	isLoading(): boolean;
	canGoBack(): boolean;
	canGoForward(): boolean;
	goBack(): void;
	goForward(): void;
	reload(): void;
	stop(): void;
	executeJavaScript(code: string, userGesture?: boolean): Promise<unknown>;
}

/**
 * Whether the RAE's pages can be shown inside Obsidian: only the desktop app has the <webview>
 * tag. Obsidian's mobile emulation on desktop counts as mobile, so it tests the mobile path.
 */
export function canShowSites(): boolean {
	return Platform.isDesktopApp && !Platform.isMobile;
}

/** The webview events the panel listens to, with the fields it reads. */
export interface WebviewEvents {
	"did-start-loading": Event;
	"did-stop-loading": Event;
	"dom-ready": Event;
	"did-navigate": Event & { url: string; httpResponseCode: number };
	"did-navigate-in-page": Event & { url: string; isMainFrame: boolean };
	"page-title-updated": Event & { title: string };
	"did-fail-load": Event & {
		errorCode: number;
		errorDescription: string;
		validatedURL: string;
		isMainFrame: boolean;
	};
}

export function onWebview<K extends keyof WebviewEvents>(
	webview: WebviewTag,
	type: K,
	listener: (event: WebviewEvents[K]) => void,
): void {
	webview.addEventListener(type, (event) => {
		listener(event as WebviewEvents[K]);
	});
}

declare global {
	interface HTMLElementTagNameMap {
		webview: WebviewTag;
	}
}
