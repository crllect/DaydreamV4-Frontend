import styles from "@/styles/_toolbarCustomization.scss?inline";
import { CUSTOMIZATION_WIDTHS } from "@browser/appearance/createCustomizationResize";
import { type CustomizationSectionId, customizationOrder, customizationSections, defaultCustomization } from "@browser/appearance/customizationPreferences";
import { defaultToolbar } from "@browser/appearance/toolbarPreferences";
import type { Browser } from "@browser/createBrowser";
import { installUiStyles } from "@browser/shared/ui/uiRoot";
import { IconButton } from "@components/IconButton";
import { CustomizationSection } from "@components/toolbar/CustomizationSection";
import { LayoutCustomization } from "@components/toolbar/LayoutCustomization";
import { ThemeCustomization } from "@components/toolbar/ThemeCustomization";
import { createToolbarControls } from "@components/toolbar/ToolbarControls";
import X from "lucide-solid/icons/x";
import { For, batch } from "solid-js";

installUiStyles( "toolbarCustomization", styles );

if ( import.meta.hot ) {
	import.meta.hot.accept(
		"@/styles/_toolbarCustomization.scss?inline",
		( module ) => {
			if ( module ) {
				installUiStyles(
					"toolbarCustomization",
					module.default
				);
			}
		}
	);
}

const ToolbarCustomization = ( props: { browser: Browser }) => {
	const browser = props.browser;
	const resize = browser.customizationResize;
	const controls = createToolbarControls( browser );

	const setLayout = ( vertical: boolean ) => {
		if ( browser.isDragging() || browser.isResizing() ) return;

		browser.releaseCloseAnchor();
		browser.setVertical( vertical );
		browser.setMenu( undefined );
	};

	const sectionsBusy = () =>
		browser.isDragging() || browser.isResizing() || controls.isDragging();
	const allCollapsed = () =>
		browser.customization().collapsed.length === customizationOrder.length;

	const toggleSection = ( section: CustomizationSectionId ) =>
		browser.setCustomization(( current ) => ({
			...current,
			collapsed: current.collapsed.includes( section )
				? current.collapsed.filter(( id ) => id !== section )
				: [ ...current.collapsed, section ]
		}));

	const sectionContent = ( section: CustomizationSectionId ) => {
		switch ( section ) {
			case "layout":
				return (
					<LayoutCustomization
						browser={{ ...browser, setVertical: setLayout }}
					/>
				);
			case "buttons":
			case "tools":
			case "apps":
			case "extensions":
				return controls.content( section );
			case "themes":
				return <ThemeCustomization browser={ browser } />;
		}
	};

	return (
		<aside
			class="toolbar-customization"
			classList={{ "is-customization-resizing": resize.isResizing() }}
			style={{ "--customization-width": `${resize.width()}px` }}
		>
			<div
				class="customization-resizer"
				role="separator"
				tabIndex={ 0 }
				aria-label="Resize toolbar customization"
				aria-orientation="vertical"
				aria-valuemin={ CUSTOMIZATION_WIDTHS.minimum }
				aria-valuemax={ resize.maximum() }
				aria-valuenow={ resize.width() }
				aria-description="Drag to resize or drag to the right edge to close. Keep holding to drag back and reopen. Double click to reset. Hold right click to ignore snapping."
				onPointerDown={ resize.beginResize }
				onDblClick={ resize.resetWidth }
				onKeyDown={ resize.resizeByKeyboard }
			>
				<span />
			</div>
			<header class="customization-heading">
				<div>
					<h2>
						Personalize Browser
					</h2>
					<p>
						Make room for what you use.
					</p>
				</div>

				<IconButton
					title="Close customization"
					class="customization-close"
					onClick={() => browser.setCustomizing( false ) }
				>
					<X size={ 13 } />
				</IconButton>
			</header>
			<div class="customization-body customization-controls">
				<div class="customization-sections">
					<For each={ customizationOrder }>
						{
							( section ) => (
								<CustomizationSection
									id={ section }
									title={ customizationSections[section]}
									collapsed={
										browser
											.customization()
											.collapsed
											.includes( section )
									}
									disabled={ sectionsBusy() }
									toggle={() => toggleSection( section ) }
									headerAction={
										section === "layout"
											? (
												<button
													type="button"
													class="customization-collapse"
													disabled={ sectionsBusy() }
													onClick={
														() =>
															browser.setCustomization((
																current
															) => ({
																...current,
																collapsed: allCollapsed() ? [] : [
																	...customizationOrder
																]
															}))
													}
												>
													{ allCollapsed() ? "Expand all" : "Collapse all" }
												</button>
											)
											: undefined
									}
								>
									{ sectionContent( section ) }
								</CustomizationSection>
							)
						}
					</For>
				</div>
			</div>
			<footer class="customization-footer">
				<button
					type="button"
					disabled={ sectionsBusy() }
					onClick={
						() =>
							batch(() => {
								setLayout( false );
								browser.resetSidebarWidth();
								resize.resetWidth();
								browser.setToolbar( defaultToolbar() );
								browser.resetTheme();
								browser.setCustomization( defaultCustomization() );
							})
					}
				>
					Restore defaults
				</button>
				<button
					type="button"
					class="customization-done"
					onClick={() => browser.setCustomizing( false ) }
				>
					Done
				</button>
			</footer>
		</aside>
	);
};

export default ToolbarCustomization;
