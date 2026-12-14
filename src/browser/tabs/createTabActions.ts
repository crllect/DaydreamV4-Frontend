import type { BrowserStore } from "../createBrowserStore";

export const createTabActions = ( store: BrowserStore ) => {
	const toggleBookmark = ( id: string, selection = false ) => {
		const tab = store.tabIndex().byId.get( id );
		if ( store.isDragging() || !tab ) return;
		const ids = new Set( selection ? store.actionIds( id ) : [ id ]);
		store.setTabs(( current ) =>
			current.map(( member ) =>
				ids.has( member.id ) ? { ...member, bookmarked: !tab.bookmarked } : member
			)
		);
		store.setMenu( undefined );
	};

	return { toggleBookmark };
};
