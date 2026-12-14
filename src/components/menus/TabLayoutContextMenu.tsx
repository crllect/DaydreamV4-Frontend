import type { Browser } from "@browser/createBrowser";
import Check from "lucide-solid/icons/check";
import PanelTop from "lucide-solid/icons/panel-top";
import { Show } from "solid-js";

export const TabLayoutContextMenu = ( props: { browser: Browser }) => (
	<>
		<div class="popover-heading">
			Vertical tabs button
		</div>
		<button
			type="button"
			class="menu-item"
			aria-pressed={ props.browser.toolbar().tabLayoutTopLeft }
			onClick={
				() => {
					props.browser.setToolbar(( current ) => ({
						...current,
						tabLayoutTopLeft: !current.tabLayoutTopLeft
					}));
					props.browser.setMenu( undefined );
				}
			}
		>
			<PanelTop size={ 15 } />Always keep in top-left corner<Show
				when={ props.browser.toolbar().tabLayoutTopLeft }
			>
				<Check size={ 14 } class="selected-marker" />
			</Show>
		</button>
	</>
);
