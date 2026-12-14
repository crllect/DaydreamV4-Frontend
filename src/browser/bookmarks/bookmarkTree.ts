import type { BookmarkFolder, BookmarkItem, BookmarkLibrary } from "./bookmarkLibrary";

export type BookmarkEntry = { kind: "folder" | "item"; id: string };
export type BookmarkDrop = {
	entry: BookmarkEntry | { kind: "root"; id: string };
	position: "before" | "inside" | "after";
	bar?: boolean;
	preserveParent?: boolean;
};
export const bookmarkEntryKey = ( entry: BookmarkEntry ) => `${entry.kind}:${entry.id}`;

export const normalizeFolderParents = ( folders: BookmarkFolder[] ) => {
	const ids = new Set( folders.map(( folder ) => folder.id ) );
	const byId = new Map(
		folders.map(( folder ) => [
			folder.id,
			{
				...folder,
				parentId: folder.parentId && ids.has( folder.parentId )
					? folder
						.parentId
					: undefined
			}
		])
	);
	const visited = new Set<string>();
	for ( const folder of byId.values() ) {
		const path = new Set<string>();
		let current: BookmarkFolder | undefined = folder;
		while ( current && !visited.has( current.id ) ) {
			if ( path.has( current.id ) ) {
				current.parentId = undefined;
				break;
			}
			path.add( current.id );
			current = current.parentId ? byId.get( current.parentId ) : undefined;
		}
		for ( const id of path ) visited.add( id );
	}
	return [ ...byId.values() ];
};

export const folderDescendants = ( folders: BookmarkFolder[], id: string ) => {
	const children = new Map<string, string[]>();
	for ( const folder of folders ) {
		if ( folder.parentId ) {
			children.set( folder.parentId, [
				...( children.get( folder.parentId ) ?? [] ),
				folder
					.id
			]);
		}
	}
	const result = new Set<string>();
	const pending = [ id ];
	while ( pending.length ) {
		const next = pending.pop()!;
		if ( result.has( next ) ) continue;
		result.add( next );
		pending.push( ...( children.get( next ) ?? [] ));
	}
	return result;
};

export const folderRows = (
	folders: BookmarkFolder[],
	collapsed = new Set<string>()
) => {
	const children = new Map<string | undefined, BookmarkFolder[]>();
	for ( const folder of folders ) {
		children.set( folder.parentId, [
			...( children.get( folder.parentId ) ?? [] ),
			folder
		]);
	}
	const result: { id: string; depth: number }[] = [];
	const pending = ( children.get( undefined ) ?? [] )
		.map(( folder ) => ({ id: folder.id, depth: 0 }))
		.toReversed();
	const seen = new Set<string>();
	while ( pending.length ) {
		const row = pending.pop()!;
		if ( seen.has( row.id ) ) continue;
		seen.add( row.id );
		result.push( row );
		if ( !collapsed.has( row.id ) ) {
			pending.push(
				...( children.get( row.id ) ?? [] )
					.map(( folder ) => ({
						id: folder.id,
						depth: row.depth + 1
					}))
					.toReversed()
			);
		}
	}
	return result;
};

export const folderPath = ( folders: BookmarkFolder[], id?: string ) => {
	const byId = new Map( folders.map(( folder ) => [ folder.id, folder ]) );
	const path: BookmarkFolder[] = [];
	const seen = new Set<string>();
	while ( id && !seen.has( id ) ) {
		seen.add( id );
		const folder = byId.get( id );
		if ( !folder ) break;
		path.unshift( folder );
		id = folder.parentId;
	}
	return path;
};

export const canMoveFolder = (
	folders: BookmarkFolder[],
	id: string,
	parentId?: string
) => folders.some(( folder ) => folder.id === id )
	&& ( !parentId
		|| ( folders.some(( folder ) => folder.id === parentId )
			&& !folderDescendants( folders, id ).has( parentId ) ));

export const moveBookmarkFolder = (
	library: BookmarkLibrary,
	id: string,
	parentId?: string,
	beforeId?: string
): BookmarkLibrary => {
	if ( !canMoveFolder( library.folders, id, parentId ) || id === beforeId ) {
		return library;
	}
	const source = library.folders.find(( folder ) => folder.id === id )!;
	const folders = library.folders.filter(( folder ) => folder.id !== id );
	let index = beforeId
		? folders.findIndex(( folder ) => folder.id === beforeId && folder.parentId === parentId )
		: -1;
	if ( index < 0 ) {
		index = folders
			.findLastIndex(( folder ) => folder.parentId === parentId )
			+ 1;
	}
	folders.splice( index, 0, { ...source, parentId });
	return { ...library, folders };
};

