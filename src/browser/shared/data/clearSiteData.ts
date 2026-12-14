import { LEGACY_SESSION_KEY, LEGACY_WALLPAPER_KEY } from "./legacySession";

export const BOOKMARK_WRITERS_LOCK = "daydream:bookmark-writers:v1";

/** The callback owns the exclusive lease through both reset and exact-key cleanup. */
export const withSiteDataResetLease = <T>(
	operation: ( clear: () => Promise<string[]> ) => Promise<T>
): Promise<T> =>
	navigator.locks.request( BOOKMARK_WRITERS_LOCK, async () => {
		let active = true;
		try {
			return await operation(() => {
				if ( !active ) throw Error( "Reset cleanup lease expired" );
				return clearSiteDataUnderLease();
			});
		} finally {
			active = false;
		}
	});

/** Explicit reset only. No origin-wide enumeration, cookies, caches or sweeps. */
const clearSiteDataUnderLease = async (): Promise<string[]> => {
	const failures: string[] = [];
	for (
		const key of [
			LEGACY_SESSION_KEY,
			LEGACY_WALLPAPER_KEY,
			"daydream-bookmark-library"
		]
	) {
		try {
			localStorage.removeItem( key );
			if ( localStorage.getItem( key ) !== null ) {
				throw Error( "Key retained" );
			}
		} catch {
			failures.push( `Local storage: ${key}` );
		}
	}
	return failures;
};

export const clearSiteData = (): Promise<string[]> =>
	withSiteDataResetLease(( clear ) => clear() );
