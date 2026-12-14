import { getMovingIds } from "./tabSelection";
import { getSplitForTab } from "./tabSplit";
import { type BrowserTab, type SplitPair } from "./tabTypes";

export const reorder = <T>(
	items: readonly T[],
	from: number,
	to: number
): T[] => {
	const result = [ ...items ];
	const valid = from >= 0
		&& from < items.length
		&& to >= 0
		&& to < items.length;

	if ( !valid || from === to ) return result;

	const [ item ] = result.splice( from, 1 );
	result.splice( to, 0, item );

	return result;
};

export const sameSection = ( a: BrowserTab, b: BrowserTab ) =>
	Boolean( a.pinned ) === Boolean( b.pinned )
	&& ( a.pinned || a.groupId === b.groupId );

export const reorderTabs = (
	tabs: BrowserTab[],
	ids: string[],
	targetId: string,
	splits: readonly SplitPair[] = []
) => {
	const movingIds = new Set( getMovingIds( tabs, new Set( ids ), splits ) );
	const target = tabs.find(( tab ) => tab.id === targetId );

	if ( !target || movingIds.has( targetId ) ) return tabs;

	const selected = tabs.filter(( tab ) => movingIds.has( tab.id ) );
	const crossesGroup = Boolean(
		target.groupId
			&& !target.pinned
			&& selected.every(( tab ) => !tab.pinned && !tab.groupId )
	);
	const moving = selected.filter(
		( tab ) => crossesGroup || sameSection( tab, target )
	);

	if ( moving.length === 0 ) return tabs;

	const moved = new Set( moving.map(( tab ) => tab.id ) );
	const remaining = tabs.filter(( tab ) => !moved.has( tab.id ) );
	const split = getSplitForTab( splits, targetId );
	const partnerId = targetId === split?.left
		? split.right
		: targetId === split?.right
		? split.left
		: undefined;
	const targetIds = new Set([ targetId, partnerId ]);

	if ( crossesGroup ) {
		for ( const tab of remaining ) {
			if ( tab.groupId === target.groupId ) targetIds.add( tab.id );
		}
	}

	const backwards = tabs.indexOf( moving[0]) > tabs.indexOf( target );
	let edge = backwards ? remaining.length : 0;
	remaining.forEach(( tab, index ) => {
		if ( targetIds.has( tab.id ) ) {
			edge = backwards ? Math.min( edge, index ) : index + 1;
		}
	});
	remaining.splice( edge, 0, ...moving );

	return remaining;
};
