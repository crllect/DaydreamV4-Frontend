import { type BookmarkLibrary, createBookmarkLibrary } from "@browser/bookmarks/bookmarkLibrary";
import { type BookmarkEntry, bookmarkBarEntries, folderPath, withBookmarkShortcuts } from "@browser/bookmarks/bookmarkTree";
import { createBookmarkDrag } from "@browser/bookmarks/createBookmarkDrag";
import type { Browser } from "@browser/createBrowser";
import { focusListByKey } from "@browser/shared/ui/listNavigation";
import { observePopupPosition } from "@browser/shared/ui/observePopupPosition";
import { clampPopup, placeSubmenu, popupSize, popupViewport } from "@browser/shared/ui/popupPosition";
import { readUiMetric } from "@browser/shared/ui/uiMetrics";
import ArrowLeft from "lucide-solid/icons/arrow-left";
import ChevronDown from "lucide-solid/icons/chevron-down";
import ChevronRight from "lucide-solid/icons/chevron-right";
import Folder from "lucide-solid/icons/folder";
import FolderPlus from "lucide-solid/icons/folder-plus";
import Globe from "lucide-solid/icons/globe";
import { For, Show, batch, createEffect, createMemo, createSignal, createUniqueId, onCleanup, onMount } from "solid-js";

