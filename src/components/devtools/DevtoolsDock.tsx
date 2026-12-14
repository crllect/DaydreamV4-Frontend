import type { Browser } from "@browser/createBrowser";
import { DEVTOOLS_HEIGHTS } from "@browser/devtools";
import { IconButton } from "@components/IconButton";
import X from "lucide-solid/icons/x";
import { Show } from "solid-js";

export const DevtoolsDock = ( props: { browser: Browser }) => {
	const tools = props.browser.devtools;
	return (
		<Show
			when={ tools.open() }
			fallback={
				<button
					type="button"
					class="workspace-edge-handle devtools-edge-handle"
					aria-label="Open DevTools"
					aria-description="Drag up to open DevTools. Keep holding and drag back to the bottom edge to close."
					onPointerDown={ tools.beginResize }
					onClick={
						( event ) => {
							if ( event.detail === 0 ) tools.show();
						}
					}
				>
					<span />
				</button>
			}
		>
			<div
				class="devtools-dock"
				classList={{ "is-devtools-resizing": tools.isResizing() }}
				style={{ height: `${tools.height()}px` }}
			>
				<div
					class="devtools-resizer"
					role="separator"
					tabIndex={ 0 }
					aria-label="Resize DevTools"
					aria-orientation="horizontal"
					aria-valuemin={ DEVTOOLS_HEIGHTS.minimum }
					aria-valuemax={ tools.maximum() }
					aria-valuenow={ tools.height() }
					aria-description="Drag to resize or drag to the bottom edge to close. Keep holding to drag back and reopen. Double click to reset. Hold right click to ignore snapping."
					onPointerDown={ tools.beginResize }
					onDblClick={ tools.resetHeight }
					onKeyDown={ tools.resizeByKeyboard }
				>
					<span />
				</div>
				<section class="devtools-panel" aria-label="DevTools">
					<header class="devtools-toolbar">
						<span>
							DevTools
						</span>
						<IconButton title="Close DevTools" onClick={ tools.close }>
							<X size={ 16 } />
						</IconButton>
					</header>
					<div class="devtools-content" data-devtools-host />
				</section>
			</div>
		</Show>
	);
};
