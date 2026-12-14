import type { Menu } from "@browser/browserTypes";
import { observePopupPosition } from "@browser/shared/ui/observePopupPosition";
import { clampPopup, placeDropdown, popupSize, popupViewport } from "@browser/shared/ui/popupPosition";
import { readUiMetric } from "@browser/shared/ui/uiMetrics";
import { uiBody, uiRoot } from "@browser/shared/ui/uiRoot";
import { createEffect, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";

export const createTabMenus = (
	store: BrowserStore,
	startSplit: ( left: string, right: string ) => void
) => {
	const {
		menu,
		setMenu,
		activeId,
		selectedIds,
		setSelectedIds,
		isDragging,
		canStartSplit,
		tabElements,
		toolbar,
		vertical
	} = store;
	const anchors = new Map<NonNullable<Menu["trigger"]>, HTMLElement>();
	const [ anchorVersion, setAnchorVersion ] = createSignal( 0 );
	const menuOpen = createMemo(() => Boolean( menu() ) );
	let popover: HTMLElement | undefined;
	let contextPoint: { x: number; y: number } | undefined;

	const splitWithOnlyPartner = ( id: string ) => {
		const candidates = store.splitCandidates( id );
		if ( candidates.length !== 1 ) return false;
		startSplit( id, candidates[0].id );
		return true;
	};

	const positionMenu = () => {
		const current = menu();

		if ( !current || !popover?.isConnected ) return;

		const anchor = current.trigger ? anchors.get( current.trigger ) : undefined;

		if ( current.trigger && !anchor?.isConnected ) return;

		const spacing = {
			edge: readUiMetric( "popoverEdge", popover ),
			gap: readUiMetric( "popoverGap", popover )
		};
		const position = anchor
			? placeDropdown(
				anchor.getBoundingClientRect(),
				popupSize( popover ),
				popupViewport( popover ),
				spacing,
				{ align: current.kind === "site-info" ? "start" : "end" }
			)
			: clampPopup(
				contextPoint ?? current,
				popupSize( popover ),
				popupViewport( popover ),
				spacing.edge
			);
		const { x, y } = position;
		if ( current.x !== x || current.y !== y ) {
			setMenu({ ...current, x, y });
		}
	};

	const registerMenuAnchor = (
		trigger: NonNullable<Menu["trigger"]>,
		element: HTMLElement
	) => {
		anchors.set( trigger, element );
		setAnchorVersion(( current ) => current + 1 );
		onCleanup(() => {
			if ( anchors.get( trigger ) !== element ) return;

			anchors.delete( trigger );
			setAnchorVersion(( current ) => current + 1 );
		});
	};

	const registerMenuPopover = ( element: HTMLElement ) => {
		popover = element;
		setAnchorVersion(( current ) => current + 1 );
		onMount(() => onCleanup( observePopupPosition( positionMenu, [ element ]) ) );
		onCleanup(() => {
			if ( popover === element ) popover = undefined;
		});
	};

	const dismissMenu = ( event: PointerEvent ) => {
		const target = uiRoot().elementFromPoint(
			event.clientX,
			event.clientY
		);
		if ( !target ) {
			setMenu( undefined );
			return;
		}
		const inside = target.closest( ".popover, [data-menu-trigger]" );

		if (
			menu()?.kind === "split"
			&& target.closest( ".browser-tab[data-tab-id]" )
		) return;

		if ( !inside ) setMenu( undefined );
	};

	const keyDown = ( event: KeyboardEvent ) => {
		if ( event.key !== "Escape" ) return;

		event.preventDefault();
		closeMenu();
	};

	const closeMenu = () => {
		const current = menu();
		setMenu( undefined );
		if ( current?.kind === "site-info" ) {
			anchors.get( "site-info" )?.focus({ preventScroll: true });
		}
	};

	const openMenu = (
		kind: Menu["kind"],
		id: string,
		event: MouseEvent,
		trigger?: Menu["trigger"]
	) => {
		if ( isDragging() ) return;
		if ( kind === "split" && !canStartSplit( id ) ) return;

		event.preventDefault();
		event.stopPropagation();

		if (
			trigger
			&& ( menu()?.trigger === trigger
				|| ( trigger === "split" && menu()?.kind === "split" ))
		) {
			setMenu( undefined );

			return;
		}

		if ( kind === "split" && splitWithOnlyPartner( id ) ) return;

		const rect = ( event.currentTarget as HTMLElement )
			.getBoundingClientRect();
		const context = event.type === "contextmenu";
		contextPoint = context ? { x: event.clientX, y: event.clientY } : undefined;

		let contextId = id;

		if ( kind === "tab" ) {
			const selection = selectedIds();

			if ( selection.size > 1 ) {
				contextId = selection.has( activeId() ) ? activeId() : [ ...selection ][0];
			} else if ( !selection.has( id ) ) {
				setSelectedIds( new Set([ id ]) );
			}
		}

		setMenu({
			kind,
			id: contextId,
			x: context ? event.clientX : rect.left,
			y: context ? event.clientY : rect.bottom,
			trigger
		});
	};

	const openSplitMenu = ( id: string ) => {
		const current = menu();

		if ( !current || isDragging() || !canStartSplit( id ) ) return;
		if ( splitWithOnlyPartner( id ) ) return;

		const rect = tabElements.get( id )?.getBoundingClientRect();
		contextPoint = undefined;

		const gap = readUiMetric( "popoverGap" );
		setMenu({
			kind: "split",
			id,
			x: vertical() && rect ? rect.right + gap : current.x,
			y: !vertical() && rect ? rect.bottom + gap : current.y
		});
	};

	const openTabStripMenu = ( event: MouseEvent ) => {
		const target = event.target as HTMLElement;
		if (
			target.closest(
				"button, .browser-tab, .group-label, .sidebar-resizer, .popover"
			)
		) return;
		openMenu( "tab-strip", "", event );
	};

	createEffect(() => {
		anchorVersion();
		toolbar();
		vertical();
		positionMenu();
	});

	createEffect(() => {
		const open = menuOpen();
		uiBody().classList.toggle( "menu-open", open );

		if ( !open ) {
			contextPoint = undefined;
			return;
		}

		window.addEventListener( "pointerdown", dismissMenu );
		window.addEventListener( "keydown", keyDown );
		onCleanup(() => {
			window.removeEventListener( "pointerdown", dismissMenu );
			window.removeEventListener( "keydown", keyDown );
		});
	});

	onCleanup(() => uiBody().classList.remove( "menu-open" ) );

	return {
		openMenu,
		closeMenu,
		openSplitMenu,
		openTabStripMenu,
		registerMenuAnchor,
		registerMenuPopover
	};
};
