import { type BrowserTab, type SplitPair, type SplitView } from "./tabTypes";

export const canSplitTabs = (
	tabs: BrowserTab[],
	left: string,
	right: string
) => {
	const ids = new Set([ left, right ]);

	return (
		ids.size === 2
		&& tabs.filter(( tab ) => ids.has( tab.id ) ).length === 2
	);
};

export const getSplitForTab = <T extends SplitPair>(
	splits: readonly T[],
	id: string
) => splits.find(( pair ) => pair.left === id || pair.right === id );

export const getSplitCandidates = (
	tabs: BrowserTab[],
	id: string,
	splits: readonly SplitPair[] = []
) => {
	if ( !tabs.some(( tab ) => tab.id === id ) ) return [];
	const pair = getSplitForTab( splits, id );
	const partner = pair?.left === id ? pair.right : pair?.left;
	return tabs.filter(( tab ) => tab.id !== id && tab.id !== partner );
};

export const getRailTabs = (
	tabs: BrowserTab[],
	splits: readonly SplitPair[] = []
) => {
	if ( !splits.length ) return tabs;

	const byId = new Map( tabs.map(( tab ) => [ tab.id, tab ]) );
	const pairs = new Map(
		splits.flatMap(( pair ) =>
			byId.has( pair.left ) && byId.has( pair.right )
				? [[ pair.left, pair ], [ pair.right, pair ]] as const
				: []
		)
	);
	const pinned: BrowserTab[] = [];
	const regular: BrowserTab[] = [];

	for ( const tab of tabs ) {
		const pair = pairs.get( tab.id );
		if ( pair && tab.id === pair.right ) continue;
		const section = tab.pinned ? pinned : regular;
		section.push( tab );
		if ( pair ) section.push( byId.get( pair.right )! );
	}

	return [ ...pinned, ...regular ];
};

export const swapSplit = ( split: SplitView ): SplitView => ({
	left: split.right,
	right: split.left,
	ratio: split.ratio
});
