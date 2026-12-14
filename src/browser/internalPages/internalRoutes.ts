import { isInternalPage, settingsPaths } from "@browser/shared/protocols/builtins";
import type { LogicalTarget } from "@browser/shared/protocols/types";

export const internalRoute = ( target: LogicalTarget ): string => {
	if ( target.kind !== "internal" ) {
		throw new Error( "Not an internal target" );
	}
	const url = new URL( target.url );
	if ( url.protocol !== "ddx:" || url.hostname !== target.page ) {
		throw new Error( "Invalid internal target" );
	}
	const route = `/${target.page}${
		url.pathname === "/" ? "" : url.pathname
	}${url.search}${url.hash}`;
	if ( !parseInternalRoute( route ) ) {
		throw new Error( "Unknown internal route" );
	}
	return route;
};

export const parseInternalRoute = ( value: string ) => {
	let url: URL;
	try {
		url = new URL( value, "https://internal.invalid" );
	} catch {
		return;
	}
	if ( url.origin !== "https://internal.invalid" ) return;
	const [ , page, section, ...extra ] = url.pathname.split( "/" );
	if (
		!isInternalPage( page )
		|| extra.length
		|| ( section
			&& ( page !== "settings"
				|| !settingsPaths.some(( path ) => path === section ) ))
	) return;
	return {
		page,
		section: section || "appearance",
		query: url.searchParams.get( "q" ) ?? ""
	};
};

export const internalHostURL = () =>
	new URL(
		`${import.meta.env.BASE_URL}pages/internal.html`,
		window.location.origin
	)
		.href;
