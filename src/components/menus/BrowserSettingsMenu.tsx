import { TOOLBAR_ACTIONS } from "@browser/appearance/toolbarPreferences";
import type { Browser } from "@browser/createBrowser";
import { BrowserAppsMenu } from "@components/menus/BrowserAppsMenu";
import { ToolbarAction } from "@components/toolbar/ToolbarAction";
import Bookmark from "lucide-solid/icons/bookmark";
import Check from "lucide-solid/icons/check";
import Pencil from "lucide-solid/icons/pencil";
import Plus from "lucide-solid/icons/plus";
import { For, Show } from "solid-js";

export const BrowserSettingsMenu = ( props: { browser: Browser }) => {
	const { newTab } = props.browser;

	return (
		<>
			<div class="popover-heading">
				Browser Menu
			</div>
			<button class="menu-item" onClick={() => newTab() }>
				<Plus size={ 15 } />
				New tab
			</button>
			<For each={ TOOLBAR_ACTIONS }>
				{
					( action ) => (
						<ToolbarAction
							browser={ props.browser }
							action={ action }
							menuItem
						/>
					)
				}
			</For>
			<div class="menu-divider" />
			<button
				type="button"
				class="menu-item"
				aria-pressed={ props.browser.toolbar().bookmarksBar }
				onClick={ props.browser.toggleBookmarksBar }
			>
				<Bookmark size={ 15 } />
				Show bookmarks bar
				<Show when={ props.browser.toolbar().bookmarksBar }>
					<Check size={ 14 } class="selected-marker" />
				</Show>
			</button>
			<button
				type="button"
				class="menu-item"
				onClick={() => props.browser.openPage( "bookmarks" ) }
			>
				<Bookmark size={ 15 } />
				Manage bookmarks
			</button>
			<div class="menu-divider" />
			<BrowserAppsMenu browser={ props.browser } />
			<div class="menu-divider" />
			<button
				class="menu-item"
				onClick={ props.browser.personalizeBrowser }
			>
				<Pencil size={ 15 } />
				Personalize Browser
			</button>
		</>
	);
};
