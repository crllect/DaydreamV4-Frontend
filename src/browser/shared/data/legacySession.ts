import { isCustomThemeImage } from "@browser/appearance/customTheme";
import { normalizeLegacySession, validateSession } from "./sessionSchema";
import type { BrowserSession } from "./sessionSchema";

export type LegacyCandidate = { session: BrowserSession };
export type LegacyReadResult = { status: "absent" } | {
	status: "candidate";
	value: LegacyCandidate;
} | { status: "error"; code: "UNREADABLE" | "CORRUPT"; message: string };

export const LEGACY_SESSION_KEY = "delete-ts-later-pls-remember-its-temporary";
export const LEGACY_WALLPAPER_KEY = `${LEGACY_SESSION_KEY}:wallpaper`;

/** Read-only migration input, never an alternate persistence authority. */
export function readLegacySession (
	storage: Pick<Storage, "getItem">
): LegacyReadResult {
	let text: string | null, wallpaper: string | null;
	try {
		text = storage.getItem( LEGACY_SESSION_KEY );
		wallpaper = storage.getItem( LEGACY_WALLPAPER_KEY );
	} catch {
		return {
			status: "error",
			code: "UNREADABLE",
			message: "Legacy browser storage is unreadable"
		};
	}
	if ( text === null && !wallpaper ) return { status: "absent" };
	try {
		if ( text === null ) throw Error( "Orphan wallpaper" );
		const saved = JSON.parse( text );
		// The supported V4 source was unversioned. An explicit discriminator is
		// not permission to repair a different/newer schema into that format.
		if (
			saved
			&& typeof saved === "object"
			&& [ "version", "schemaVersion", "schema" ].some(( key ) =>
				Object.hasOwn( saved, key )
			)
		) throw Error( "Unsupported legacy schema" );
		const session = normalizeLegacySession( saved );
		if ( !session ) throw Error( "Not a V4 legacy session" );
		if ( wallpaper && !session.theme.custom.backgroundImage ) {
			if ( !isCustomThemeImage( wallpaper ) ) {
				throw Error( "Invalid wallpaper" );
			}
			session.theme.custom.backgroundImage = wallpaper;
		}
		return {
			status: "candidate",
			value: { session: validateSession( session ) }
		};
	} catch {
		return {
			status: "error",
			code: "CORRUPT",
			message: "Legacy browser session is corrupt or unsupported"
		};
	}
}
