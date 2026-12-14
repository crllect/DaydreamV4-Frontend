import { type BookmarkFolder, type BookmarkItem, type BookmarkLibrary, createBookmarkLibrary, parseBookmarkLibrary } from "@browser/bookmarks/bookmarkLibrary";
import { deleteBookmarkFolder as removeFolder, folderPath, folderRows, moveBookmarkFolder, moveBookmarkItem, withBookmarkShortcuts } from "@browser/bookmarks/bookmarkTree";
import { createBookmarkDrag } from "@browser/bookmarks/createBookmarkDrag";
import { type Shortcut } from "@browser/internalPages/newTabPreferences";
import { IconButton } from "@components/IconButton";
import ArrowDown from "lucide-solid/icons/arrow-down";
import ArrowUp from "lucide-solid/icons/arrow-up";
import Bookmark from "lucide-solid/icons/bookmark";
import ChevronRight from "lucide-solid/icons/chevron-right";
import CornerUpLeft from "lucide-solid/icons/corner-up-left";
import Download from "lucide-solid/icons/download";
import Folder from "lucide-solid/icons/folder";
import FolderPlus from "lucide-solid/icons/folder-plus";
import Grid2X2 from "lucide-solid/icons/grid-2x2";
import List from "lucide-solid/icons/list";
import Pencil from "lucide-solid/icons/pencil";
import Plus from "lucide-solid/icons/plus";
import Search from "lucide-solid/icons/search";
import Trash from "lucide-solid/icons/trash";
import Upload from "lucide-solid/icons/upload";
import { For, Show, batch, createEffect, createMemo, createSignal } from "solid-js";
import { BookmarkFolderEditor } from "./BookmarkFolderEditor";
import { InternalBrand } from "./InternalBrand";
import { PageSelect } from "./PageSelect";
import { ShortcutEditor } from "./ShortcutEditor";

