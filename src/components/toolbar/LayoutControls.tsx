import type { Browser } from "@browser/createBrowser";
import PanelLeft from "lucide-solid/icons/panel-left";
import PanelLeftClose from "lucide-solid/icons/panel-left-close";
import PanelLeftOpen from "lucide-solid/icons/panel-left-open";
import { Show } from "solid-js";
import { IconButton } from "../IconButton";

export const LayoutControls = ( props: { browser: Browser }) => {
	const {
		vertical,
		setVertical,
		compactSidebar,
		setCompactSidebar,
		setMenu,
		isResizing,
		releaseCloseAnchor,
		toolbar
	} = props.browser;

	return (
		<div class="layout-controls">
			<Show when={ toolbar().tabLayout }>
				<IconButton
					title={ vertical() ? "Use horizontal tabs" : "Use vertical tabs" }
					pressed={ vertical() }
					onContextMenu={( event ) => props.browser.openMenu( "tab-layout", "", event ) }
					disabled={ isResizing() }
					onClick={
						() => {
							releaseCloseAnchor();
							setVertical(( value ) => !value );
							setMenu( undefined );
						}
					}
				>
					<PanelLeft size={ 16 } />
				</IconButton>
			</Show>
			<Show when={ vertical() }>
				<IconButton
					title={ compactSidebar() ? "Expand tab sidebar" : "Collapse tab sidebar" }
					pressed={ compactSidebar() }
					disabled={ isResizing() }
					onClick={() => setCompactSidebar(( value ) => !value ) }
				>
					<Show
						when={ compactSidebar() }
						fallback={ <PanelLeftClose size={ 16 } /> }
					>
						<PanelLeftOpen size={ 16 } />
					</Show>
				</IconButton>
			</Show>
		</div>
	);
};
