import type { ToolbarController } from "@browser/appearance/toolbarController";
import type { ToolbarAction } from "@browser/appearance/toolbarPreferences";
import { CustomizationOrderRow } from "@components/toolbar/CustomizationOrderRow";
import { TOOLBAR_ITEMS } from "@components/toolbar/toolbarItems";

export const ToolCustomizationRow = ( props: {
	browser: ToolbarController;
	action: ToolbarAction;
	move: ( index: number ) => void;
	onPointerDown: ( event: PointerEvent ) => void;
}) => {
	const browser = props.browser;
	const item = TOOLBAR_ITEMS[props.action];

	return (
		<CustomizationOrderRow
			label={ item.label }
			icon={ <item.icon size={ 16 } /> }
			checked={ !browser.toolbar().hidden.includes( props.action ) }
			index={ browser.toolbar().order.indexOf( props.action ) }
			count={ browser.toolbar().order.length }
			onChange={
				( checked ) =>
					browser.setToolbar(( current ) => ({
						...current,
						hidden: checked
							? current.hidden.filter(
								( action ) => action !== props.action
							)
							: [ ...current.hidden, props.action ]
					}))
			}
			move={ props.move }
			onPointerDown={ props.onPointerDown }
		/>
	);
};
