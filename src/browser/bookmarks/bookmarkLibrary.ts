import { createEffect, createSignal, onCleanup, onMount } from "solid-js";
import { type Shortcut, normalizeShortcutUrl } from "../internalPages/newTabPreferences";
import { BOOKMARK_WRITERS_LOCK } from "../shared/data/clearSiteData";
import { createDataResetGuard, isDataResetting } from "../shared/data/dataResetLifecycle";
import { normalizeFolderParents } from "./bookmarkTree";

export type BookmarkItem = Shortcut & { folderId?: string };
export type BookmarkFolder = { id: string; name: string; parentId?: string };
export type BookmarkLibrary = {
	items: BookmarkItem[];
	folders: BookmarkFolder[];
	barOrder?: string[];
};

const storageKey = "daydream-bookmark-library";

export const parseBookmarkLibrary = ( value: unknown ): BookmarkLibrary => {
	if ( !value || typeof value !== "object" ) {
		throw new Error( "Choose a valid bookmarks file." );
	}
	const saved = value as Partial<BookmarkLibrary>;
	if ( !Array.isArray( saved.items ) || !Array.isArray( saved.folders ) ) {
		throw new Error( "Choose a valid bookmarks file." );
	}
	const folderIds = new Set<string>();
	const folders = normalizeFolderParents(
		saved
			.folders
			.filter(( folder ) => {
				if (
					!folder
					|| typeof folder.id !== "string"
					|| !folder
						.id
					|| folder
							.id === "shortcuts"
					|| folder.id === "all"
					|| folderIds
						.has( folder.id )
					|| typeof folder
							.name !== "string"
					|| !folder
						.name
						.trim()
				) return false;
				folderIds.add( folder.id );
				return true;
			})
			.map(( folder ) => ({
				id: folder.id,
				name: folder.name.trim().slice( 0, 60 ),
				parentId: typeof folder.parentId === "string" ? folder.parentId : undefined
			}))
	);
	const ids = new Set<string>();
	const items = saved.items.flatMap(( item ) => {
		if (
			!item || typeof item.id !== "string" || !item
				.id || ids
				.has( item.id ) || typeof item
					.name !== "string" || !item
				.name
				.trim() || typeof item.url !== "string"
		) return [];
		const url = normalizeShortcutUrl( item.url );
		if ( !url ) return [];
		ids.add( item.id );
		return [{
			id: item.id,
			name: item.name.trim().slice( 0, 60 ),
			url,
			folderId: folderIds.has( item.folderId ?? "" ) ? item.folderId : undefined
		}];
	});
	return {
		items,
		folders,
		barOrder: Array.isArray( saved.barOrder )
			? [
				...new Set( saved
					.barOrder
					.filter(( id ): id is string => typeof id === "string" && id.length < 200 ) )
			]
			: []
	};
};

export const createBookmarkLibrary = () => {
	const [ writable, setWritable ] = createSignal( false );
	let release: (() => void) | undefined, stopped = false;
	const pause = () => {
		stopped = true;
		setWritable( false );
		release?.();
	};
	createDataResetGuard( pause );
	// Lifetime shared lease: explicit reset waits for every old window to pause.
	// A frozen/unresponsive owner blocks reset rather than permitting resurrection.
	void navigator
		.locks
		.request( BOOKMARK_WRITERS_LOCK, { mode: "shared" }, async () => {
			if ( stopped || isDataResetting() ) {
				return;
			}
			await new Promise<void>(( resolve ) => {
				release = resolve;
				// A new owner may queue behind reset after its initial render read.
				// Hydrate under the lease, never republish that pre-reset snapshot.
				setLibrary( read() );
				setWritable( true );
			});
		})
		.catch(() => setError( "Bookmark storage coordination is unavailable." ) );
	onCleanup( pause );
	const [ error, setError ] = createSignal( "" );
	const read = () => {
		try {
			return parseBookmarkLibrary(
				JSON.parse(
					localStorage.getItem( storageKey )
						?? "{\"items\":[],\"folders\":[]}"
				)
			);
		} catch {
			return { items: [], folders: [] };
		}
	};
	const [ library, setLibrary ] = createSignal<BookmarkLibrary>( read() );
	createEffect(() => {
		try {
			const serialized = JSON.stringify( library() );
			if ( !writable() || isDataResetting() ) return;
			// Reading an absent library is not a mutation (including after reset).
			if (
				localStorage.getItem( storageKey ) === null
				&& library().items.length === 0
				&& library().folders.length === 0
				&& !library().barOrder?.length
			) return;
			if ( localStorage.getItem( storageKey ) !== serialized ) {
				localStorage.setItem( storageKey, serialized );
			}
			setError( "" );
		} catch {
			setError( "Your bookmarks couldn't be saved." );
		}
	});
	onMount(() => {
		const changed = ( event: StorageEvent ) => {
			if (
				event.storageArea === localStorage && event.key === storageKey
			) setLibrary( read() );
		};
		window.addEventListener( "storage", changed );
		onCleanup(() => window.removeEventListener( "storage", changed ) );
	});
	return { library, setLibrary, error, setError };
};
