import type { Browser } from "@browser/createBrowser";

export const WorkspaceEdgeHandles = ( props: { browser: Browser }) => (
	<>
		<button
			type="button"
			class="workspace-edge-handle workspace-edge-handle-left"
			hidden={ props.browser.vertical() }
			aria-label="Open vertical tabs"
			aria-description="Drag right to open vertical tabs. Keep holding and drag back to the left edge to close."
			onPointerDown={ props.browser.beginSidebarResize }
			onClick={
				( event ) => {
					if (
						event.detail !== 0
						|| props.browser.isDragging()
						|| props.browser.isResizing()
					) return;
					props.browser.releaseCloseAnchor();
					props.browser.setMenu( undefined );
					props.browser.setVertical( true );
				}
			}
		>
			<span />
		</button>
		<button
			type="button"
			class="workspace-edge-handle workspace-edge-handle-right"
			hidden={ props.browser.customizing() }
			aria-label="Open personal preferences"
			aria-description="Drag left to open personal preferences. Keep holding and drag back to the right edge to close."
			onPointerDown={ props.browser.customizationResize.beginResize }
			onClick={
				( event ) => {
					if ( event.detail === 0 && !props.browser.isResizing() ) {
						props.browser.personalizeBrowser();
					}
				}
			}
		>
			<span />
		</button>
	</>
);
