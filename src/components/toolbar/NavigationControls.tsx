import type { ToolbarButton } from "@browser/appearance/toolbarPreferences";
import type { Browser } from "@browser/createBrowser";
import { IconButton } from "@components/IconButton";
import ArrowLeft from "lucide-solid/icons/arrow-left";
import ArrowRight from "lucide-solid/icons/arrow-right";
import House from "lucide-solid/icons/house";
import RotateCw from "lucide-solid/icons/rotate-cw";
import { Show } from "solid-js";

const animateNavigation = ( event: MouseEvent, direction?: number ) => {
	const button = event.currentTarget as HTMLButtonElement;
	button.classList.add( "clicking" );
	void import( "@browser/navigation/navigationActions" )
		.then(( module ) => module.animateNavigation( button, direction ) )
		.catch(() => button.classList.remove( "clicking" ) );
};

const navigationItems = {
	back: { label: "Back", icon: ArrowLeft, size: 17 },
	forward: { label: "Forward", icon: ArrowRight, size: 17 },
	reload: { label: "Reload", icon: RotateCw, size: 15 },
	home: { label: "Home", icon: House, size: 16 }
};

export const NavigationControls = ( props: {
	browser: Pick<Browser, "toolbar" | "navigation" | "navigationSnapshot" | "activeId">;
	button: Exclude<ToolbarButton, "tabLayout">;
}) => {
	const { toolbar } = props.browser;
	const item = navigationItems[props.button];
	const activate = ( event: MouseEvent ) => {
		if ( props.button !== "home" ) {
			animateNavigation(
				event,
				props.button === "back" ? -2 : props.button === "forward" ? 2 : undefined
			);
		}
		props.browser.navigation[props.button]( props.browser.activeId() );
	};

	return (
		<Show when={ toolbar()[props.button]}>
			<IconButton
				title={ item.label }
				nativeTitle={ item.label }
				class={ `navigation-${props.button}` }
				disabled={
					props.button === "back"
						? !props.browser.navigationSnapshot().canGoBack
						: props.button === "forward"
						? !props.browser.navigationSnapshot().canGoForward
						: props.button === "reload"
						? !props.browser.navigationSnapshot().canReload
						: false
				}
				onClick={ activate }
			>
				<item.icon size={ item.size } />
			</IconButton>
		</Show>
	);
};
