import { denied, hasInvalidURLCharacters } from "./protocolIndex";
import type { ProtocolIndex, ResolveResult, SearchProvider } from "./types";

export const resolveInput = (
	value: string,
	index: ProtocolIndex,
	search?: SearchProvider
): ResolveResult => {
	if ( hasInvalidURLCharacters( value ) ) {
		return denied( "INVALID_URL", "Invalid input characters" );
	}
	const input = value.trim();
	if ( !input ) return denied( "EMPTY_INPUT", "Enter an address or search" );
	const hostPort = /^(?:localhost|[^\s/:]+\.[^\s/:]+):\d+(?:[/?#]|$)/i.test(
		input
	);
	if ( !hostPort && /^[a-z][a-z\d+.-]*:/i.test( input ) ) {
		return index.resolveURL( input );
	}
	if ( input.startsWith( "/" ) ) return index.resolveURL( input );
	if (
		hostPort
		|| /^(?:localhost|\[[a-f\d:]+\]|[^\s/:]+\.[^\s/:]+)(?:[/?#]|$)/i
			.test( input )
	) {
		return index.resolveURL( `https://${input}` );
	}
	if ( !search ) {
		return {
			status: "unavailable",
			code: "SEARCH_UNAVAILABLE",
			message: "No search provider configured"
		};
	}
	try {
		const result = index.resolveURL( search.buildURL( input ) );
		return result.status === "resolved" && result.target.kind === "external" ? result : denied(
			"INVALID_SEARCH_URL",
			"Search provider must return an HTTP(S) document URL"
		);
	} catch {
		return denied(
			"INVALID_SEARCH_URL",
			"Search provider failed to build a URL"
		);
	}
};