export const BookmarksBar = (
	props: {
		browser: Browser;
		bookmarks?: ReturnType<typeof createBookmarkLibrary>;
	}
) => {
	const { library, setLibrary } = props.bookmarks ?? createBookmarkLibrary();
	const combined = createMemo(() =>
		withBookmarkShortcuts(
			library(),
			props.browser.newTabPreferences().shortcuts
		)
	);
	const [ browsing, setBrowsing ] = createSignal<string>();
	const [ open, setOpen ] = createSignal( false );
	const [ submenus, setSubmenus ] = createSignal<{ id: string; trigger: HTMLElement }[]>([] );
	const submenuElements = new Map<string, HTMLDivElement>();
	let hoverTimer: ReturnType<typeof setTimeout> | undefined;
	let closeTimer: ReturnType<typeof setTimeout> | undefined;
	const clearTimers = () => {
		clearTimeout( hoverTimer );
		clearTimeout( closeTimer );
	};
	const closeSubmenus = ( level: number ) => {
		clearTimers();
		setSubmenus(( current ) => current.slice( 0, level ) );
	};
	const closeSoon = ( level: number ) => {
		clearTimers();
		closeTimer = setTimeout(
			() => closeSubmenus( level ),
			readUiMetric( "submenuCloseDelay" )
		);
	};
	onCleanup( clearTimers );
	const [ position, setPosition ] = createSignal({ x: 0, y: 0 });
	const popupId = `bookmark-folder-${createUniqueId()}`;
	let bar!: HTMLElement;
	let popup!: HTMLDivElement;
	let anchor: HTMLElement | undefined;
	const commit = ( next: BookmarkLibrary ) =>
		batch(() => {
			const shortcuts = next
				.items
				.filter(( item ) => item.folderId === "shortcuts" )
				.map(({ id, name, url }) => ({ id, name, url }));
			if (
				JSON.stringify( shortcuts ) !== JSON
					.stringify( props.browser.newTabPreferences().shortcuts )
			) {
				props.browser.setNewTabPreferences(( current ) => ({
					...current,
					shortcuts
				}));
			}
			setLibrary({
				...next,
				items: next.items.filter(( item ) => item.folderId !== "shortcuts" )
			});
		});
	const showFolder = ( id: string, trigger?: HTMLElement ) => {
		props.browser.setMenu( undefined );
		closeSubmenus( 0 );
		if ( trigger ) anchor = trigger;
		setBrowsing( id );
		if ( !popup.matches( ":popover-open" ) ) popup.showPopover();
		place();
	};
	const drag = createBookmarkDrag({
		root: () => bar,
		library: combined,
		commit,
		expand: ( id ) => {
			const trigger = Array
				.from(
					bar.querySelectorAll<HTMLElement>(
						"[data-bookmark-kind=\"folder\"]"
					)
				)
				.find(( element ) => element.dataset.bookmarkId === id );
			if ( !trigger ) return;
			const menu = trigger.closest<HTMLElement>(
				".bookmarks-bar-folder"
			);
			if ( menu ) {
				showSubmenu(
					id,
					trigger,
					Number( menu.dataset.bookmarkMenuLevel )
				);
			} else showFolder( id, trigger );
		}
	});
	const model = drag.model;
	const rootEntries = createMemo(() => bookmarkBarEntries( model() ) );
	const rootKeys = createMemo(() =>
		rootEntries().map(( entry ) => `${entry.kind}:${entry.id}` )
	);
	const folderIndex = createMemo(() =>
		new Map( model().folders.map(( folder ) => [ folder.id, folder ]) )
	);
	const itemIndex = createMemo(() =>
		new Map( model().items.map(( item ) => [ item.id, item ]) )
	);
	const entryFromKey = ( key: string ): BookmarkEntry => ({
		kind: key.startsWith( "folder:" ) ? "folder" : "item",
		id: key.slice( key.indexOf( ":" ) + 1 )
	});
	const name = ( entry: BookmarkEntry ) =>
		entry.kind === "folder"
			? folderIndex().get( entry.id )?.name
			: itemIndex().get( entry.id )?.name;
	const close = () => {
		closeSubmenus( 0 );
		popup.hidePopover();
	};
	const place = () => {
		if ( !anchor?.isConnected ) return;
		const rect = anchor.getBoundingClientRect();
		const barRect = bar.getBoundingClientRect();
		const inset = bar.clientLeft
			+ parseFloat( getComputedStyle( bar ).paddingLeft );
		setPosition( clampPopup(
			{
				x: rect.left - inset,
				y: barRect.bottom + readUiMetric( "popoverGap", popup )
			},
			popupSize( popup ),
			popupViewport( popup ),
			readUiMetric( "popoverEdge", popup )
		) );
	};
	const menuButtons = ( menu: HTMLElement ) =>
		Array
			.from( menu.querySelectorAll<HTMLButtonElement>( "button" ) )
			.filter(( button ) => button.closest( ".bookmarks-bar-folder" ) === menu );
	const focusItem = ( menu = popup, last = false ) => {
		const buttons = menuButtons( menu );
		buttons[last ? buttons.length - 1 : 0]?.focus();
	};
	const showSubmenu = (
		id: string,
		trigger: HTMLElement,
		level: number,
		focus = false
	) => {
		clearTimers();
		if ( submenus()[level]?.id !== id ) {
			setSubmenus(( current ) => [
				...current.slice( 0, level ),
				{ id, trigger }
			]);
		}
		if ( focus ) {
			queueMicrotask(() => {
				const menu = submenuElements.get( id );
				if ( menu ) focusItem( menu );
			});
		}
	};
	const hoverEntry = (
		entry: BookmarkEntry,
		trigger: HTMLElement,
		level: number
	) => {
		if ( drag.source() || level < 0 ) return;
		clearTimers();
		if ( entry.kind !== "folder" ) {
			closeSoon( level );
			return;
		}
		hoverTimer = setTimeout(
			() => showSubmenu( entry.id, trigger, level ),
			readUiMetric( "submenuOpenDelay", trigger )
		);
	};
	const menuKeyDown = (
		event: KeyboardEvent,
		menu: HTMLDivElement,
		level = 0
	) => {
		if ( event.defaultPrevented ) return;
		if (
			event.key === "ArrowLeft" || level > 0 && event.key === "Escape"
		) {
			event.preventDefault();
			event.stopPropagation();
			if ( level ) {
				const trigger = submenus()[level - 1]?.trigger;
				closeSubmenus( level - 1 );
				trigger?.focus();
			} else {
				const parent = folderIndex().get( browsing() ?? "" )?.parentId;
				if ( parent ) showFolder( parent );
				else {
					close();
					anchor?.focus();
				}
			}
			return;
		}
		focusListByKey( event, menuButtons( menu ) );
	};
	createEffect(() => {
		if ( !open() ) return;
		place();
		const resize = new ResizeObserver( place );
		resize.observe( popup );
		window.addEventListener( "resize", close );
		window.addEventListener( "blur", close );
		onCleanup(() => {
			resize.disconnect();
			window.removeEventListener( "resize", close );
			window.removeEventListener( "blur", close );
		});
	});
	createEffect(() => {
		const id = browsing();
		if ( open() && id && !folderIndex().has( id ) ) close();
		const index = folderIndex();
		const menus = submenus();
		const invalid = menus.findIndex(( menu, level ) =>
			!menu.trigger.isConnected || index.get( menu.id )?.parentId
				!== ( level ? menus[level - 1]?.id : id )
		);
		if ( invalid >= 0 ) closeSubmenus( invalid );
	});
	createEffect(() => {
		if ( drag.source() ) clearTimers();
	});
	const entryButton = ( entry: BookmarkEntry, level = -1 ) => {
		const menu = level >= 0;
		return (
			<button
				type="button"
				class={ menu ? "menu-item bookmark-menu-entry" : "bookmarks-bar-item" }
				classList={
					{
						pressed: !menu && open() && browsing() === entry.id,
						dragging: Boolean( drag.isSource( entry ) ),
						"bookmark-drop-before": drag.dropClass( entry, "before" ),
						"bookmark-drop-after": drag.dropClass( entry, "after" ),
						"bookmark-drop-inside": drag.dropClass( entry, "inside" )
					}
				}
				data-bookmark-kind={ entry.kind }
				data-bookmark-id={ entry.id }
				data-bookmark-surface={ menu ? "menu" : "bar" }
				data-bookmark-axis={ menu ? "vertical" : "horizontal" }
				aria-disabled={ entry.kind === "item" ? "true" : undefined }
				aria-haspopup={ entry.kind === "folder" ? "menu" : undefined }
				aria-expanded={
					entry.kind === "folder"
						? menu ? submenus()[level]?.id === entry.id : open() && browsing() === entry.id
						: undefined
				}
				aria-controls={
					entry.kind === "folder"
						? menu ? `${popupId}-${entry.id}` : popupId
						: undefined
				}
				title={
					entry.kind === "item"
						? `${name( entry )}\n${
							itemIndex().get( entry.id )?.url
						}\nSite navigation is not available yet`
						: folderPath( model().folders, entry.id )
							.map(( folder ) => folder.name )
							.join( " / " )
				}
				onPointerEnter={( event ) => hoverEntry( entry, event.currentTarget, level ) }
				onPointerLeave={
					() => {
						if ( menu && !drag.source() ) closeSoon( level );
					}
				}
				onPointerDown={
					( event ) => {
						clearTimers();
						drag.start( entry, event );
					}
				}
				onClick={
					( event ) => {
						if ( entry.kind !== "folder" ) return;
						if ( !menu && open() && browsing() === entry.id ) close();
						else {showFolder(
								entry.id,
								menu ? undefined : event.currentTarget
							);}
					}
				}
				onKeyDown={
					( event ) => {
						if (
							( menu && event.key !== "ArrowRight" )
							|| entry.kind !== "folder"
							|| ![ "ArrowDown", "ArrowUp", "ArrowRight" ].includes(
								event.key
							)
						) return;
						event.preventDefault();
						if ( menu ) {
							showSubmenu(
								entry.id,
								event.currentTarget,
								level,
								true
							);
						} else {
							showFolder( entry.id, event.currentTarget );
							queueMicrotask(() => focusItem( popup, event.key === "ArrowUp" ) );
						}
					}
				}
			>
				<Show
					when={ entry.kind === "folder" }
					fallback={ <Globe size={ 14 } /> }
				>
					<Folder size={ 14 } />
				</Show>
				<span class="bookmarks-bar-label">
					{ name( entry ) }
				</span>
				<Show when={ entry.kind === "folder" }>
					<Show
						when={ menu }
						fallback={ <ChevronDown size={ 11 } /> }
					>
						<ChevronRight size={ 13 } />
					</Show>
				</Show>
			</button>
		);
	};
	const folderContents = ( id: () => string | undefined, level: number ) => {
		const keys = createMemo(() => [
			...model()
				.folders
				.filter(( folder ) => folder.parentId === id() )
				.map(( folder ) => `folder:${folder.id}` ),
			...model()
				.items
				.filter(( item ) => item.folderId === id() )
				.map(( item ) => `item:${item.id}` )
		]);
		return (
			<>
				<div class="bookmark-menu-heading">
					<Show
						when={
							level === 0 && folderIndex()
								.get( id() ?? "" )
								?.parentId
						}
					>
						{
							( parent ) => (
								<button
									type="button"
									class="icon-button"
									aria-label="Parent folder"
									onClick={() => showFolder( parent() ) }
								>
									<ArrowLeft size={ 14 } />
								</button>
							)
						}
					</Show>
					<span>
						{ folderIndex().get( id() ?? "" )?.name }
					</span>
				</div>
				<Show when={ !keys().length }>
					<p class="bookmarks-bar-empty-folder">
						This folder is empty
					</p>
				</Show>
				<For each={ keys() }>
					{( key ) => entryButton( entryFromKey( key ), level ) }
				</For>
				<button
					class="menu-item"
					type="button"
					onClick={
						() => {
							const folder = id();
							close();
							props.browser.openPage( "bookmarks", folder );
						}
					}
				>
					Manage folder
				</button>
			</>
		);
	};
	const Submenu = (
		menu: { entry: { id: string; trigger: HTMLElement }; level: number }
	) => {
		let element!: HTMLDivElement;
		const [ location, setLocation ] = createSignal({ x: 0, y: 0 });
		const positionSubmenu = () => {
			const rect = menu.entry.trigger.getBoundingClientRect();
			const parent = menu.entry.trigger.closest(
				".bookmarks-bar-folder"
			)!
				.getBoundingClientRect();
			setLocation(
				placeSubmenu(
					{
						left: parent.left,
						right: parent.right,
						bottom: rect.bottom,
						top: rect.top
							- readUiMetric( "popoverPadding", element )
					},
					popupSize( element ),
					popupViewport( element ),
					{
						edge: readUiMetric( "popoverEdge", element ),
						gap: readUiMetric( "popoverGap", element )
					}
				)
			);
		};
		onMount(() => {
			submenuElements.set( menu.entry.id, element );
			element.showPopover();
			onCleanup(
				observePopupPosition( positionSubmenu, [
					element,
					menu.entry.trigger
				])
			);
			onCleanup(() => submenuElements.delete( menu.entry.id ) );
		});
		return (
			<div
				ref={ element }
				id={ `${popupId}-${menu.entry.id}` }
				popover="manual"
				class="popover bookmarks-bar-folder"
				aria-label={
					folderIndex()
						.get( menu.entry.id )
						?.name
				}
				style={
					{
						left: `${location().x}px`,
						top: `${location().y}px`
					}
				}
				data-bookmark-scroll="vertical"
				data-bookmark-menu-level={ menu.level }
				onPointerEnter={ clearTimers }
				onPointerLeave={
					() => {
						if ( !drag.source() ) closeSoon( menu.level - 1 );
					}
				}
				onKeyDown={( event ) => menuKeyDown( event, event.currentTarget, menu.level ) }
			>
				{ folderContents(() => menu.entry.id, menu.level ) }
			</div>
		);
	};
	return (
		<nav
			ref={ bar }
			class="bookmarks-bar pane-surface"
			aria-label="Bookmarks bar"
			classList={{ "is-bookmark-dragging": Boolean( drag.source() ) }}
			onContextMenu={
				( event ) => {
					if (
						( event.target as HTMLElement ).closest(
							".bookmarks-bar-folder"
						)
					) return;
					close();
					props.browser.openMenu( "bookmarks-bar", "", event );
				}
			}
			onDragStart={( event ) => event.preventDefault() }
		>
			<div
				class="bookmarks-bar-items"
				data-bookmark-scroll="horizontal"
				data-bookmark-kind="root"
				data-bookmark-id=""
				data-bookmark-axis="horizontal"
				data-bookmark-surface="bar"
			>
				<For each={ rootKeys() }>
					{( key ) => entryButton( entryFromKey( key ) ) }
				</For>
				<Show when={ !rootEntries().length }>
					<span class="bookmarks-bar-empty">
						Save your favorite pages in{" "}
						<button
							type="button"
							onClick={() => props.browser.openPage( "bookmarks" ) }
						>
							Bookmarks
						</button>.
					</span>
				</Show>
			</div>
			<button
				type="button"
				class="bookmarks-bar-item"
				title="New bookmark folder"
				aria-label="New bookmark folder"
				onClick={() => props.browser.openPage( "bookmarks", "new-folder" ) }
			>
				<FolderPlus size={ 14 } />
			</button>
			<button
				type="button"
				class="bookmarks-bar-item bookmarks-bar-manager"
				title="Manage bookmarks"
				onClick={() => props.browser.openPage( "bookmarks" ) }
			>
				<span>
					All bookmarks
				</span>
			</button>
			<div
				ref={ popup }
				id={ popupId }
				popover="auto"
				class="popover bookmarks-bar-folder"
				aria-label={
					folderIndex().get( browsing() ?? "" )?.name
						?? "Bookmark folder"
				}
				style={
					{
						left: `${position().x}px`,
						top: `${position().y}px`
					}
				}
				data-bookmark-scroll="vertical"
				onToggle={
					( event ) => {
						setOpen( event.newState === "open" );
						if ( event.newState === "closed" ) closeSubmenus( 0 );
					}
				}
				data-bookmark-menu-level="0"
				onPointerEnter={ clearTimers }
				onPointerLeave={
					() => {
						if ( !drag.source() ) closeSoon( 0 );
					}
				}
				onKeyDown={( event ) => menuKeyDown( event, event.currentTarget ) }
			>
				{ folderContents( browsing, 0 ) }
				<For each={ submenus() }>
					{( entry, index ) => <Submenu entry={ entry } level={ index() + 1 } /> }
				</For>
			</div>
		</nav>
	);
};
