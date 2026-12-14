import type { Browser } from "@browser/createBrowser";
import type { NewTabController } from "@components/frame/NewTabPage";
import { CustomizationToggle } from "@components/toolbar/CustomizationToggle";
import { LayoutPreferences, TabLayoutPicker } from "@components/toolbar/LayoutCustomization";
import { ThemeCustomization } from "@components/toolbar/ThemeCustomization";
import { createToolbarControls } from "@components/toolbar/ToolbarControls";
import { Match, Switch } from "solid-js";
import { ExtensionRecommendations } from "./ExtensionRecommendations";
import { TabsPreview } from "./TabsPreview";
import { ToolbarPreview } from "./ToolbarPreview";
import type { HighlightId } from "./highlights";

export const FeaturePanel = (
	props: {
		browser: Browser;
		feature: HighlightId;
	}
) => {
	const browser = props.browser;
	const controls = createToolbarControls( browser );
	const toolbarSection = () => {
		switch ( props.feature ) {
			case "buttons":
			case "tools":
			case "apps":
				return props.feature;
		}
	};
	const newTab: NewTabController = {
		...browser,
		appearance: browser
	};
	return (
		<div
			class="onboarding-feature"
			data-feature={ props.feature }
			data-toolbar-customization={
				!!toolbarSection()
						|| props.feature === "layout"
					? ""
					: undefined
			}
			data-customization-scroll
		>
			<Switch>
				<Match when={ props.feature === "themes" }>
					<ThemeCustomization browser={ browser } />
				</Match>
				<Match when={ toolbarSection() } keyed>
					{
						( section ) => (
							<>
								<ToolbarPreview browser={ browser } />
								<div
									class="onboarding-toolbar-controls customization-controls"
									data-customization-scroll
								>
									{ controls.content( section ) }
								</div>
							</>
						)
					}
				</Match>
				<Match when={ props.feature === "layout" }>
					<ToolbarPreview browser={ browser } />
					<div class="onboarding-toolbar-controls onboarding-layout-preferences">
						<LayoutPreferences browser={ browser } />
					</div>
				</Match>
				<Match when={ props.feature === "vertical-tabs" }>
					<TabLayoutPicker browser={ browser } />
				</Match>
				<Match when={ props.feature === "tabs" }>
					<TabsPreview
						pageController={ newTab }
					/>
				</Match>
				<Match when={ props.feature === "extensions" }>
					<ExtensionRecommendations />
					<CustomizationToggle
						label="Show Extensions button"
						checked={
							browser
								.toolbar()
								.extensions
						}
						onChange={
							( extensions ) =>
								browser.setToolbar(( current ) => ({
									...current,
									extensions
								}))
						}
					/>
				</Match>
			</Switch>
		</div>
	);
};
