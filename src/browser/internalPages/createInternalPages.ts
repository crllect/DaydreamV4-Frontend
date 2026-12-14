import type { NavigationService } from "@browser/navigation/createNavigation";
import { createSignal } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";
import { type InternalPageId } from "./internalPages";

export const createInternalPages = (
	store: BrowserStore,
	navigation: NavigationService
) => {
	const [ findOpen, setFindOpen ] = createSignal( false );

	const openPage = (
		page: InternalPageId,
		query = "",
		id = store.activeId()
	) => {
		if ( store.isDragging() ) return;
		navigation.submit(
			id,
			`ddx://${page}/${query ? `?q=${encodeURIComponent( query )}` : ""}`
		);
		store.setMenu( undefined );
		setFindOpen( false );
	};

	const openPageInput = ( value: string ) => {
		if ( store.isDragging() ) return false;
		return navigation.submit( store.activeId(), value ).status
			=== "accepted";
	};

	return { openPage, openPageInput, findOpen, setFindOpen };
};
