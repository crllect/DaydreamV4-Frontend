import { normalizeTheme } from "@browser/appearance/themes";
import { normalizeToolbar } from "@browser/appearance/toolbarPreferences";
import type { Browser } from "@browser/createBrowser";
import type { NavigationCommand } from "@browser/navigation/types";
import { normalizeBrowserPreferences } from "@browser/settings/browserPreferences";
import { isInternalPage } from "@browser/shared/protocols/builtins";
import { isShortcutAction } from "@browser/shortcuts/keyboardShortcuts";
import type { InternalPageState } from "./internalPageBridge";
import type { InternalRouteRequest } from "./internalRouterHistory";
import { parseInternalRoute } from "./internalRoutes";
import { normalizeNewTab } from "./newTabPreferences";

// Called reactively by shell composition. State never travels over Window RPC.
export function readInternalPageState ( browser: Browser ): InternalPageState {
	const root = document.documentElement;
	return {
		themePreferences: browser.theme(),
		toolbar: browser.toolbar(),
		vertical: browser.vertical(),
		compactSidebar: browser.compactSidebar(),
		preferences: browser.newTabPreferences(),
		browserPreferences: browser.browserPreferences(),
		dataReset: browser.dataReset(),
		customizing: browser.customizing(),
		saveError: browser.sessionSaveError(),
		latency: browser.serverLatency(),
		measuringLatency: browser.isMeasuringLatency(),
		themeStyle: root.style.cssText,
		themeId: root.dataset.theme ?? "",
		themeBackground: root.hasAttribute( "data-theme-background" )
	};
}

// Bridge checks the acknowledged binding first; this adapter validates all payloads.
export function createInternalPageActions (
	browser: Browser,
	request: (
		binding: NavigationCommand,
		change: InternalRouteRequest
	) => void,
	submit?: ( binding: NavigationCommand, value: string ) => void,
	showHelp?: ( binding: NavigationCommand ) => void
) {
	return ( input: unknown, binding: NavigationCommand ) => {
		if (
			!input
			|| typeof input !== "object"
			|| !( "type" in input )
			|| binding.target.kind !== "internal"
		) return;
		const message = input as Record<string, unknown>;
		switch ( message.type ) {
			case "submit":
				if ( typeof message.value === "string" ) {
					submit?.(
						binding,
						message.value
					);
				}
				break;
			case "route": {
				const change = message.change;
				if ( !change || typeof change !== "object" ) break;
				if (
					"delta" in change && Number.isSafeInteger( change.delta )
				) request( binding, { delta: change.delta as number });
				else if (
					"value" in change
					&& typeof change.value === "string"
					&& parseInternalRoute( change.value )
					&& "replace" in change
					&& typeof change.replace === "boolean"
				) {
					request( binding, {
						value: change.value,
						replace: change.replace
					});
				}
				break;
			}
			case "open-page":
				if ( isInternalPage( message.page ) ) {
					request( binding, {
						value: `/${message.page}${
							typeof message.query === "string" && message.query
								? `?q=${encodeURIComponent( message.query )}`
								: ""
						}`,
						replace: false
					});
				}
				break;
			case "appearance": {
				const change = message.change;
				if (
					!change
					|| typeof change !== "object"
					|| !( "field" in change )
					|| !( "value" in change )
				) break;
				switch ( change.field ) {
					case "themePreferences":
						browser.setTheme( normalizeTheme( change.value ) );
						break;
					case "toolbar":
						browser.setToolbar( normalizeToolbar( change.value ) );
						break;
					case "vertical":
						if (
							typeof change.value === "boolean"
							&& !browser.isDragging()
							&& !browser.isResizing()
						) {
							browser.releaseCloseAnchor();
							browser.setVertical( change.value );
						}
						break;
					case "compactSidebar":
						if ( typeof change.value === "boolean" ) {
							browser.setCompactSidebar( change.value );
						}
						break;
				}
				break;
			}
			case "shortcut":
				if ( isShortcutAction( message.action ) ) {
					browser.runShortcutAction( message.action, binding.tabId );
				}
				break;
			case "preferences":
				if ( "value" in message ) {
					browser.setNewTabPreferences(
						normalizeNewTab( message.value )
					);
				}
				break;
			case "browser-preferences":
				if ( "value" in message ) {
					browser.setBrowserPreferences(
						normalizeBrowserPreferences( message.value )
					);
				}
				break;
			case "show-help":
				if ( binding.target.page === "settings" ) showHelp?.( binding );
				break;
			case "reset-data":
				if ( binding.target.page === "settings" ) {
					browser.resetAllData();
				}
				break;
			case "focus":
				if ( !browser.isDragging() ) {
					browser.setActiveId( binding.tabId );
				}
				browser.setMenu( undefined );
				break;
			case "personalize":
				if ( browser.customizing() ) browser.setCustomizing( false );
				else browser.personalizeBrowser();
				break;
			case "refresh-latency":
				void browser.refreshServerLatency();
				break;
		}
	};
}