export const moveBookmarkItem = (
	library: BookmarkLibrary,
	id: string,
	folderId?: string,
	beforeId?: string
): BookmarkLibrary => {
	if (
		folderId && folderId !== "shortcuts" && !library
			.folders
			.some(( folder ) => folder.id === folderId )
	) return library;
	const source = library.items.find(( item ) => item.id === id );
	if ( !source || id === beforeId ) return library;
	const items = library.items.filter(( item ) => item.id !== id );
	let index = beforeId
		? items.findIndex(( item ) => item.id === beforeId && item.folderId === folderId )
		: -1;
	if ( index < 0 ) {
		index = items.findLastIndex(( item ) => item.folderId === folderId )
			+ 1;
	}
	items.splice( index, 0, { ...source, folderId });
	return { ...library, items };
};

export const deleteBookmarkFolder = (
	library: BookmarkLibrary,
	id: string
): BookmarkLibrary => {
	const folder = library.folders.find(( folder ) => folder.id === id );
	if ( !folder ) return library;
	return {
		...library,
		folders: library.folders.filter(( item ) => item.id !== id ).map((
			item
		) => item.parentId === id ? { ...item, parentId: folder.parentId } : item ),
		items: library.items.map(( item ) =>
			item.folderId === id ? { ...item, folderId: folder.parentId } : item
		)
	};
};

export const bookmarkBarEntries = (
	library: BookmarkLibrary
): BookmarkEntry[] => {
	const entries: BookmarkEntry[] = [
		...library
			.items
			.filter(( item ) => !item.folderId || item.folderId === "shortcuts" )
			.map(( item ) => ({ kind: "item" as const, id: item.id })),
		...library.folders.filter(( folder ) => !folder.parentId ).map((
			folder
		) => ({ kind: "folder" as const, id: folder.id }))
	];
	const byKey = new Map(
		entries.map(( entry ) => [ bookmarkEntryKey( entry ), entry ])
	);
	const ordered = ( library.barOrder ?? [] ).flatMap(( key ) => {
		const entry = byKey.get( key );
		byKey.delete( key );
		return entry ? [ entry ] : [];
	});
	return [ ...ordered, ...byKey.values() ];
};

export const applyBookmarkDrop = (
	library: BookmarkLibrary,
	source: BookmarkEntry,
	drop: BookmarkDrop
): BookmarkLibrary => {
	const target = drop.entry;
	if ( target.kind === source.kind && target.id === source.id ) {
		return library;
	}
	if (
		drop.preserveParent && source.kind === "item" && target
				.kind === "item"
	) {
		const item = library.items.find(( item ) => item.id === source.id );
		const items = library.items.filter(( item ) => item.id !== source.id );
		const index = items.findIndex(( item ) => item.id === target.id );
		if ( !item || index < 0 ) return library;
		items.splice( index + Number( drop.position === "after" ), 0, item );
		return { ...library, items };
	}

	let parentId: string | undefined;
	let beforeId: string | undefined;
	if ( target.kind === "root" ) parentId = target.id || undefined;
	else if ( target.kind === "folder" ) {
		const folder = library.folders.find(( folder ) => folder.id === target.id );
		if ( !folder ) return library;
		parentId = drop.position === "inside" ? target.id : folder.parentId;
		if ( drop.position !== "inside" ) {
			const siblings = library.folders.filter(( item ) =>
				item.parentId === parentId && item.id !== source.id
			);
			beforeId = drop.position === "before" ? target.id : siblings[
				siblings.findIndex(( item ) => item.id === target.id ) + 1
			]
				?.id;
		}
	} else {
		const item = library.items.find(( item ) => item.id === target.id );
		if ( !item || source.kind === "folder" && !drop.bar ) return library;
		parentId = item.folderId;
		const siblings = library.items.filter(( entry ) =>
			entry.folderId === parentId && entry.id !== source.id
		);
		beforeId = drop.position === "before" ? target.id : siblings[
			siblings.findIndex(( entry ) => entry.id === target.id ) + 1
		]
			?.id;
	}
	const atBarRoot = drop.bar && drop.position !== "inside"
		|| drop.bar && target.kind === "root";
	if ( atBarRoot ) {
		parentId = source
						.kind === "item" && library
					.items
					.find(( item ) => item.id === source.id )
					?.folderId === "shortcuts"
			? "shortcuts"
			: undefined;
		beforeId = undefined;
	}
	const result = source.kind === "folder"
		? moveBookmarkFolder( library, source.id, parentId, beforeId )
		: moveBookmarkItem( library, source.id, parentId, beforeId );
	if ( result === library || !atBarRoot ) return result;
	const entries = bookmarkBarEntries( result ).filter(( entry ) =>
		bookmarkEntryKey( entry ) !== bookmarkEntryKey( source )
	);
	const index = target.kind === "root"
		? entries.length
		: entries.findIndex(( entry ) => entry.kind === target.kind && entry.id === target.id )
			+ Number( drop.position === "after" );
	entries.splice( Math.max( 0, index ), 0, source );
	return { ...result, barOrder: entries.map( bookmarkEntryKey ) };
};

export const withBookmarkShortcuts = (
	library: BookmarkLibrary,
	shortcuts: BookmarkItem[]
): BookmarkLibrary => ({
	...library,
	items: [
		...shortcuts.map(( item ) => ({ ...item, folderId: "shortcuts" })),
		...library.items
	]
});
