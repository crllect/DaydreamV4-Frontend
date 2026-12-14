import { batch } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";
import { organizeTabs, visibleNeighbor } from "./model/tabGroups";
import { getMovingIds } from "./model/tabSelection";
import { type BrowserTab, GROUP_COLORS } from "./model/tabTypes";

type SelectionActions = {
	selectTab: ( id: string ) => void;
	newTab: () => string | undefined;
};

export const createTabGroups = (
	store: BrowserStore,
	{ selectTab, newTab }: SelectionActions
) => {
	const {
		tabs,
		activeId,
		railTabs,
		displayedIds,
		setTabs,
		groups,
		setGroups,
		menu,
		setMenu,
		groupName,
		setGroupName,
		groupColor,
		setGroupColor,
		tabIndex,
		splits,
		isDragging,
		pruneGroups,
		actionIds
	} = store;

	const changeTab = ( id: string, changes: Partial<BrowserTab> ) => {
		if ( isDragging() ) return;

		const ids = new Set(
			getMovingIds( tabs(), new Set( actionIds( id ) ), splits() )
		);

		batch(() => {
			setTabs(( current ) =>
				organizeTabs(
					current.map(( tab ) => ids.has( tab.id ) ? { ...tab, ...changes } : tab ),
					groups()
				)
			);
			pruneGroups();
		});
		setMenu( undefined );
	};

	const pinTab = ( id: string ) => {
		const tab = tabIndex().byId.get( id );

		if ( !tab ) return;

		changeTab( id, { pinned: !tab.pinned, groupId: undefined });
	};

	const toggleGroup = ( id: string ) => {
		const group = tabIndex().groupsById.get( id );

		if ( isDragging() || !group ) return;

		const hiding = new Set(
			tabs()
				.filter(( tab ) => tab.groupId === id )
				.map(( tab ) => tab.id )
		);
		batch(() => {
			setGroups(( current ) =>
				current.map(( member ) =>
					member.id === id ? { ...member, collapsed: !member.collapsed } : member
				)
			);

			if (
				group.collapsed
				|| !displayedIds().some(( shown ) => hiding.has( shown ) )
			) {
				return;
			}

			const hidden = new Set([ ...tabIndex().hiddenIds, ...hiding ]);
			const next = visibleNeighbor( railTabs(), hidden, activeId() );

			if ( next ) selectTab( next );
			else newTab();
		});
		setMenu( undefined );
	};

	const ungroup = ( id: string ) => {
		batch(() => {
			setGroups(( current ) => current.filter(( group ) => group.id !== id ) );
			setTabs(( current ) =>
				organizeTabs(
					current.map(( tab ) =>
						tab.groupId === id ? { ...tab, groupId: undefined } : tab
					),
					groups()
				)
			);
		});
		setMenu( undefined );
	};

	const createGroup = ( tabId: string ) => {
		const anchor = menu();
		const id = crypto.randomUUID();
		const color = GROUP_COLORS[groups().length % GROUP_COLORS.length];
		batch(() => {
			setGroups(( current ) => [
				...current,
				{ id, name: "", color, collapsed: false }
			]);
			changeTab( tabId, { groupId: id, pinned: false });
			setGroupName( "" );
			setGroupColor( color );
			setMenu( anchor && { ...anchor, kind: "edit-group", id });
		});
	};

	const editGroup = ( id: string ) => {
		const group = tabIndex().groupsById.get( id );

		if ( !group ) return;

		setGroupName( group.name );
		setGroupColor( group.color );
		setMenu(( current ) => current && { ...current, kind: "edit-group", id });
	};

	const newTabGroup = () => {
		if ( isDragging() ) return;
		const anchor = menu();
		batch(() => {
			const tabId = newTab();
			if ( !tabId ) return;
			setMenu( anchor );
			createGroup( tabId );
		});
	};

	const saveGroup = ( event: SubmitEvent ) => {
		event.preventDefault();
		const current = menu();

		if ( current?.kind !== "edit-group" ) return;

		setGroups(( value ) =>
			value.map(( group ) =>
				group.id === current.id
					? {
						...group,
						name: groupName().trim(),
						color: groupColor()
					}
					: group
			)
		);
		setMenu( undefined );
	};

	return {
		changeTab,
		pinTab,
		toggleGroup,
		ungroup,
		createGroup,
		newTabGroup,
		editGroup,
		saveGroup
	};
};
