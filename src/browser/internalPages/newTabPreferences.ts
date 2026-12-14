export const searchEngines = [
	{ id: "google", name: "Google", url: "https://www.google.com/search?q=" },
	{ id: "duckduckgo", name: "DuckDuckGo", url: "https://duckduckgo.com/?q=" },
	{ id: "bing", name: "Bing", url: "https://www.bing.com/search?q=" },
	{ id: "brave", name: "Brave", url: "https://search.brave.com/search?q=" },
	{
		id: "startpage",
		name: "Startpage",
		url: "https://www.startpage.com/sp/search?query="
	},
	{ id: "ecosia", name: "Ecosia", url: "https://www.ecosia.org/search?q=" },
	{ id: "qwant", name: "Qwant", url: "https://www.qwant.com/?q=" },
	{ id: "yahoo", name: "Yahoo", url: "https://search.yahoo.com/search?p=" }
] as const;

export type SearchEngineId = (typeof searchEngines)[number]["id"];

export type Shortcut = {
	id: string;
	name: string;
	url: string;
};

export type NewTabPreferences = {
	engine: SearchEngineId;
	shortcuts: Shortcut[];
};

export const normalizeShortcutUrl = ( value: string ): string | undefined => {
	try {
		const input = value.trim();
		if ( !input || /\s/.test( input ) ) return;
		const hasPort = /^[^/:]+:\d+(?:[/?#]|$)/.test( input );
		const hasScheme = /^[a-z][a-z\d+.-]*:/i.test( input ) && !hasPort;
		const url = new URL(
			hasScheme ? input : `https://${input}`
		);
		if ( url.protocol !== "https:" && url.protocol !== "http:" ) return;
		if ( !url.hostname || url.username || url.password ) return;
		return url.href;
	} catch {}
};

export const normalizeNewTab = ( value: unknown ): NewTabPreferences => {
	const saved = value as Partial<NewTabPreferences> | null;
	const seen = new Set<string>();
	const shortcuts = Array.isArray( saved?.shortcuts )
		? saved.shortcuts.flatMap(( shortcut: unknown ) => {
			if ( !shortcut || typeof shortcut !== "object" ) return [];
			const entry = shortcut as Partial<Shortcut>;
			if (
				typeof entry.id !== "string"
				|| !entry.id
				|| seen.has( entry.id )
				|| typeof entry.name !== "string"
				|| !entry.name.trim()
				|| typeof entry.url !== "string"
			) return [];
			const url = normalizeShortcutUrl( entry.url );
			if ( !url ) return [];
			seen.add( entry.id );
			return [{
				id: entry.id,
				name: entry.name.trim().slice( 0, 60 ),
				url
			}];
		})
		: [];

	return {
		engine: searchEngines.find(( engine ) => engine.id === saved?.engine )?.id
			?? "google",
		shortcuts
	};
};

export const searchDestination = ( value: string, engine: SearchEngineId ) => {
	const input = value.trim();
	if ( !input ) return;
	if (
		/^(https?:\/\/|localhost(?:[:/]|$)|[^\s/]+\.[^\s/]+(?:[/:]|$))/i.test(
			input
		)
	) {
		const url = normalizeShortcutUrl( input );
		if ( url ) return url;
	}
	const provider = searchEngines.find(( provider ) => provider.id === engine )!;
	return `${provider.url}${encodeURIComponent( input )}`;
};
