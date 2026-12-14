import type { Browser } from "@browser/createBrowser";
import { PLACEHOLDER_PROFILE } from "@browser/profiles/profile";
import Settings2 from "lucide-solid/icons/settings-2";
import { For, Show } from "solid-js";
import { IconButton } from "../IconButton";
import { AddressBar } from "./AddressBar";
import { LayoutControls } from "./LayoutControls";
import { NavigationControls } from "./NavigationControls";
import { ToolbarAction } from "./ToolbarAction";
import ToolbarExtras from "./ToolbarExtras";

export const BrowserToolbar = ( props: { browser: Browser }) => {
	const {
		menu,
		findOpen,
		splitVisible,
		openMenu,
		registerMenuAnchor,
		toolbar,
		personalizeBrowser
	} = props.browser;

	return (
		<header
			class="toolbar"
			onContextMenu={
				( event ) => {
					if (( event.target as HTMLElement ).closest( "input" ) ) {
						return;
					}

					event.preventDefault();
					personalizeBrowser();
				}
			}
		>
			<Show
				when={
					toolbar().buttonOrder.some(( button ) =>
						toolbar()[button]
						&& ( button !== "tabLayout" || !toolbar().tabLayoutTopLeft )
					)
						|| ( props.browser.vertical()
							&& !toolbar().tabLayoutTopLeft )
				}
			>
				<nav
					class="navigation-controls"
					aria-label="Navigation and tab layout"
				>
					<For each={ toolbar().buttonOrder }>
						{
							( button ) =>
								button === "tabLayout"
									? (
										<Show when={ !toolbar().tabLayoutTopLeft }>
											<LayoutControls
												browser={ props.browser }
											/>
										</Show>
									)
									: (
										<NavigationControls
											browser={ props.browser }
											button={ button }
										/>
									)
						}
					</For>
				</nav>
			</Show>
			<AddressBar
				bookmark={ toolbar().bookmark }
				browser={ props.browser }
			/>
			<div class="toolbar-actions">
				<Show
					when={
						toolbar().extensions
							|| menu()?.kind === "extensions"
					}
				>
					<ToolbarExtras browser={ props.browser } extensionsOnly />
				</Show>
				<div class="customizable-actions">
					<For
						each={
							toolbar().order.filter(
								( action ) =>
									!toolbar().hidden.includes( action )
									|| menu()?.trigger === action
									|| ( action === "find" && findOpen() )
									|| ( action === "split"
										&& ( menu()?.kind === "split"
											|| splitVisible() ))
							)
						}
					>
						{
							( action ) => (
								<ToolbarAction
									browser={ props.browser }
									action={ action }
								/>
							)
						}
					</For>
				</div>
				<Show when={ toolbar().apps.length || toolbar().devtools }>
					<div class="toolbar-extras">
						<ToolbarExtras browser={ props.browser } />
					</div>
				</Show>
				<Show when={ toolbar().profiles || menu()?.kind === "profile" }>
					<button
						ref={( element ) => registerMenuAnchor( "profile", element ) }
						class="profile-button"
						data-menu-trigger="profile"
						classList={{ pressed: menu()?.kind === "profile" }}
						type="button"
						aria-label="Profile"
						onClick={( event ) => openMenu( "profile", "profile", event, "profile" ) }
					>
						{ PLACEHOLDER_PROFILE.initial }
					</button>
				</Show>
				<IconButton
					ref={( element ) => registerMenuAnchor( "browser", element ) }
					title="Browser Menu"
					menuTrigger="browser"
					pressed={ menu()?.kind === "browser" }
					onClick={( event ) => openMenu( "browser", "browser", event, "browser" ) }
				>
					<Settings2 size={ 16 } />
				</IconButton>
			</div>
		</header>
	);
};
