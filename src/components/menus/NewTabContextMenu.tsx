import type { Browser } from "@browser/createBrowser";
import Check from "lucide-solid/icons/check";
import PanelBottom from "lucide-solid/icons/panel-bottom";
import PanelRight from "lucide-solid/icons/panel-right";
import History from "lucide-solid/icons/rotate-ccw-clock";
import { For, Show } from "solid-js";

export const NewTabContextMenu = ( props: { browser: Browser }) => {
	const { vertical, toolbar, setToolbar, setMenu } = props.browser;
	const setPlacement = ( newTabAtRight: boolean ) => {
		setToolbar(( current ) => ({ ...current, newTabAtRight }));
		setMenu( undefined );
	};

	return (
		<>
			<div class="popover-heading">
				New tab button
			</div>
			<button
				type="button"
				class="menu-item"
				aria-pressed={ toolbar().newTabAtRight }
				onClick={() => setPlacement( !toolbar().newTabAtRight ) }
			>
				<Show
					when={ vertical() }
					fallback={ <PanelRight size={ 15 } /> }
				>
					<PanelBottom size={ 15 } />
				</Show>
				{
					vertical()
						? "Keep new tab button at bottom"
						: "Keep new tab button at right edge"
				}
				<Show when={ toolbar().newTabAtRight }>
					<Check size={ 14 } class="selected-marker" />
				</Show>
			</button>
			<div class="menu-divider" />
			<div class="menu-label">
				Recently closed
			</div>
			<For each={[ 1, 2, 3 ]}>
				{
					( page ) => (
						<button class="menu-item" disabled>
							<History size={ 15 } />
							{ `(closed page ${page})` }
						</button>
					)
				}
			</For>
		</>
	);
};
