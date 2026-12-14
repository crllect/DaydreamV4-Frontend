import type { ToolbarAction as ToolbarActionId } from "@browser/appearance/toolbarPreferences";
import type { Browser } from "@browser/createBrowser";
import { TOOLBAR_ITEMS } from "@components/toolbar/toolbarItems";

export const ToolbarAction = ( props: {
	browser: Browser;
	action: ToolbarActionId;
	menuItem?: boolean;
}) => {
	const browser = props.browser;
	const item = TOOLBAR_ITEMS[props.action];

	const label = () =>
		props.action === "split" && browser.splitVisible() ? "Exit split view" : item.label;

	const disabled = () =>
		props.action === "split"
		&& !browser.splitVisible()
		&& !browser.canStartSplit( browser.activeId() );

	const activate = ( event: MouseEvent ) => {
		switch ( props.action ) {
			case "tab-search":
				browser.openMenu(
					"tab-search",
					"tab-search",
					event,
					"tab-search"
				);
				break;
			case "find":
				browser.setMenu( undefined );
				browser.setFindOpen(( open ) => !open );
				break;
			case "settings":
			case "history":
			case "downloads":
				browser.openPage( props.action );
				break;
			case "split":
				if (
					browser.splitVisible()
					&& browser.menu()?.kind !== "split"
				) {
					browser.exitSplit();
					browser.setMenu( undefined );
				} else {browser.openMenu(
						"split",
						browser.activeId(),
						event,
						"split"
					);}
				break;
			case "tab-actions":
				browser.openMenu(
					"tab",
					browser.activeId(),
					event,
					"tab-actions"
				);
		}
	};

	return (
		<button
			ref={
				( element ) => {
					if (
						!props.menuItem
						&& ( props.action === "split"
							|| props.action === "tab-search"
							|| props
									.action === "tab-actions" )
					) {
						browser.registerMenuAnchor( props.action, element );
					}
				}
			}
			type="button"
			class={ props.menuItem ? "menu-item" : "icon-button" }
			classList={
				{
					pressed: !props.menuItem
						&& ( props.action === "split"
							? browser.splitVisible()
								|| browser.menu()?.kind === "split"
							: props.action === "find"
							? browser.findOpen()
							: browser.menu()?.trigger === props.action )
				}
			}
			aria-label={ label() }
			data-menu-trigger={ props.action }
			disabled={ disabled() }
			onClick={ activate }
		>
			<item.icon size={ 16 } />
			{ props.menuItem && label() }
		</button>
	);
};