export const BookmarksPage = ( props: {
	bookmarks?: ReturnType<typeof createBookmarkLibrary>;
	initialFolder?: string;
	shortcuts: Shortcut[];
	onUpdateShortcut: ( shortcut: Shortcut ) => void;
	onRemoveShortcut: ( id: string ) => void;
	onShortcutsChange: ( shortcuts: Shortcut[] ) => void;
	onOpenDirectory: () => void;
}) => {
	const { library, setLibrary, error, setError } = props.bookmarks
		?? createBookmarkLibrary();
	const [ folder, setFolder ] = createSignal(
		props.initialFolder && library()
				.folders
				.some(( item ) => item.id === props.initialFolder )
			? props.initialFolder
			: "all"
	);
	const [ query, setQuery ] = createSignal( "" );
	const [ sort, setSort ] = createSignal( "manual" );
	const [ grid, setGrid ] = createSignal( false );
	const [ editor, setEditor ] = createSignal<{ item?: BookmarkItem } | undefined>(
		props.initialFolder === "new-bookmark" ? {} : undefined
	);
	const [ folderEditor, setFolderEditor ] = createSignal<
		{ folder?: BookmarkFolder; parentId?: string } | undefined
	>( props.initialFolder === "new-folder" ? {} : undefined );
	let page!: HTMLElement;
	let importInput!: HTMLInputElement;
	const [ collapsed, setCollapsed ] = createSignal( new Set<string>() );
	const expand = ( id: string ) =>
		setCollapsed(( current ) => {
			const next = new Set( current );
			for ( const folder of folderPath( library().folders, id ) ) {
				next.delete( folder.id );
			}
			return next;
		});
	const combined = createMemo(() => withBookmarkShortcuts( library(), props.shortcuts ) );
	const commit = ( next: BookmarkLibrary ) =>
		batch(() => {
			const shortcuts = next
				.items
				.filter(( item ) => item.folderId === "shortcuts" )
				.map(({ id, name, url }) => ({ id, name, url }));
			if (
				JSON.stringify( shortcuts )
					!== JSON.stringify( props.shortcuts )
			) {
				props.onShortcutsChange( shortcuts );
			}
			setLibrary({
				...next,
				items: next.items.filter(( item ) => item.folderId !== "shortcuts" )
			});
		});
	const drag = createBookmarkDrag({
		root: () => page,
		library: combined,
		commit,
		expand
	});
	const model = drag.model;
	const items = () => model().items;
	const tree = createMemo(() => folderRows( model().folders, collapsed() ) );
	const folderIndex = createMemo(() =>
		new Map( model().folders.map(( folder ) => [ folder.id, folder ]) )
	);
	const depths = createMemo(() => new Map( tree().map(( row ) => [ row.id, row.depth ]) ) );
	const folderIds = createMemo(() => tree().map(( row ) => row.id ) );
	const folderOptions = createMemo(() =>
		folderRows( model().folders ).map(( row ) => ({
			id: row.id,
			name: folderPath( model().folders, row.id )
				.map(( folder ) => folder.name )
				.join( " / " )
		}))
	);
	const childFolders = createMemo(() =>
		model().folders.filter(( item ) => item.parentId === folder() ).map((
			item
		) => item.id )
	);
	const siblings = () =>
		model().folders.filter(( item ) => item.parentId === selectedFolder()?.parentId );
	const counts = createMemo(() => {
		const result = new Map<string, number>([[ "all", items().length ]]);
		for ( const item of items() ) {
			if ( item.folderId ) {
				result.set(
					item.folderId,
					( result.get( item.folderId ) ?? 0 ) + 1
				);
			}
		}
		for ( const row of folderRows( model().folders ).toReversed() ) {
			const parent = folderIndex().get( row.id )?.parentId;
			if ( parent ) {
				result.set(
					parent,
					( result.get( parent ) ?? 0 )
						+ ( result.get( row.id ) ?? 0 )
				);
			}
		}
		return result;
	});
	createEffect(() => {
		if (
			folder() !== "all" && folder() !== "shortcuts" && !library()
				.folders
				.some(( item ) => item.id === folder() )
		) setFolder( "all" );
	});
	const count = ( id: string ) => counts().get( id ) ?? 0;
	const visible = createMemo(() =>
		items()
			.filter(( item ) =>
				( folder() === "all" || item.folderId === folder() )
				&& `${item.name} ${item.url}`.toLowerCase().includes(
					query()
						.trim()
						.toLowerCase()
				)
			)
			.toSorted(( a, b ) =>
				sort() === "name"
					? a.name.localeCompare( b.name )
					: sort() === "url"
					? a.url.localeCompare( b.url )
					: 0
			)
	);
	const folderName = () =>
		folder() === "all"
			? "All Bookmarks"
			: folder() === "shortcuts"
			? "Shortcuts"
			: folderIndex().get( folder() )?.name;
	const save = ( shortcut: Shortcut ) => {
		if (
			editor()?.item?.folderId === "shortcuts"
			|| ( !editor()?.item && folder() === "shortcuts" )
		) {
			props.onUpdateShortcut( shortcut );
			return;
		}
		const item: BookmarkItem = {
			...shortcut,
			folderId: editor()?.item?.folderId
				?? ( editor()?.item ? undefined : selectedFolder()?.id )
		};
		setLibrary(( current ) => ({
			...current,
			items: current.items.some(( entry ) => entry.id === item.id )
				? current.items.map(( entry ) => entry.id === item.id ? item : entry )
				: [ ...current.items, item ]
		}));
	};
	const remove = ( id: string ) => {
		if ( editor()?.item?.folderId === "shortcuts" ) {
			props.onRemoveShortcut( id );
		} else {setLibrary(( current ) => ({
				...current,
				items: current.items.filter(( item ) => item.id !== id )
			})
			);}
	};
	const moveBookmark = ( item: BookmarkItem, destination: string ) =>
		commit(
			moveBookmarkItem( combined(), item.id, destination || undefined )
		);
	const selectedFolder = () => folderIndex().get( folder() );
	const moveFolder = ( direction: number ) => {
		const index = siblings().findIndex(( item ) => item.id === folder() );
		const target = siblings()[index + direction];
		if ( target ) {
			commit( moveBookmarkFolder(
				combined(),
				folder(),
				selectedFolder()?.parentId,
				direction < 0 ? target.id : siblings()[index + 2]?.id
			) );
		}
	};
	const deleteFolder = () => {
		const selected = selectedFolder();
		if ( !selected ) return;
		setFolder( selected.parentId ?? "all" );
		commit( removeFolder( combined(), selected.id ) );
	};
	const toggleFolder = ( id: string ) =>
		setCollapsed(( current ) => {
			const next = new Set( current );
			if ( next.has( id ) ) next.delete( id );
			else next.add( id );
			return next;
		});
	const exportBookmarks = () => {
		const blob = new Blob([
			JSON.stringify(
				{
					items: items().map(( item ) => ({
						...item,
						folderId: item.folderId === "shortcuts" ? undefined : item.folderId
					})),
					folders: library().folders,
					barOrder: library().barOrder
				},
				null,
				2
			)
		], {
			type: "application/json"
		});
		const url = URL.createObjectURL( blob );
		const link = document.createElement( "a" );
		link.href = url;
		link.download = "daydream-bookmarks.json";
		link.click();
		setTimeout(() => URL.revokeObjectURL( url ), 1000 );
	};
	const importBookmarks = async ( file?: File ) => {
		if ( !file ) return;
		try {
			if ( file.size > 5_000_000 ) {
				throw new Error( "Choose a bookmarks file smaller than 5 MB." );
			}
			const imported = parseBookmarkLibrary(
				JSON.parse( await file.text() )
			);
			setLibrary(( current ) =>
				parseBookmarkLibrary({
					barOrder: [
						...( current.barOrder ?? [] ),
						...( imported.barOrder ?? [] )
					],
					folders: [
						...current.folders,
						...imported.folders.filter(( item ) =>
							!current.folders.some(( folder ) => folder.id === item.id )
						)
					],
					items: [
						...current.items,
						...imported.items.filter(( item ) =>
							!items().some(( bookmark ) => bookmark.id === item.id )
						)
					]
				})
			);
			setError( "" );
		} catch ( failure ) {
			setError(
				failure instanceof Error ? failure.message : "This file couldn't be imported."
			);
		}
		importInput.value = "";
	};

	return (
		<main
			ref={ page }
			class="bookmarks-page"
			classList={{ "is-bookmark-dragging": Boolean( drag.source() ) }}
			onDragStart={( event ) => event.preventDefault() }
		>
			<header class="bookmarks-header">
				<InternalBrand onOpenDirectory={ props.onOpenDirectory } />
				<h1>
					Bookmark Manager
				</h1>
				<button
					class="page-button primary"
					onClick={() => setEditor({}) }
				>
					<Plus size={ 16 } />Add bookmark
				</button>
				<button
					class="page-button"
					onClick={() => setFolderEditor({ parentId: selectedFolder()?.id }) }
				>
					<FolderPlus size={ 16 } />New folder
				</button>
				<label class="page-search bookmarks-search">
					<Search size={ 16 } />
					<input
						aria-label="Search bookmarks"
						placeholder="Search bookmarks…"
						value={ query() }
						onInput={( event ) => setQuery( event.currentTarget.value ) }
					/>
				</label>
				<IconButton
					title="Import bookmarks"
					onClick={() => importInput.click() }
				>
					<Upload size={ 17 } />
				</IconButton>
				<IconButton
					title="Export bookmarks"
					onClick={ exportBookmarks }
				>
					<Download size={ 17 } />
				</IconButton>
				<input
					ref={ importInput }
					type="file"
					accept=".json,application/json"
					hidden
					onChange={( event ) => void importBookmarks( event.currentTarget.files?.[0]) }
				/>
			</header>
			<div class="bookmarks-workspace">
				<aside
					class="bookmarks-folders"
					data-bookmark-scroll="vertical"
				>
					<h2>
						Folders
					</h2>
					<nav aria-label="Bookmark folders">
						<For
							each={
								[{ id: "all", name: "All Bookmarks" }, {
									id: "shortcuts",
									name: "Shortcuts"
								}]
							}
						>
							{
								( item ) => (
									<button
										data-bookmark-kind="root"
										data-bookmark-id={ item.id === "all" ? "" : item.id }
										data-bookmark-surface="rail"
										classList={
											{
												selected: folder() === item.id,
												"bookmark-drop-inside": drag.dropClass(
													{
														kind: "root",
														id: item.id === "all" ? "" : item.id
													},
													"inside"
												)
											}
										}
										onClick={() => setFolder( item.id ) }
									>
										<Bookmark size={ 17 } />
										<span>
											{ item.name }
										</span>
										<small>
											{ count( item.id ) }
										</small>
									</button>
								)
							}
						</For>
						<For each={ folderIds() }>
							{
								( id ) => (
									<div
										class="bookmark-folder-row"
										data-bookmark-kind="folder"
										data-bookmark-id={ id }
										data-bookmark-surface="rail"
										style={
											{
												"--folder-depth": Math.min(
													depths().get( id ) ?? 0,
													8
												)
											}
										}
										classList={
											{
												selected: folder() === id,
												dragging: Boolean(
													drag.isSource({
														kind: "folder",
														id
													})
												),
												"bookmark-drop-before": drag.dropClass(
													{
														kind: "folder",
														id
													},
													"before"
												),
												"bookmark-drop-after": drag.dropClass({
													kind: "folder",
													id
												}, "after" ),
												"bookmark-drop-inside": drag.dropClass(
													{
														kind: "folder",
														id
													},
													"inside"
												)
											}
										}
										onPointerDown={
											( event ) =>
												drag.start(
													{ kind: "folder", id },
													event
												)
										}
									>
										<button
											class="bookmark-folder-toggle"
											data-drag-ignore
											aria-label={
												`${
													collapsed().has( id ) ? "Expand" : "Collapse"
												} ${folderIndex().get( id )?.name}`
											}
											aria-expanded={ !collapsed().has( id ) }
											disabled={
												!model().folders.some((
													item
												) => item.parentId === id )
											}
											onClick={() => toggleFolder( id ) }
										>
											<ChevronRight size={ 12 } />
										</button>
										<button
											class="bookmark-folder-select"
											aria-current={ folder() === id ? "page" : undefined }
											onClick={() => setFolder( id ) }
											title={ folderIndex().get( id )?.name }
										>
											<Folder size={ 17 } />
											<span>
												{ folderIndex().get( id )?.name }
											</span>
											<small>
												{ count( id ) }
											</small>
										</button>
									</div>
								)
							}
						</For>
					</nav>
				</aside>
				<section class="bookmarks-content" aria-label="Bookmarks">
					<div class="bookmarks-list-toolbar">
						<h2>
							{ folderName() }
						</h2>
						<span>
							{ visible().length + childFolders().length }{" "}
							{ visible().length + childFolders().length === 1 ? "item" : "items" }
						</span>
						<Show when={ selectedFolder() } keyed>
							{
								( selected ) => (
									<div class="bookmark-folder-actions">
										<IconButton
											title="Move folder up"
											disabled={
												siblings()[0]
													?.id === selected.id
											}
											onClick={() => moveFolder( -1 ) }
										>
											<ArrowUp size={ 15 } />
										</IconButton>
										<IconButton
											title="Move folder down"
											disabled={
												siblings().at( -1 )?.id
													=== selected.id
											}
											onClick={() => moveFolder( 1 ) }
										>
											<ArrowDown size={ 15 } />
										</IconButton>
										<Show when={ selected.parentId }>
											<IconButton
												title="Move folder out one level"
												onClick={
													() => {
														const parent = folderIndex()
															.get( selected.parentId! );
														commit(
															moveBookmarkFolder(
																combined(),
																selected.id,
																parent?.parentId
															)
														);
													}
												}
											>
												<CornerUpLeft size={ 15 } />
											</IconButton>
										</Show>
										<IconButton
											title="Rename folder"
											onClick={
												() =>
													setFolderEditor({
														folder: selected
													})
											}
										>
											<Pencil size={ 15 } />
										</IconButton>
										<IconButton
											title="Delete folder (keep contents)"
											onClick={ deleteFolder }
										>
											<Trash size={ 15 } />
										</IconButton>
									</div>
								)
							}
						</Show>
						<PageSelect
							aria-label="Sort bookmarks"
							value={ sort() }
							onChange={( event ) => setSort( event.currentTarget.value ) }
						>
							<option value="manual">
								Custom order
							</option>
							<option value="name">
								Sort by name
							</option>
							<option value="url">
								Sort by URL
							</option>
							<option value="added">
								Date added
							</option>
						</PageSelect>
						<IconButton
							title={ grid() ? "List view" : "Grid view" }
							pressed={ grid() }
							onClick={() => setGrid(( value ) => !value ) }
						>
							<Show
								when={ grid() }
								fallback={ <Grid2X2 size={ 16 } /> }
							>
								<List size={ 16 } />
							</Show>
						</IconButton>
					</div>
					<Show when={ selectedFolder() }>
						<nav
							class="bookmark-breadcrumbs"
							aria-label="Bookmark location"
						>
							<button onClick={() => setFolder( "all" ) }>
								All Bookmarks
							</button>
							<For
								each={ folderPath( model().folders, folder() ) }
							>
								{
									( item ) => (
										<>
											<ChevronRight size={ 12 } />
											<button
												onClick={
													() => {
														expand( item.id );
														setFolder( item.id );
													}
												}
											>
												{ item.name }
											</button>
										</>
									)
								}
							</For>
						</nav>
					</Show>
					<Show when={ childFolders().length }>
						<div class="bookmark-subfolders">
							<For each={ childFolders() }>
								{
									( id ) => (
										<button
											class="bookmark-subfolder"
											data-bookmark-kind="folder"
											data-bookmark-id={ id }
											data-bookmark-surface="content"
											data-bookmark-axis={ grid() ? "grid" : "vertical" }
											data-bookmark-preserve-parent={
												folder()
														=== "all"
													? ""
													: undefined
											}
											classList={
												{
													dragging: Boolean(
														drag.isSource({
															kind: "folder",
															id
														})
													),
													"bookmark-drop-inside": drag
														.dropClass({
															kind: "folder",
															id
														}, "inside" ),
													"bookmark-drop-before": drag
														.dropClass({
															kind: "folder",
															id
														}, "before" ),
													"bookmark-drop-after": drag
														.dropClass({
															kind: "folder",
															id
														}, "after" )
												}
											}
											onPointerDown={
												( event ) =>
													drag.start(
														{ kind: "folder", id },
														event
													)
											}
											onClick={
												() => {
													expand( id );
													setFolder( id );
												}
											}
										>
											<Folder size={ 17 } />
											<span>
												{ folderIndex().get( id )?.name }
											</span>
											<ChevronRight size={ 13 } />
										</button>
									)
								}
							</For>
						</div>
					</Show>
					<Show when={ error() }>
						<p class="page-error" role="alert">
							{ error() }
						</p>
					</Show>
					<div
						class="bookmarks-list"
						data-bookmark-scroll="vertical"
						classList={{ "grid-view": grid() }}
					>
						<For
							each={ visible().map(( item ) => item.id ) }
							fallback={
								<Show
									when={
										!childFolders().length
											|| query().trim()
									}
								>
									<div class="page-empty">
										<Bookmark size={ 32 } />
										<h2>
											{
												query()
													? "No matching bookmarks"
													: "No bookmarks yet"
											}
										</h2>
									</div>
								</Show>
							}
						>
							{
								( id ) => {
									const item = () => items().find(( entry ) => entry.id === id )!;
									return (
										<div
											class="bookmark-row"
											data-bookmark-kind="item"
											data-bookmark-id={ id }
											data-bookmark-surface="content"
											data-bookmark-axis={ grid() ? "grid" : "vertical" }
											data-bookmark-preserve-parent={
												folder()
														=== "all"
													? ""
													: undefined
											}
											classList={
												{
													dragging: Boolean(
														drag.isSource({
															kind: "item",
															id
														})
													),
													"bookmark-drop-before": drag
														.dropClass(
															{ kind: "item", id },
															"before"
														),
													"bookmark-drop-after": drag
														.dropClass(
															{ kind: "item", id },
															"after"
														)
												}
											}
											onPointerDown={
												( event ) =>
													drag.start(
														{ kind: "item", id },
														event
													)
											}
										>
											<div
												class="bookmark-details"
												title="Site navigation is not available yet"
											>
												<span class="bookmark-favicon">
													{
														item()
															.name
															.charAt( 0 )
															.toUpperCase()
													}
												</span>
												<span>
													<strong>
														{ item().name }
													</strong>
													<small>
														{ item().url }
													</small>
												</span>
											</div>
											<PageSelect
												aria-label={ `Folder for ${item().name}` }
												onChange={
													( event ) =>
														moveBookmark(
															item(),
															event.currentTarget.value
														)
												}
											>
												<option
													value=""
													selected={ !item().folderId }
												>
													Unfiled
												</option>
												<For
													each={
														[{
															id: "shortcuts",
															name: "Shortcuts"
														}, ...folderOptions() ]
													}
												>
													{
														( entry ) => (
															<option
																value={ entry.id }
																selected={
																	item()
																		.folderId
																		=== entry.id
																}
															>
																{
																	entry
																		.name
																}
															</option>
														)
													}
												</For>
											</PageSelect>
											<IconButton
												title={ `Edit ${item().name}` }
												onClick={() => setEditor({ item: item() }) }
											>
												<Pencil size={ 15 } />
											</IconButton>
										</div>
									);
								}
							}
						</For>
					</div>
				</section>
			</div>
			<Show when={ editor() } keyed>
				{
					( editing ) => (
						<ShortcutEditor
							kind="bookmark"
							shortcut={ editing.item }
							onSave={ save }
							onRemove={ remove }
							onClose={() => setEditor( undefined ) }
						/>
					)
				}
			</Show>
			<Show when={ folderEditor() } keyed>
				{
					( editing ) => (
						<BookmarkFolderEditor
							folder={ editing.folder }
							folders={ model().folders }
							parentId={ editing.parentId }
							onSave={
								( name, parentId ) => {
									const id = editing.folder?.id
										?? crypto.randomUUID();
									const current = combined();
									const renamed = editing.folder
										? {
											...current,
											folders: current.folders.map(( item ) =>
												item.id === id ? { ...item, name } : item
											)
										}
										: {
											...current,
											folders: [ ...current.folders, {
												id,
												name,
												parentId
											}]
										};
									commit(
										editing.folder
											&& editing.folder.parentId !== parentId
											? moveBookmarkFolder(
												renamed,
												id,
												parentId
											)
											: renamed
									);
									if ( parentId ) expand( parentId );
									setFolder( id );
								}
							}
							onClose={() => setFolderEditor( undefined ) }
						/>
					)
				}
			</Show>
		</main>
	);
};
