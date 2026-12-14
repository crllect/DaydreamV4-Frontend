import { type TabDropTarget, getDragBlocks } from "./tabDragging";
import { reorder } from "./tabOrdering";
import { getRailTabs, getSplitForTab } from "./tabSplit";
import { type BrowserTab, type SplitPair, type TabGroup } from "./tabTypes";

export const organizeTabs = (
	tabs: BrowserTab[],
	groups: TabGroup[]
): BrowserTab[] => {
	const grouped = new Map(
		groups.map(( group ) => [ group.id, [] as BrowserTab[] ])
	);
	const pinned: BrowserTab[] = [];
	const sections: BrowserTab[][] = [];

	for ( const tab of tabs ) {
		const group = tab.groupId ? grouped.get( tab.groupId ) : undefined;
		const clean = tab.groupId && ( tab.pinned || !group )
			? { ...tab, groupId: undefined }
			: tab;

		if ( clean.pinned ) {
			pinned.push( clean );
		} else if ( group ) {
			if ( group.length === 0 ) sections.push( group );

			group.push( clean );
		} else {
			sections.push([ clean ]);
		}
	}

	return [ ...pinned, ...sections.flat() ];
};

export const insertTab = (
	tabs: BrowserTab[],
	groups: TabGroup[],
	tab: BrowserTab,
	placement?: { id: string; after: boolean },
	splits: readonly SplitPair[] = []
) => {
	if ( !placement ) return organizeTabs([ ...tabs, tab ], groups );

	const split = getSplitForTab( splits, placement.id );
	const anchorId = split ? ( placement.after ? split.right : split.left ) : placement.id;
	const rail = getRailTabs( tabs, splits );
	const anchor = rail.findIndex(( member ) => member.id === anchorId );
	if ( anchor < 0 ) return tabs;

	const next = [ ...rail ];
	next.splice( anchor + ( placement.after ? 1 : 0 ), 0, tab );
	return organizeTabs( next, groups );
};

export const reorderGroup = (
	tabs: BrowserTab[],
	groups: TabGroup[],
	groupId: string,
	targetId: string,
	splits: readonly SplitPair[] = []
) => {
	const blocks = getDragBlocks( getRailTabs( tabs, splits ), splits );
	const from = blocks.findIndex(( block ) => block.some(( tab ) => tab.groupId === groupId ) );
	const to = blocks.findIndex(( block ) => block.some(( tab ) => tab.id === targetId ) );

	if ( from < 0 || to < 0 || from === to ) return tabs;

	const pinned = tabs.filter(( tab ) => tab.pinned );

	return organizeTabs(
		[ ...pinned, ...reorder( blocks, from, to ).flat() ],
		groups
	);
};

const hasGroup = ( groups: TabGroup[], groupId?: string ) =>
	!groupId || groups.some(( group ) => group.id === groupId );

export const moveTabsToGroup = (
	tabs: BrowserTab[],
	groups: TabGroup[],
	ids: string[],
	groupId?: string,
	afterId?: string,
	beforeId?: string,
	splits: readonly SplitPair[] = [],
	boundary?: Pick<TabDropTarget, "beforeGroupId" | "afterGroupId">
) => {
	if ( !hasGroup( groups, groupId ) ) return tabs;

	const rail = getRailTabs( tabs, splits );
	const movingIds = new Set( ids );
	const moving = rail
		.filter(( tab ) => movingIds.has( tab.id ) && !tab.pinned )
		.map(( tab ) => ({ ...tab, groupId }));

	if ( !moving.length ) return tabs;

	const moved = new Set( moving.map(( tab ) => tab.id ) );
	const remaining: BrowserTab[] = [];
	let groupEnd = -1;

	for ( const tab of rail ) {
		if ( !moved.has( tab.id ) ) remaining.push( tab );

		if ( groupId && tab.groupId === groupId ) groupEnd = remaining.length;
	}

	const anchorId = beforeId ?? afterId;
	const split = anchorId ? getSplitForTab( splits, anchorId ) : undefined;
	const anchor = remaining.findIndex(
		( tab ) =>
			tab.id
				=== ( split ? ( beforeId ? split.left : split.right ) : anchorId )
	);
	let insertion = groupEnd < 0 ? remaining.length : groupEnd;
	const outsideGroup = boundary?.beforeGroupId ?? boundary?.afterGroupId;

	if ( outsideGroup && !groupId ) {
		const first = rail.findIndex(( tab ) => tab.groupId === outsideGroup );
		const last = rail.findLastIndex(( tab ) => tab.groupId === outsideGroup );

		if ( first >= 0 ) {
			const edge = boundary?.beforeGroupId ? first : last + 1;
			insertion = rail
				.slice( 0, edge )
				.filter(( tab ) => !moved.has( tab.id ) )
				.length;
		}
	} else if (
		anchor >= 0 && ( !groupId || remaining[anchor].groupId === groupId )
	) {
		insertion = beforeId ? anchor : anchor + 1;
		const anchorGroup = remaining[anchor].groupId;

		if ( !groupId && anchorGroup ) {
			for ( let index = 0; index < remaining.length; index++ ) {
				if ( remaining[index].groupId !== anchorGroup ) continue;

				if ( beforeId ) {
					insertion = index;
					break;
				}

				insertion = index + 1;
			}
		}
	}

	remaining.splice( insertion, 0, ...moving );

	return organizeTabs( remaining, groups );
};

export const alignSplitTabs = (
	tabs: BrowserTab[],
	groups: TabGroup[],
	split: SplitPair
) => {
	const left = tabs.find(( tab ) => tab.id === split.left );
	const right = tabs.find(( tab ) => tab.id === split.right );

	if ( !left || !right ) return tabs;

	const pinned = Boolean( left.pinned );
	const groupId = pinned ? undefined : left.groupId;

	if (
		Boolean( right.pinned ) === pinned
		&& left.groupId === groupId
		&& right.groupId === groupId
	) return tabs;

	return organizeTabs(
		getRailTabs(
			tabs.map(( tab ) =>
				tab.id === split.left || tab.id === split.right ? { ...tab, pinned, groupId } : tab
			),
			[ split ]
		),
		groups
	);
};

export const visibleNeighbor = (
	tabs: BrowserTab[],
	hiddenIds: ReadonlySet<string>,
	fromId: string
) => {
	const index = tabs.findIndex(( tab ) => tab.id === fromId );

	const visible = ( tab: BrowserTab ) => !hiddenIds.has( tab.id );

	const after = tabs.slice( index + 1 ).find( visible );
	const before = tabs.slice( 0, Math.max( index, 0 ) ).toReversed().find(
		visible
	);

	return ( after ?? before )?.id;
};
