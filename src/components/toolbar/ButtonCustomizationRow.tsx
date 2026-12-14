import type { ToolbarController } from "@browser/appearance/toolbarController";
import type { ToolbarButton } from "@browser/appearance/toolbarPreferences";
import { CustomizationOrderRow } from "@components/toolbar/CustomizationOrderRow";
import { BUTTON_ITEMS } from "@components/toolbar/customizationItems";

export const ButtonCustomizationRow = ( props: {
	browser: ToolbarController;
	button: ToolbarButton;
	move: ( index: number ) => void;
	onPointerDown: ( event: PointerEvent ) => void;
}) => {
	const browser = props.browser;
	const item = BUTTON_ITEMS.find(( item ) => item.id === props.button )!;
	const reorderDisabled = () =>
		props.button === "tabLayout" && browser.toolbar().tabLayoutTopLeft;
	const movable = () =>
		browser.toolbar().buttonOrder.filter(( button ) =>
			button !== "tabLayout" || !browser.toolbar().tabLayoutTopLeft
		);

	return (
		<CustomizationOrderRow
			label={ item.label }
			icon={ <item.icon size={ 16 } /> }
			checked={ browser.toolbar()[props.button]}
			index={ movable().indexOf( props.button ) }
			count={ movable().length }
			reorderDisabled={ reorderDisabled() }
			onChange={
				( checked ) =>
					browser.setToolbar(( current ) => ({
						...current,
						[props.button]: checked
					}))
			}
			move={ props.move }
			onPointerDown={ props.onPointerDown }
		/>
	);
};
