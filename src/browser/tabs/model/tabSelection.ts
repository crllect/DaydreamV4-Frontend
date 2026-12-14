import { getSplitForTab } from "./tabSplit";
import { type BrowserTab, type SplitPair } from "./tabTypes";

export const toggleTabSelection = (
	selected: ReadonlySet<string>,
	id: string,
	activeId: string,
	splits: readonly SplitPair[] = []
) => {
	const next = new Set( selected );
	next.add( activeId );

	const split = getSplitForTab( splits, id );
	const ids = split ? [ split.left, split.right ] : [ id ];

	if ( ids.includes( activeId ) ) return next;

	const remove = ids.some(( member ) => selected.has( member ) );

	for ( const member of ids ) {
		if ( remove ) next.delete( member );
		else next.add( member );
	}

	return next;
};

export const getMovingIds = (
	tabs: BrowserTab[],
	ids: ReadonlySet<string>,
	splits: readonly SplitPair[] = []
) => {
	const moving = new Set( ids );

	for ( const split of splits ) {
		if ( ids.has( split.left ) || ids.has( split.right ) ) {
			moving.add( split.left );
			moving.add( split.right );
		}
	}

	return tabs.filter(( tab ) => moving.has( tab.id ) ).map(( tab ) => tab.id );
};
