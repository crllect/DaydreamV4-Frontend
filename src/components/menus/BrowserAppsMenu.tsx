import type { Browser } from "@browser/createBrowser";
import { BROWSER_APPS } from "@components/toolbar/browserApps";
import CodeXml from "lucide-solid/icons/code-xml";
import Puzzle from "lucide-solid/icons/puzzle";
import UserRound from "lucide-solid/icons/user-round";
import { For } from "solid-js";

export const BrowserAppsMenu = ( props: { browser: Browser }) => (
	<>
		<button
			type="button"
			class="menu-item"
			data-menu-trigger=""
			onClick={
				( event ) =>
					props.browser.openMenu(
						"extensions",
						"extensions",
						event,
						"extensions"
					)
			}
		>
			<Puzzle size={ 15 } />
			Extensions
		</button>
		<button type="button" class="menu-item" onClick={ props.browser.devtools.toggle }>
			<CodeXml size={ 15 } />
			DevTools
		</button>
		<button
			type="button"
			class="menu-item"
			data-menu-trigger=""
			onClick={
				( event ) =>
					props.browser.openMenu(
						"profile",
						"profile",
						event,
						"profile"
					)
			}
		>
			<UserRound size={ 15 } />
			Profiles
		</button>
		<div class="menu-divider" />
		<div class="menu-label">
			Apps
		</div>
		<For each={ BROWSER_APPS }>
			{
				( action ) => (
					<button type="button" class="menu-item">
						<action.icon size={ 15 } />
						{ action.label }
					</button>
				)
			}
		</For>
	</>
);
