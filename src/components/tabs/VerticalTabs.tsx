import type { Browser } from "@browser/createBrowser";
import { SIDEBAR_WIDTHS } from "@browser/tabs/sidebarSizing";
import Plus from "lucide-solid/icons/plus";
import { Show } from "solid-js";
import { TabStrip } from "./TabStrip";

export const VerticalTabs = ( props: { browser: Browser }) => {
	const { vertical, newTab, toolbar, openMenu } = props.browser;
	const width = () =>
		props.browser.compactSidebar() ? SIDEBAR_WIDTHS.compact : Math.min(
			props.browser.sidebarWidth(),
			props.browser.sidebarMaxWidth()
		);

	return (
		<Show when={ vertical() }>
			<aside
				class="sidebar"
				onContextMenu={ props.browser.openTabStripMenu }
				classList={{ "new-tab-at-bottom": toolbar().newTabAtRight }}
				style={{ "--sidebar-width": `${width()}px` }}
			>
				<TabStrip browser={ props.browser } />
				<button
					class="new-tab-button"
					aria-label="New tab"
					onClick={() => newTab() }
					onContextMenu={( event ) => openMenu( "new-tab", "", event ) }
				>
					<Plus size={ 16 } />
					<span>
						New tab
					</span>
				</button>
				<div class="sidebar-spacer" />
				<div
					class="sidebar-resizer"
					role="separator"
					tabIndex={ 0 }
					aria-label="Resize tab sidebar"
					aria-orientation="vertical"
					aria-valuemin={ SIDEBAR_WIDTHS.compact }
					aria-valuemax={ props.browser.sidebarMaxWidth() }
					aria-valuenow={ width() }
					aria-description="Drag to resize or drag to the left edge to close. Keep holding to drag back and reopen. Double click to reset. Hold right click to ignore snapping."
					onPointerDown={ props.browser.beginSidebarResize }
					onDblClick={ props.browser.resetSidebarWidth }
					onKeyDown={ props.browser.resizeSidebarByKeyboard }
				>
					<span />
				</div>
			</aside>
		</Show>
	);
};
