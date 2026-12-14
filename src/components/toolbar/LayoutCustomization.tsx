import type { ToolbarController } from "@browser/appearance/toolbarController";
import type { Browser } from "@browser/createBrowser";
import { CustomizationToggle } from "@components/toolbar/CustomizationToggle";
import { For, Show } from "solid-js";
export type LayoutController =
	& ToolbarController
	& Pick<Browser, "vertical" | "compactSidebar" | "isDragging" | "isResizing">
	& {
		setVertical: ( value: boolean ) => void;
		setCompactSidebar: ( value: boolean ) => void;
	};
export const TabLayoutPicker = ( props: { browser: LayoutController }) => {
	const browser = props.browser;
	return (
		<div class="layout-options">
			<For each={[ false, true ]}>
				{
					( vertical ) => (
						<button
							type="button"
							class="layout-option"
							aria-pressed={ browser.vertical() === vertical }
							classList={
								{
									selected: browser.vertical() === vertical
								}
							}
							disabled={
								browser.isDragging()
									|| browser.isResizing()
							}
							onClick={() => browser.setVertical( vertical ) }
						>
							<span
								class="layout-preview"
								classList={
									{
										"preview-vertical": vertical
									}
								}
							>
								<i />
								<i />
								<i />
							</span>
							{ vertical ? "Vertical" : "Horizontal" }
						</button>
					)
				}
			</For>
		</div>
	);
};
export const LayoutPreferences = ( props: { browser: LayoutController }) => {
	const browser = props.browser;
	return (
		<>
			<CustomizationToggle
				label="Show bookmarks bar"
				checked={ browser.toolbar().bookmarksBar }
				onChange={
					( bookmarksBar ) =>
						browser.setToolbar(( current ) => ({
							...current,
							bookmarksBar
						}))
				}
			/>
			<CustomizationToggle
				label="Keep vertical tabs button in top-left corner"
				checked={ browser.toolbar().tabLayoutTopLeft }
				disabled={ !browser.toolbar().tabLayout }
				onChange={
					( tabLayoutTopLeft ) =>
						browser.setToolbar(( current ) => ({
							...current,
							tabLayoutTopLeft
						}))
				}
			/>
			<Show when={ browser.vertical() }>
				<CustomizationToggle
					label="Compact sidebar"
					checked={ browser.compactSidebar() }
					onChange={ browser.setCompactSidebar }
				/>
			</Show>
			<CustomizationToggle
				label={
					browser.vertical()
						? "Keep new tab button at bottom"
						: "Keep new tab button at right edge"
				}
				checked={ browser.toolbar().newTabAtRight }
				onChange={
					( newTabAtRight ) =>
						browser.setToolbar(( current ) => ({
							...current,
							newTabAtRight
						}))
				}
			/>
		</>
	);
};

export const LayoutCustomization = ( props: { browser: LayoutController }) => (
	<>
		<TabLayoutPicker browser={ props.browser } />
		<LayoutPreferences browser={ props.browser } />
	</>
);
