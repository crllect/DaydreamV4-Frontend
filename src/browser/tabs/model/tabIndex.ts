import { getSplitForTab } from "./tabSplit";
import { type BrowserTab, type SplitPair, type TabGroup } from "./tabTypes";

export const getTabIndex = (
	tabs: BrowserTab[],
	groups: TabGroup[],
	railTabs: BrowserTab[],
	splits: readonly SplitPair[] = []
) => {
	const byId = new Map<string, BrowserTab>();
	const positions = new Map<string, number>();
	const groupsById = new Map(
		groups.map(( group ) => [ group.id, group ])
	);
	const groupLabels = new Map<string, string>();
	const headersById = new Map<string, TabGroup[]>();
	const hiddenIds = new Set<string>();
	let pinnedCount = 0;
	tabs.forEach(( tab, index ) => {
		byId.set( tab.id, tab );
		positions.set( tab.id, index );
	});

	const isCollapsed = ( tab?: BrowserTab ) =>
		Boolean( groupsById.get( tab?.groupId ?? "" )?.collapsed );
	const firstByGroup = new Map<string, string>();

	for ( const tab of railTabs ) {
		const split = getSplitForTab( splits, tab.id );
		const splitHidden = split
			&& [ split.left, split.right ].some(( id ) => isCollapsed( byId.get( id ) ) );

		if ( tab.pinned ) pinnedCount++;

		if ( split ? splitHidden : isCollapsed( tab ) ) {
			hiddenIds.add( tab.id );
		}

		if ( tab.groupId && !firstByGroup.has( tab.groupId ) ) {
			firstByGroup.set( tab.groupId, tab.id );
		}

		const rightGroupId = split ? byId.get( split.right )?.groupId : undefined;
		if (
			tab.id === split?.left && rightGroupId && !firstByGroup
				.has( rightGroupId )
		) {
			firstByGroup.set( rightGroupId, tab.id );
		}
	}

	groups.forEach(( group, index ) => {
		groupLabels.set( group.id, group.name || `Group ${index + 1}` );
		const id = firstByGroup.get( group.id );

		if ( !id ) return;

		const headers = headersById.get( id ) ?? [];
		headers.push( group );
		headersById.set( id, headers );
	});

	return {
		byId,
		positions,
		groupsById,
		groupLabels,
		headersById,
		hiddenIds,
		pinnedCount
	};
};
