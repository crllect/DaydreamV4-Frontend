import type { InternalPageId } from "@browser/internalPages/internalPages";
import type { NewTabPreferences } from "@browser/internalPages/newTabPreferences";
import type { ServerLatency } from "@browser/internalPages/serverLatency";
import type { BrowserPreferences } from "@browser/settings/browserPreferences";
import type { SiteDataResetState } from "@browser/shared/data/createSiteDataReset";
import type { ShortcutAction } from "@browser/shortcuts/keyboardShortcuts";

import type { ThemePreferences } from "@browser/appearance/themes";
import type { ToolbarPreferences } from "@browser/appearance/toolbarPreferences";

export type AppearanceState = {
	themePreferences: ThemePreferences;
	toolbar: ToolbarPreferences;
	vertical: boolean;
	compactSidebar: boolean;
};
export type AppearanceChange = { field: "themePreferences"; value: ThemePreferences } | {
	field: "toolbar";
	value: ToolbarPreferences;
} | { field: "vertical" | "compactSidebar"; value: boolean };

export const internalPageChannel = "daydream-internal-page";

export type InternalPageState = AppearanceState & {
	preferences: NewTabPreferences;
	browserPreferences: BrowserPreferences;
	dataReset: SiteDataResetState;
	customizing: boolean;
	saveError: string;
	latency: ServerLatency;
	measuringLatency: boolean;
	themeStyle: string;
	themeId: string;
	themeBackground: boolean;
};

export type InternalPageCommand =
	| { type: "submit"; value: string }
	| {
		type: "route";
		change: import("./internalRouterHistory").InternalRouteRequest;
	}
	| { type: "rendered"; path: string }
	| {
		type: "ready" | "focus" | "personalize" | "refresh-latency" | "reset-data" | "show-help";
	}
	| { type: "open-page"; page: InternalPageId; query?: string }
	| { type: "preferences"; value: NewTabPreferences }
	| { type: "browser-preferences"; value: BrowserPreferences }
	| { type: "appearance"; change: AppearanceChange }
	| { type: "shortcut"; action: ShortcutAction };

let dispatch: (( command: InternalPageCommand ) => void) | undefined;
export const bindPageCommands = (
	send: ( command: InternalPageCommand ) => void
) => {
	dispatch = send;
	return () => {
		if ( dispatch === send ) dispatch = undefined;
	};
};
// No global Window RPC fallback: standalone entries have no shell authority.
export const sendPageCommand = ( command: InternalPageCommand ) => dispatch?.( command );
