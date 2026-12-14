import { visibleNeighbor } from "./tabGroups";
import { getMovingIds } from "./tabSelection";
import { getRailTabs, getSplitForTab } from "./tabSplit";
import { type BrowserTab, type SplitPair, type SplitView, createTab } from "./tabTypes";

export const getOtherTabIds = (
	tabs: BrowserTab[],
	ids: string[],
	splits: readonly SplitPair[] = []
) => {
	const keep = new Set( getMovingIds( tabs, new Set( ids ), splits ) );
	if ( !keep.size ) return [];
	return tabs.filter(( tab ) => !tab.pinned && !keep.has( tab.id ) ).map((
		tab
	) => tab.id );
};

export const getFollowingTabIds = (
	tabs: BrowserTab[],
	id: string,
	splits: readonly SplitPair[] = []
) => {
	const rail = getRailTabs( tabs, splits );
	const anchor = getSplitForTab( splits, id )?.right ?? id;
	const index = rail.findIndex(( tab ) => tab.id === anchor );
	return index < 0 ? [] : rail.slice( index + 1 ).filter(( tab ) => !tab.pinned ).map((
		tab
	) => tab.id );
};

export const ensureVisibleTab = (
	tabs: BrowserTab[],
	activeId: string | undefined,
	hiddenIds: ReadonlySet<string>
) => {
	const landing = activeId && hiddenIds.has( activeId )
		? visibleNeighbor( tabs, hiddenIds, activeId )
		: activeId;

	if ( landing ) return { tabs, activeId: landing };

	const replacement = createTab();

	return { tabs: [ ...tabs, replacement ], activeId: replacement.id };
};

export const afterClosing = (
	tabs: BrowserTab[],
	closingIds: string[],
	activeId: string,
	splits: readonly SplitView[] = [],
	includePinned = false
) => {
	const closing = new Set( closingIds );
	const remaining = tabs.filter(( tab ) =>
		!closing.has( tab.id ) || ( tab.pinned && !includePinned )
	);
	const remainingIds = new Set( remaining.map(( tab ) => tab.id ) );

	const exists = ( id: string ) => remainingIds.has( id );

	const split = getSplitForTab( splits, activeId );
	const pair = split ? [ split.left, split.right ] : [];
	const partner = pair.includes( activeId ) ? pair.find( exists ) : undefined;
	const index = tabs.findIndex(( tab ) => tab.id === activeId );
	const next = exists( activeId ) ? activeId : ( partner
		?? tabs.slice( index + 1 ).find(( tab ) => exists( tab.id ) )?.id
		?? remaining.at( -1 )?.id );

	return {
		tabs: remaining,
		activeId: next,
		splits: splits.filter(( pair ) => exists( pair.left ) && exists( pair.right ) )
	};
};

export const getCloseNeighbor = ( tabs: BrowserTab[], id: string ) => {
	const index = tabs.findIndex(( tab ) => tab.id === id );

	if ( index < 0 ) return undefined;

	return tabs.slice( index + 1 ).find(( tab ) => !tab.pinned )?.id;
};

export const getCloseAlignment = (
	scrollLeft: number,
	closeX: number,
	anchorX: number,
	offset: number,
	viewportWidth: number
) => {
	const position = scrollLeft + closeX - anchorX;
	const clamped = Math.max( 0, position );

	return {
		scrollLeft: clamped,
		offset: offset + Math.max( 0, -position ),
		scrollEnd: Math.ceil( clamped + viewportWidth )
	};
};
