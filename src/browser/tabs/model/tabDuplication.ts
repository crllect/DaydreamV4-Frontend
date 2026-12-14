import { cloneNavigation } from "@browser/navigation/history";
import { getMovingIds } from "./tabSelection";
import { getRailTabs, getSplitForTab } from "./tabSplit";
import { type BrowserTab, type SplitView } from "./tabTypes";

export const duplicateTabs = (
	tabs: BrowserTab[],
	ids: string[],
	splits: SplitView[]
) => {
	const rail = getRailTabs( tabs, splits );
	const sourceIds = new Set( getMovingIds( rail, new Set( ids ), splits ) );
	const copies = new Map(
		rail.filter(( tab ) => sourceIds.has( tab.id ) ).map(( tab ) => [
			tab.id,
			{
				...tab,
				id: crypto.randomUUID(),
				navigation: cloneNavigation( tab.navigation )
			}
		])
	);
	const nextTabs = rail.flatMap(( tab ) => {
		const copy = copies.get( tab.id );
		if ( !copy ) return [ tab ];
		const pair = getSplitForTab( splits, tab.id );
		if ( !pair ) return [ tab, copy ];
		return tab.id === pair.left ? [ tab ] : [ tab, copies.get( pair.left )!, copy ];
	});
	const nextSplits = splits.flatMap(( pair ) => {
		const left = copies.get( pair.left );
		const right = copies.get( pair.right );
		return left && right ? [{ ...pair, left: left.id, right: right.id }] : [];
	});

	return { tabs: nextTabs, splits: [ ...splits, ...nextSplits ], copies };
};
