import type { Browser } from "@browser/createBrowser";
import { BROWSER_APPS } from "@components/toolbar/browserApps";
import CodeXml from "lucide-solid/icons/code-xml";
import { For, Show } from "solid-js";
import { IconButton } from "../IconButton";
import ToolbarExtensions from "./ToolbarExtensions";

const ToolbarExtras = ( props: {
	browser: Browser;
	extensionsOnly?: boolean;
}) => (
	<>
		<Show when={ props.extensionsOnly }>
			<ToolbarExtensions browser={ props.browser } />
		</Show>
		<Show
			when={
				!props.extensionsOnly
					&& props.browser.toolbar().apps.length
			}
		>
			<div class="toolbar-apps toolbar-section">
				<For
					each={
						BROWSER_APPS.filter(( app ) =>
							props.browser.toolbar().apps.includes( app.id )
						)
					}
				>
					{
						( app ) => (
							<IconButton title={ app.label }>
								<app.icon size={ 16 } />
							</IconButton>
						)
					}
				</For>
			</div>
		</Show>
		<Show
			when={ !props.extensionsOnly && props.browser.toolbar().devtools }
		>
			<IconButton
				title="DevTools"
				pressed={
					props
						.browser
						.devtools
						.open()
				}
				onClick={ props.browser.devtools.toggle }
			>
				<CodeXml size={ 16 } />
			</IconButton>
		</Show>
	</>
);

export default ToolbarExtras;
