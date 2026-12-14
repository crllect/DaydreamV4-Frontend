export type InternalPageId =
	| "newtab"
	| "directory"
	| "settings"
	| "history"
	| "downloads"
	| "bookmarks";

export type LogicalTarget = {
	kind: "internal";
	page: InternalPageId;
	url: string;
} | { kind: "external"; url: string };

export type ResolveResult = { status: "resolved"; target: LogicalTarget } | {
	status: "denied" | "unavailable";
	code: string;
	message: string;
};

export type ProtocolIndex = { resolveURL( value: string ): ResolveResult };
export type SearchProvider = { buildURL( query: string ): string };
