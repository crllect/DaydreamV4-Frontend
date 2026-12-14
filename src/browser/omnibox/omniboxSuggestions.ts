import { internalPages, pagePath } from "../internalPages/internalPages";

export type OmniboxSuggestion = {
	id: string;
	title: string;
	detail: string;
	destination: string;
	kind: "page" | "search";
};

export type OmniboxProvider = (
	query: string,
	signal: AbortSignal
) => Promise<OmniboxSuggestion[]>;

const staticSuggestions: OmniboxSuggestion[] = internalPages.map((
	page
) => ({
	id: page.id,
	title: page.title,
	detail: pagePath( page.id ),
	destination: pagePath( page.id ),
	kind: "page"
}));

export const placeholderOmniboxProvider: OmniboxProvider = async (
	query,
	signal
) => {
	if ( signal.aborted ) return [];
	const input = query.trim();
	const needle = input.toLowerCase();
	const pages = staticSuggestions.filter(( suggestion ) =>
		`${suggestion.title} ${suggestion.detail}`.toLowerCase().includes(
			needle
		)
	);
	const destination = input;
	// Don't echo the current location or a page the list already contains:
	// the input entry is only useful when it would go somewhere new.
	const current = globalThis.location?.href;
	const alreadyListed = pages.some(( page ) => page.destination === destination);
	return [
		...( destination && destination !== current && !alreadyListed
			? [{
				id: "input",
				title: input,
				detail: "Search Daydream",
				destination,
				kind: "search" as const
			}]
			: [] ),
		...pages
	]
		.slice( 0, 7 );
};
