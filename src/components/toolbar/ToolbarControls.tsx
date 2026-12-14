import { createToolbarDrag } from "@browser/appearance/createToolbarDrag";
import { customizationSections } from "@browser/appearance/customizationPreferences";
import type { ToolbarController } from "@browser/appearance/toolbarController";
import { moveToolbarItem } from "@browser/appearance/toolbarOrdering";
import { type ToolbarButton, TOOLBAR_BUTTONS, defaultToolbar } from "@browser/appearance/toolbarPreferences";
import { ButtonCustomizationRow } from "@components/toolbar/ButtonCustomizationRow";
import { CustomizationSection } from "@components/toolbar/CustomizationSection";
import { CustomizationToggle } from "@components/toolbar/CustomizationToggle";
import { ToolCustomizationRow } from "@components/toolbar/ToolCustomizationRow";
import { BROWSER_APPS } from "@components/toolbar/browserApps";
import { BUTTON_ITEMS, EXTENSIONS_ITEM } from "@components/toolbar/customizationItems";
import { For, createSignal } from "solid-js";

const toolbarSections = [ "buttons", "tools", "apps", "extensions" ] as const;
type ToolbarSection = typeof toolbarSections[number];

export const createToolbarControls = ( browser: ToolbarController ) => {
	const drag = createToolbarDrag(
		() => browser.toolbar().order,
		( order ) => browser.setToolbar(( current ) => ({ ...current, order }))
	);

	const canMoveButton = ( button: ToolbarButton ) =>
		button !== "tabLayout" || !browser.toolbar().tabLayoutTopLeft;
	const buttonDrag = createToolbarDrag(
		() => browser.toolbar().buttonOrder,
		( buttonOrder ) =>
			browser.setToolbar(( current ) => ({
				...current,
				buttonOrder
			})),
		canMoveButton
	);

	const toggleRow = (
		item: (typeof BUTTON_ITEMS)[number] | typeof EXTENSIONS_ITEM
	) => (
		<CustomizationToggle
			label={ item.label }
			icon={ <item.icon size={ 16 } /> }
			checked={ browser.toolbar()[item.id]}
			onChange={
				( checked ) =>
					browser.setToolbar(( current ) => ({
						...current,
						[item.id]: checked
					}))
			}
		/>
	);

	const content = ( section: ToolbarSection ) => {
		switch ( section ) {
			case "buttons":
				return (
					<>
						<p>
							Drag to rearrange. Tab layout controls move together.
						</p>
						<div class="customization-button-controls">
							<div class="customization-button-order">
								<For each={ buttonDrag.order() }>
									{
										( button ) => (
											<ButtonCustomizationRow
												browser={ browser }
												button={ button }
												move={
													( index ) =>
														browser.setToolbar((
															current
														) => ({
															...current,
															buttonOrder: moveToolbarItem(
																current.buttonOrder,
																button,
																index,
																canMoveButton
															)
														}))
												}
												onPointerDown={
													( event ) =>
														buttonDrag.start(
															button,
															event
														)
												}
											/>
										)
									}
								</For>
							</div>
							<div class="customization-button-toggles">
								<For
									each={
										BUTTON_ITEMS.filter(
											( item ) =>
												!TOOLBAR_BUTTONS.some(
													( button ) => button === item.id
												)
										)
									}
								>
									{ toggleRow }
								</For>
							</div>
						</div>
					</>
				);
			case "tools":
				return (
					<>
						<p>
							Show your favorites. Drag to rearrange.
						</p>
						<For each={ drag.order() }>
							{
								( action ) => (
									<ToolCustomizationRow
										browser={ browser }
										action={ action }
										move={
											( index ) =>
												browser.setToolbar(( current ) => ({
													...current,
													order: moveToolbarItem(
														current.order,
														action,
														index
													)
												}))
										}
										onPointerDown={( event ) => drag.start( action, event ) }
									/>
								)
							}
						</For>
						<p class="customization-note">
							Hidden tools are always in the browser menu.
						</p>
					</>
				);
			case "apps":
				return (
					<>
						<For each={ BROWSER_APPS }>
							{
								( app ) => (
									<CustomizationToggle
										label={ app.label }
										icon={ <app.icon size={ 16 } /> }
										checked={
											browser
												.toolbar()
												.apps
												.includes( app.id )
										}
										onChange={
											( checked ) =>
												browser.setToolbar(( current ) => ({
													...current,
													apps: checked
														? [ ...current.apps, app.id ]
														: current.apps.filter(
															( id ) => id !== app.id
														)
												}))
										}
									/>
								)
							}
						</For>
					</>
				);
			case "extensions":
				return (
					<>
						{ toggleRow( EXTENSIONS_ITEM ) }
					</>
				);
		}
	};
	return {
		content,
		isDragging: () => drag.isDragging() || buttonDrag.isDragging()
	};
};

export const ToolbarControls = ( props: { browser: ToolbarController }) => {
	const controls = createToolbarControls( props.browser );
	const [ collapsed, setCollapsed ] = createSignal<ToolbarSection[]>([] );
	const toggle = ( section: ToolbarSection ) =>
		setCollapsed(( current ) =>
			current.includes( section )
				? current.filter(( item ) => item !== section )
				: [ ...current, section ]
		);
	return (
		<div class="customization-controls">
			<div class="customization-sections">
				<For each={ toolbarSections }>
					{
						( section ) => (
							<CustomizationSection
								id={ section }
								title={ customizationSections[section]}
								collapsed={ collapsed().includes( section ) }
								disabled={ controls.isDragging() }
								toggle={() => toggle( section ) }
								headerAction={
									section === "buttons"
										? (
											<button
												type="button"
												class="customization-collapse"
												disabled={ controls.isDragging() }
												onClick={
													() =>
														setCollapsed(
															collapsed().length
																	=== toolbarSections
																		.length
																? []
																: [ ...toolbarSections ]
														)
												}
											>
												{
													collapsed().length
															=== toolbarSections.length
														? "Expand all"
														: "Collapse all"
												}
											</button>
										)
										: undefined
								}
							>
								{ controls.content( section ) }
							</CustomizationSection>
						)
					}
				</For>
			</div>
			<button
				type="button"
				class="page-button"
				disabled={ controls.isDragging() }
				onClick={() => props.browser.setToolbar(() => defaultToolbar() ) }
			>
				Restore toolbar defaults
			</button>
		</div>
	);
};
