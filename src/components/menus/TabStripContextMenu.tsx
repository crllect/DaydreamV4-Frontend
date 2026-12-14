import type { Browser } from "@browser/createBrowser";
import Check from "lucide-solid/icons/check";
import FolderPlus from "lucide-solid/icons/folder-plus";
import PanelLeft from "lucide-solid/icons/panel-left";
import PanelLeftClose from "lucide-solid/icons/panel-left-close";
import PanelTop from "lucide-solid/icons/panel-top";
import Pin from "lucide-solid/icons/pin";
import Plus from "lucide-solid/icons/plus";
import History from "lucide-solid/icons/rotate-ccw-clock";
import { Show, batch } from "solid-js";

type TabLayout = "horizontal" | "vertical" | "compact";

export const TabStripContextMenu = ( props: { browser: Browser }) => {
	const browser = props.browser;
	const layout = (): TabLayout =>
		!browser.vertical() ? "horizontal" : browser.compactSidebar() ? "compact" : "vertical";
	const selectLayout = ( next: TabLayout ) => {
		if ( layout() === next ) return;

		browser.releaseCloseAnchor();
		batch(() => {
			browser.setVertical( next !== "horizontal" );
			browser.setCompactSidebar( next === "compact" );
			browser.setMenu( undefined );
		});
	};
	return (
		<>
			<button
				type="button"
				class="menu-item"
				onClick={() => browser.newTab() }
			>
				<Plus size={ 15 } />
				New tab
			</button>
			<button
				type="button"
				class="menu-item"
				onClick={() => browser.newPinnedTab() }
			>
				<Pin size={ 15 } />
				New pinned tab
			</button>
			<button
				type="button"
				class="menu-item"
				onClick={ browser.newTabGroup }
			>
				<FolderPlus size={ 15 } />
				New tab group
			</button>
			<button type="button" class="menu-item" disabled>
				<History size={ 15 } />
				Reopen closed tab
			</button>
			<div class="menu-divider" />
			<button
				type="button"
				class="menu-item"
				aria-pressed={ layout() === "horizontal" }
				disabled={ browser.isResizing() }
				onClick={() => selectLayout( "horizontal" ) }
			>
				<PanelTop size={ 15 } />
				Horizontal tabs
				<Show when={ layout() === "horizontal" }>
					<Check size={ 14 } class="selected-marker" />
				</Show>
			</button>
			<button
				type="button"
				class="menu-item"
				aria-pressed={ layout() === "vertical" }
				disabled={ browser.isResizing() }
				onClick={() => selectLayout( "vertical" ) }
			>
				<PanelLeft size={ 15 } />
				Vertical tabs
				<Show when={ layout() === "vertical" }>
					<Check size={ 14 } class="selected-marker" />
				</Show>
			</button>
			<button
				type="button"
				class="menu-item"
				aria-pressed={ layout() === "compact" }
				disabled={ browser.isResizing() }
				onClick={() => selectLayout( "compact" ) }
			>
				<PanelLeftClose size={ 15 } />
				Compact vertical tabs
				<Show when={ layout() === "compact" }>
					<Check size={ 14 } class="selected-marker" />
				</Show>
			</button>
		</>
	);
};
