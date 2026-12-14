import type { Browser } from "@browser/createBrowser";
import Plus from "lucide-solid/icons/plus";
import { Show } from "solid-js";
import { TabStrip } from "./TabStrip";

export const HorizontalTabs = ( props: { browser: Browser }) => {
	const { vertical, newTab, toolbar, openMenu } = props.browser;

	return (
		<Show when={ !vertical() }>
			<header
				class="tabbar"
				onContextMenu={ props.browser.openTabStripMenu }
				classList={{ "new-tab-at-right": toolbar().newTabAtRight }}
			>
				<TabStrip browser={ props.browser } />
				<button
					class="new-tab-button"
					type="button"
					aria-label="New tab"
					onClick={() => newTab() }
					onContextMenu={( event ) => openMenu( "new-tab", "", event ) }
				>
					<Plus size={ 17 } />
				</button>
			</header>
		</Show>
	);
};
