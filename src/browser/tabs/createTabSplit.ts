import { batch } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";
import { alignSplitTabs } from "./model/tabGroups";

export const createTabSplit = (
	store: BrowserStore,
	releaseCloseAnchor: () => void
) => {
	const {
		setTabs,
		groups,
		activeId,
		setActiveId,
		setSplit,
		setSplits,
		setMenu,
		setSelectedIds,
		isDragging,
		splitCandidates,
		tabIndex,
		expandGroups,
		pruneGroups
	} = store;

	const startSplit = ( left: string, right: string ) => {
		if (
			isDragging()
			|| !splitCandidates( left ).some(( tab ) => tab.id === right )
		) return;
		releaseCloseAnchor();

		batch(() => {
			setSplits(( pairs ) => [
				...pairs.filter(( pair ) =>
					![ pair.left, pair.right ].some(( id ) => id === left || id === right )
				),
				{ left, right, ratio: 0.5 }
			]);
			setTabs(( current ) => alignSplitTabs( current, groups(), { left, right }) );
			pruneGroups();
			setActiveId( left );
			setSelectedIds( new Set([ left ]) );
			expandGroups(
				new Set([
					tabIndex().byId.get( left )?.groupId,
					tabIndex().byId.get( right )?.groupId
				])
			);
		});
		setMenu( undefined );
	};

	const exitSplit = ( keep = activeId() ) => {
		batch(() => {
			setSplits(( pairs ) =>
				pairs.filter(( pair ) => pair.left !== keep && pair.right !== keep )
			);
			setActiveId( keep );
			setSelectedIds( new Set([ keep ]) );
		});
		setMenu( undefined );
	};

	const resetRatio = () => setSplit(( current ) => current && { ...current, ratio: 0.5 });

	return { startSplit, exitSplit, resetRatio };
};
