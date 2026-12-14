import { batch } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";
import { prefersReducedMotion } from "../shared/reducedMotion";
import { duplicateTabs } from "./model/tabDuplication";
import { insertTab } from "./model/tabGroups";
import { toggleTabSelection } from "./model/tabSelection";
import { type BrowserTab, createTab } from "./model/tabTypes";

export const createTabSelection = (
	store: BrowserStore,
	releaseCloseAnchor: () => void,
	onNewTab?: ( id: string ) => void
) => {
	const {
		tabs,
		setTabs,
		setSplits,
		groups,
		activeId,
		splits,
		setActiveId,
		setMenu,
		setSelectedIds,
		tabElements,
		tabIndex,
		railTabs,
		actionIds,
		isDragging,
		expandGroups
	} = store;

	const selectTab = ( id: string, toggle = false ) => {
		const tab = tabIndex().byId.get( id );

		if ( isDragging() || !tab ) return;

		if ( toggle ) {
			setSelectedIds(( current ) =>
				toggleTabSelection( current, id, activeId(), splits() )
			);

			return;
		}

		batch(() => {
			expandGroups( new Set([ tab.groupId ]) );
			setSelectedIds( new Set([ id ]) );
			setActiveId( id );
		});
		tabElements
			.get( id )
			?.scrollIntoView({ block: "nearest", inline: "nearest" });
	};

	const addTab = ( tab: BrowserTab, adjacentTo?: string ) => {
		if ( isDragging() ) return;

		releaseCloseAnchor();
		batch(() => {
			expandGroups( new Set([ tab.groupId ]) );
			setTabs(( current ) =>
				insertTab(
					current,
					groups(),
					tab,
					adjacentTo !== undefined
						? { id: adjacentTo, after: true }
						: undefined,
					splits()
				)
			);
			selectTab( tab.id );
		});
		requestAnimationFrame(() =>
			tabElements.get( tab.id )?.scrollIntoView({
				block: "nearest",
				inline: "nearest",
				behavior: prefersReducedMotion() ? "auto" : "smooth"
			})
		);
		setMenu( undefined );
		onNewTab?.( tab.id );

		return tab.id;
	};

	const newTab = ( groupId?: string ) => addTab( createTab( groupId ) );
	const newPinnedTab = () => addTab({ ...createTab(), pinned: true });

	const newTabBeside = ( id: string ) => {
		const source = tabIndex().byId.get( id );
		if ( !source ) return;

		const anchor = railTabs().findLast(( tab ) =>
			source.pinned
				? tab.pinned
				: source.groupId
				? tab.groupId === source.groupId
				: tab.id === id
		);
		addTab( createTab(), anchor?.id );
	};

	const newTabInSection = ( id: string ) => {
		const source = tabIndex().byId.get( id );
		if ( !source ) return;
		addTab({ ...createTab( source.groupId ), pinned: source.pinned }, id );
	};

	const duplicateTab = ( id: string ) => {
		if ( isDragging() ) return;
		const next = duplicateTabs( tabs(), actionIds( id ), splits() );
		if ( !next.copies.size ) return;

		releaseCloseAnchor();
		const copies = [ ...next.copies.values() ];
		const active = next.copies.get( activeId() )
			?? next.copies.get( id )
			?? copies[0];
		batch(() => {
			expandGroups( new Set( copies.map(( tab ) => tab.groupId ) ) );
			setTabs( next.tabs );
			setSplits( next.splits );
			setSelectedIds( new Set( copies.map(( tab ) => tab.id ) ) );
			setActiveId( active.id );
			setMenu( undefined );
		});
		requestAnimationFrame(() =>
			tabElements.get( active.id )?.scrollIntoView({
				block: "nearest",
				inline: "nearest",
				behavior: prefersReducedMotion() ? "auto" : "smooth"
			})
		);
	};

	return {
		selectTab,
		newTab,
		newPinnedTab,
		newTabBeside,
		newTabInSection,
		duplicateTab
	};
};
