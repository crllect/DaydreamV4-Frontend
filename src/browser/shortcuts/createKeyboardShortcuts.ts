import { uiActiveElement, uiRoot } from "@browser/shared/ui/uiRoot";
import type { Setter } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";
import type { InternalPageId } from "../internalPages/internalPages";
import { type ShortcutAction, listenForShortcuts } from "./keyboardShortcuts";

type ShortcutController =
	& Pick<
		BrowserStore,
		| "browserPreferences"
		| "activeId"
		| "visibleTabs"
		| "isDragging"
		| "isResizing"
		| "isDisplayed"
		| "vertical"
		| "setVertical"
		| "setMenu"
	>
	& {
		newTab: () => void;
		closeTabs: (
			ids: string[],
			lockSize?: boolean,
			includePinned?: boolean
		) => void;
		selectTab: ( id: string ) => void;
		openPage: ( page: InternalPageId ) => void;
		setFindOpen: Setter<boolean>;
		toggleBookmarksBar: () => void;
		releaseCloseAnchor: () => void;
	};

export const createKeyboardShortcuts = ( browser: ShortcutController ) => {
	const focusAddress = () => {
		const input = uiRoot().querySelector<HTMLInputElement>(
			".address-bar input"
		);
		input?.focus();
		input?.select();
	};
	const focusActivePage = () => {
		const frame = uiRoot().querySelector<HTMLIFrameElement>(
			".page-pane.focused-pane .internal-page-frame"
		);
		frame?.focus();
		if ( !frame || uiActiveElement() !== frame ) focusAddress();
	};
	const runShortcutAction = ( action: ShortcutAction, sourceId?: string ) => {
		const keyboard = browser.browserPreferences().keyboard;
		if (
			!keyboard.enabled || !keyboard.bindings[action] || browser
				.isDragging() || browser
				.isResizing()
		) return;
		if ( sourceId ) {
			if ( !browser.isDisplayed( sourceId ) ) return;
			browser.selectTab( sourceId );
		}
		browser.setMenu( undefined );
		switch ( action ) {
			case "new-tab":
				browser.newTab();
				focusAddress();
				break;
			case "close-tab":
				browser.closeTabs([ browser.activeId() ], false, true );
				focusActivePage();
				break;
			case "address":
				focusAddress();
				break;
			case "find":
				browser.setFindOpen( true );
				queueMicrotask(() =>
					uiRoot()
						.querySelector<HTMLInputElement>( ".find-bar input" )
						?.focus()
				);
				break;
			case "bookmarks-bar":
				browser.toggleBookmarksBar();
				break;
			case "tab-layout":
				browser.releaseCloseAnchor();
				browser.setVertical(( value ) => !value );
				break;
			case "settings":
				browser.openPage( "settings" );
				break;
			case "next-tab":
			case "previous-tab": {
				const tabs = browser.visibleTabs();
				const index = tabs.findIndex(( tab ) => tab.id === browser.activeId() );
				const next = tabs[
					( index
						+ ( action === "next-tab" ? 1 : -1 )
						+ tabs.length ) % tabs.length
				];
				if ( next ) {
					browser.selectTab( next.id );
					focusActivePage();
				}
				break;
			}
		}
	};
	listenForShortcuts(
		() => browser.browserPreferences().keyboard,
		runShortcutAction
	);
	return { runShortcutAction };
};
