import type { Browser } from "@browser/createBrowser";
import { internalPageChannel } from "@browser/internalPages/internalPageBridge";
import { pagePath } from "@browser/internalPages/internalPages";
import { createSignal, onCleanup, onMount } from "solid-js";
import { FeaturePanel } from "./FeaturePanel";
import Onboarding from "./Onboarding";

const BrowserOnboarding = ( props: { browser: Browser }) => {
	const [ request, setRequest ] = createSignal( 0 );
	let returnFocus: HTMLElement | null = null;
	onMount(() => {
		const receive = ( event: MessageEvent<unknown> ) => {
			const message = event.data;
			if (
				event.origin !== window.location.origin
				|| !message
				|| typeof message !== "object"
				|| !( "channel" in message )
				|| message.channel !== internalPageChannel
				|| !( "type" in message )
				|| message.type !== "show-help"
			) return;
			const settingsPath = new URL(
				pagePath( "settings" ),
				window.location.href
			)
				.pathname;
			const settingsFrame = Array
				.from(
					document.querySelectorAll<HTMLIFrameElement>(
						".page-pane:not(.background-pane) .internal-page-frame"
					)
				)
				.find(( frame ) =>
					frame.contentWindow === event.source
					&& new URL( frame.src ).pathname === settingsPath
				);
			if ( settingsFrame ) {
				returnFocus = settingsFrame.contentDocument?.activeElement as
					| HTMLElement
					| null;
				setRequest(( value ) => value + 1 );
			}
		};
		window.addEventListener( "message", receive );
		onCleanup(() => window.removeEventListener( "message", receive ) );
	});
	return (
		<Onboarding
			request={ request() }
			renderFeature={
				( feature ) => (
					<FeaturePanel
						browser={ props.browser }
						feature={ feature }
					/>
				)
			}
			onClose={() => returnFocus?.focus({ preventScroll: true }) }
		/>
	);
};
export default BrowserOnboarding;
