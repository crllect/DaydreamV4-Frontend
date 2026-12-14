import { isCustomThemeImage } from "@browser/appearance/customTheme";
import type { BrowserStore } from "@browser/createBrowserStore";
import { isDataResetting } from "@browser/shared/data/dataResetLifecycle";
import { createEffect, createSignal, onCleanup } from "solid-js";
import { type BrowserSession, createDefaultSession, normalizeLegacySession, validateSession } from "./sessionSchema";
export {
	type BrowserSession,
	type SessionRecord,
	createDefaultSession,
	normalizeLegacySession,
	validateSession
} from "./sessionSchema";

const STORAGE_KEY = "delete-ts-later-pls-remember-its-temporary";
const WALLPAPER_KEY = `${STORAGE_KEY}:wallpaper`;
const SAVE_DELAY = 10000;

export const createSessionWriter = <T>(
	save: ( state: T ) => void,
	delay = SAVE_DELAY
) => {
	const [ error, setError ] = createSignal( "" );
	let pending: T | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;

	const flush = () => {
		clearTimeout( timer );
		timer = undefined;
		const state = pending;

		if ( state === undefined || isDataResetting() ) return;

		try {
			save( state );
			if ( pending === state ) pending = undefined;
			setError( "" );
		} catch ( failure ) {
			const quotaExceeded = failure instanceof DOMException
				&& failure.name === "QuotaExceededError";
			setError(
				quotaExceeded
					? "Your changes aren't saved because browser storage is full. Remove a custom background or close some tabs, then retry."
					: "Your changes couldn't be saved. Retry before closing or reloading this page."
			);
		}
	};

	const schedule = ( state: T ) => {
		if ( isDataResetting() ) return;
		pending = state;
		clearTimeout( timer );
		timer = setTimeout( flush, delay );
	};

	return { schedule, flush, error };
};

const readWallpaper = () => {
	try {
		return localStorage.getItem( WALLPAPER_KEY ) ?? "";
	} catch {
		return "";
	}
};

export const restoreSession = (): BrowserSession => {
	try {
		const saved = JSON.parse(
			localStorage.getItem( STORAGE_KEY ) ?? "null"
		);
		const hasNavigation = Array.isArray( saved?.tabs ) && saved.tabs.some(
			( tab: unknown ) =>
				tab
				&& typeof tab === "object"
				&& Object.hasOwn( tab, "navigation" )
		);
		const parsed = hasNavigation ? validateSession( saved ) : normalizeLegacySession( saved );

		if ( parsed ) {
			const wallpaper = readWallpaper();

			if (
				!parsed.theme.custom.backgroundImage
				&& isCustomThemeImage( wallpaper )
			) {
				parsed.theme.custom.backgroundImage = wallpaper;
			}

			return parsed;
		}
	} catch {}

	return createDefaultSession();
};

export const persistSession = ( store: BrowserStore ) => {
	const writer = createSessionWriter(( state: BrowserSession ) => {
		localStorage.setItem( STORAGE_KEY, JSON.stringify( state ) );
	}, 300 );
	createEffect(() => {
		const state: BrowserSession = {
			tabs: store.tabs(),
			groups: store.groups(),
			activeId: store.activeId(),
			vertical: store.vertical(),
			compactSidebar: store.compactSidebar(),
			sidebarWidth: store.sidebarWidth(),
			toolbar: store.toolbar(),
			theme: store.theme(),
			customization: store.customization(),
			newTab: store.newTabPreferences(),
			preferences: store.browserPreferences(),
			splits: store.splits()
		};
		if ( !store.isTabMoving() && !store.isResizing() ) writer.schedule( state );
	});
	window.addEventListener( "pagehide", writer.flush );
	onCleanup(() => {
		window.removeEventListener( "pagehide", writer.flush );
		writer.flush();
	});
	return { sessionSaveError: writer.error, retrySessionSave: writer.flush };
};
