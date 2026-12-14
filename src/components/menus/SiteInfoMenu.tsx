import type { Browser } from "@browser/createBrowser";
import { IconButton } from "@components/IconButton";
import Info from "lucide-solid/icons/info";
import Settings from "lucide-solid/icons/settings";
import X from "lucide-solid/icons/x";
import { onMount } from "solid-js";

export const SiteInfoMenu = ( props: { browser: Browser }) => {
	const entry = () => props.browser.navigationSnapshot().committed;
	let closeButton!: HTMLButtonElement;
	onMount(() => closeButton.focus({ preventScroll: true }) );
	return (
		<section class="site-info-menu" role="dialog" aria-label="Site information">
			<header class="site-info-heading">
				<strong>
					Site information
				</strong>
				<IconButton
					ref={( element ) => closeButton = element }
					title="Close site information"
					onClick={ props.browser.closeMenu }
				>
					<X size={ 14 } />
				</IconButton>
			</header>
			<div class="site-info-details">
				<strong>
					{ entry().title }
				</strong>
				<span class="site-info-address">
					{ entry().target.url }
				</span>
				<div class="site-info-status">
					<Info size={ 15 } />
					<span>
						{
							entry().target.kind === "internal"
								? "Built-in Daydream page"
								: "Connection details unavailable"
						}
					</span>
				</div>
			</div>
			<div class="menu-divider" />
			<button
				type="button"
				class="menu-item"
				onClick={
					() => {
						props.browser.navigation.submit(
							props.browser.activeId(),
							"ddx://settings/privacy"
						);
						props.browser.setMenu( undefined );
					}
				}
			>
				<Settings size={ 15 } />
				Privacy settings
			</button>
		</section>
	);
};
