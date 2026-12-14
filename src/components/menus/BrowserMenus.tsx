import type { Browser } from "@browser/createBrowser";
import { BrowserSettingsMenu } from "@components/menus/BrowserSettingsMenu";
import { Match, Show, Switch } from "solid-js";
import { BookmarksBarContextMenu } from "./BookmarksBarContextMenu";
import { ExtensionsMenu } from "./ExtensionsMenu";
import { GroupContextMenu } from "./GroupContextMenu";
import { GroupEditor } from "./GroupEditor";
import { NewTabContextMenu } from "./NewTabContextMenu";
import { ProfileMenu } from "./ProfileMenu";
import { SiteInfoMenu } from "./SiteInfoMenu";
import { SplitMenu } from "./SplitMenu";
import { TabContextMenu } from "./TabContextMenu";
import { TabLayoutContextMenu } from "./TabLayoutContextMenu";
import { TabSearchMenu } from "./TabSearchMenu";
import { TabStripContextMenu } from "./TabStripContextMenu";

const BrowserMenus = ( props: { browser: Browser }) => {
	const browser = props.browser;
	return (
		<Show when={ browser.menu() }>
			{
				( current ) => (
					<div
						ref={
							browser
								.registerMenuPopover
						}
						class="popover"
						classList={
							{
								"tab-menu": current().kind === "tab",
								"new-tab-menu": current()
									.kind === "new-tab",
								"tab-search-popover": current()
									.kind === "tab-search"
							}
						}
						style={
							{
								left: `${current().x}px`,
								top: `${current().y}px`,
								"--popoverTop": `${current().y}px`
							}
						}
					>
						<Switch>
							<Match when={ current().kind === "site-info" }>
								<SiteInfoMenu browser={ browser } />
							</Match>
							<Match when={ current().kind === "bookmarks-bar" }>
								<BookmarksBarContextMenu browser={ browser } />
							</Match>
							<Match when={ current().kind === "tab-strip" }>
								<TabStripContextMenu browser={ browser } />
							</Match>
							<Match when={ current().kind === "tab-layout" }>
								<TabLayoutContextMenu browser={ browser } />
							</Match>
							<Match when={ current().kind === "new-tab" }>
								<NewTabContextMenu browser={ browser } />
							</Match>
							<Match
								when={ current().kind === "tab-search" }
							>
								<TabSearchMenu browser={ browser } />
							</Match>
							<Match
								when={
									current()
										.kind === "browser"
								}
							>
								<BrowserSettingsMenu browser={ browser } />
							</Match>
							<Match
								when={
									current()
										.kind === "profile"
								}
							>
								<ProfileMenu />
							</Match>
							<Match
								when={
									current()
										.kind === "extensions"
								}
							>
								<ExtensionsMenu />
							</Match>
							<Match
								when={
									current()
										.kind === "tab"
								}
							>
								<TabContextMenu
									browser={ browser }
									current={ current }
								/>
							</Match>
							<Match
								when={
									current()
										.kind === "split"
								}
							>
								<SplitMenu
									browser={ browser }
									current={ current }
								/>
							</Match>
							<Match
								when={
									current()
										.kind === "group"
								}
							>
								<GroupContextMenu
									browser={ browser }
									current={ current }
								/>
							</Match>
							<Match
								when={
									current()
										.kind === "edit-group"
								}
							>
								<GroupEditor
									browser={ browser }
								/>
							</Match>
						</Switch>
					</div>
				)
			}
		</Show>
	);
};

export default BrowserMenus;
