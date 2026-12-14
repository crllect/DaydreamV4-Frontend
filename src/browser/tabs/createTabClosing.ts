import { batch, onCleanup } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";
import type { AnimateLayout } from "./createTabAnimation";
import { afterClosing, ensureVisibleTab, getCloseAlignment, getCloseNeighbor, getFollowingTabIds, getOtherTabIds } from "./model/tabClosing";

const CLOSE_RESIZE_DELAY = 500;

export const createTabClosing = (
	store: BrowserStore,
	animateLayout: AnimateLayout,
	revoke: ( id: string ) => void = () => {}
) => {
	const {
		tabs,
		setTabs,
		activeId,
		setActiveId,
		vertical,
		closeAnchor,
		setCloseAnchor,
		closeOffset,
		setCloseOffset,
		setCloseScrollEnd,
		splits,
		setSplits,
		setMenu,
		selectedIds,
		setSelectedIds,
		tabElements,
		groupElements,
		visibleTabs,
		tabIndex,
		isDragging,
		pruneGroups,
		actionIds,
		refs
	} = store;
	let resizeTimer: ReturnType<typeof setTimeout> | undefined;
	let restoreAnimations: Animation[] = [];

	const cancelRestore = () => {
		restoreAnimations.forEach(( animation ) => animation.cancel() );
		restoreAnimations = [];
	};

	const closeButtonRect = ( id: string ) =>
		tabElements
			.get( id )
			?.querySelector<HTMLElement>( ".tab-close" )
			?.getBoundingClientRect();

	const releaseCloseAnchor = ( smooth = false ) => {
		clearTimeout( resizeTimer );
		cancelRestore();

		const reset = () =>
			batch(() => {
				setCloseAnchor( undefined );
				setCloseOffset( 0 );
				setCloseScrollEnd( 0 );
			});

		if ( !smooth || !closeAnchor() || vertical() || !refs.tabList ) {
			reset();

			return;
		}

		const newTabButton = refs
			.tabList
			.closest( ".tabbar" )
			?.querySelector<HTMLElement>( ".new-tab-button" );
		const animations = animateLayout(
			[
				...tabElements.values(),
				...groupElements.values(),
				...( newTabButton ? [ newTabButton ] : [] )
			],
			reset,
			true
		);
		restoreAnimations = animations;
		void Promise
			.allSettled(
				animations.map(( animation ) => animation.finished )
			)
			.then(() => {
				if ( restoreAnimations === animations ) restoreAnimations = [];
			});
	};

	const alignCloseAnchor = () => {
		const anchor = closeAnchor();
		const rect = anchor && closeButtonRect( anchor.id );

		if ( !anchor || !rect || !refs.tabList ) return;

		const alignment = getCloseAlignment(
			refs.tabList.scrollLeft,
			rect.left + rect.width / 2,
			anchor.x,
			closeOffset(),
			refs.tabList.clientWidth
		);
		batch(() => {
			setCloseOffset( alignment.offset );
			setCloseScrollEnd( alignment.scrollEnd );
		});
		refs.tabList.scrollLeft = alignment.scrollLeft;
	};

	const holdCloseAnchor = ( id: string ) => {
		const rect = tabElements.get( id )?.getBoundingClientRect();
		const button = closeButtonRect( id );

		if ( !rect || !button ) {
			releaseCloseAnchor();

			return;
		}

		const rail = visibleTabs();
		const neighbor = getCloseNeighbor( rail, id );
		const remaining = neighbor
			? undefined
			: rail.find(( tab ) => tab.id !== id && !tab.pinned );
		const previous = closeAnchor();
		const sameAnchor = previous?.id === id;
		batch(() => {
			setCloseScrollEnd(
				neighbor
					? Math.ceil(
						refs.tabList!.scrollLeft + refs.tabList!.clientWidth
					)
					: 0
			);
			setCloseAnchor({
				id: neighbor ?? id,
				terminalWidth: remaining
					? tabElements
						.get( remaining.id )
						?.getBoundingClientRect()
						.width
					: undefined,
				width: sameAnchor ? previous.width : rect.width,
				x: sameAnchor ? previous.x : button.left + button.width / 2
			});
		});
	};

	const closeTabs = (
		ids: string[],
		lockSize = false,
		includePinned = false
	) => {
		if ( isDragging() ) return;

		const next = afterClosing(
			tabs(),
			ids,
			activeId(),
			splits(),
			includePinned
		);

		if ( next.tabs.length === tabs().length ) return;
		const remainingIds = new Set( next.tabs.map(( tab ) => tab.id ) );
		for ( const tab of tabs() ) {
			if ( !remainingIds.has( tab.id ) ) revoke( tab.id );
		}

		cancelRestore();

		if ( lockSize && !vertical() && refs.tabList ) {
			holdCloseAnchor( ids[0]);
			clearTimeout( resizeTimer );
			resizeTimer = setTimeout(
				() => releaseCloseAnchor( true ),
				CLOSE_RESIZE_DELAY
			);
		} else {
			releaseCloseAnchor();
		}

		const { tabs: nextTabs, activeId: nextActiveId } = ensureVisibleTab(
			next.tabs,
			next.activeId,
			tabIndex().hiddenIds
		);
		batch(() => {
			setSplits( next.splits );
			pruneGroups( nextTabs );
			setTabs( nextTabs );
			const remaining = new Set( nextTabs.map(( tab ) => tab.id ) );
			const selection = new Set(
				[ ...selectedIds() ].filter(( id ) => remaining.has( id ) )
			);
			setSelectedIds(
				selection.size ? selection : new Set([ nextActiveId ])
			);
			setActiveId( nextActiveId );
		});
		alignCloseAnchor();
		setMenu( undefined );
	};

	const closeSelection = (
		id: string,
		lockSize = false,
		includePinned = false
	) => {
		const ids = actionIds( id );
		closeTabs( ids, lockSize && ids.length === 1, includePinned );
	};

	const otherTabIds = ( id: string ) => getOtherTabIds( tabs(), actionIds( id ), splits() );
	const followingTabIds = ( id: string ) => getFollowingTabIds( tabs(), id, splits() );
	const closeOtherTabs = ( id: string ) => closeTabs( otherTabIds( id ) );
	const closeFollowingTabs = ( id: string ) => closeTabs( followingTabIds( id ) );

	onCleanup(() => {
		clearTimeout( resizeTimer );
		cancelRestore();
	});

	return {
		releaseCloseAnchor,
		closeTabs,
		closeSelection,
		otherTabIds,
		followingTabIds,
		closeOtherTabs,
		closeFollowingTabs
	};
};
