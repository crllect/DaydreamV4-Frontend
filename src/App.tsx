import { createBrowser } from "@browser/createBrowser";
import { createInternalFrameDriver, createInternalFrameMounts } from "@browser/internalPages/internalFrameDriver";
import { createInternalPageActions } from "@browser/internalPages/internalPageActions";
import { parseInternalRoute } from "@browser/internalPages/internalRoutes";
import { BrowserShell } from "@components/BrowserShell";
import { Tooltip } from "@components/Tooltip";
import { SplitWorkspace } from "@components/tabs/SplitWorkspace";
import { TabDragPreview } from "@components/tabs/TabDragPreview";
import { VerticalTabs } from "@components/tabs/VerticalTabs";
import { WorkspaceEdgeHandles } from "@components/tabs/WorkspaceEdgeHandles";
import { ErrorBoundary, Show, Suspense, createSignal, lazy, onMount } from "solid-js";

const Onboarding = lazy(() => import( "./onboarding/browserAdapter" ) );

const BrowserMenus = lazy(() => import( "./components/menus/BrowserMenus" ) );

const ToolbarCustomization = lazy(
	() => import( "./components/toolbar/ToolbarCustomization" )
);

const whenIdle = window.requestIdleCallback ?? setTimeout;

const App = () => {
	const [ tourRequest, setTourRequest ] = createSignal( 0 );
	let tourReturnFocus: HTMLElement | null = null;
	const mounts = createInternalFrameMounts(( command, binding ) => actions( command, binding ) );
	const browser = createBrowser({ driver: createInternalFrameDriver( mounts ), mounts });
	const actions = createInternalPageActions( browser, ( binding, change ) => {
		if ( "delta" in change ) {
			if ( change.delta === -1 ) browser.navigation.back( binding.tabId );
			else if ( change.delta === 1 ) {
				browser.navigation.forward( binding.tabId );
			}
		} else {
			const route = parseInternalRoute( change.value );
			if ( !route ) return;
			const url = new URL( change.value, "https://internal.invalid" );
			const path = url.pathname.slice( route.page.length + 1 ) || "/";
			browser.navigation.navigate( binding.tabId, {
				kind: "internal",
				page: route.page,
				url: `ddx://${route.page}${path}${url.search}${url.hash}`
			}, { replace: change.replace });
		}
	}, ( binding, value ) => {
		browser.navigation.submit( binding.tabId, value );
	}, ( binding ) => {
		if ( !browser.isDisplayed( binding.tabId ) ) return;
		const pane = Array
			.from( document.querySelectorAll<HTMLElement>( ".page-pane" ) )
			.find(( pane ) => pane.dataset.paneId === binding.tabId );
		tourReturnFocus = pane?.querySelector( "iframe" )?.contentDocument?.activeElement as
			| HTMLElement
			| null;
		setTourRequest(( value ) => value + 1 );
	});
	// The owned pane already announces runtime failures. Keep distinct command
	// errors here, including a denied command issued after a runtime failure.
	const commandError = () => {
		const error = browser.navigationError();
		return error === browser.navigationSnapshot().error?.message ? "" : error;
	};

	onMount(() => whenIdle( BrowserMenus.preload ) );

	return (
		<BrowserShell browser={ browser }>
			<div class="workspace">
				<WorkspaceEdgeHandles browser={ browser } />
				<VerticalTabs browser={ browser } />
				<SplitWorkspace browser={ browser } />
				<Show when={ browser.customizing() }>
					<ToolbarCustomization browser={ browser } />
				</Show>
				<Show when={ commandError() || browser.sessionSaveError() }>
					<div class="workspace-errors">
						<Show when={ commandError() }>
							<div class="session-save-error" role="alert">
								{ commandError() }
							</div>
						</Show>
						<Show when={ browser.sessionSaveError() }>
							<div class="session-save-error" role="alert">
								<span>
									{ browser.sessionSaveError() }
								</span>
								<button
									type="button"
									onClick={ browser.retrySessionSave }
								>
									Retry save
								</button>
							</div>
						</Show>
					</div>
				</Show>
			</div>
			<TabDragPreview browser={ browser } />
			<BrowserMenus browser={ browser } />
			<Tooltip />
			<ErrorBoundary fallback={ null }>
				<Suspense>
					<Onboarding
						browser={ browser }
						request={ tourRequest() }
						onClose={() => tourReturnFocus?.focus({ preventScroll: true }) }
					/>
				</Suspense>
			</ErrorBoundary>
		</BrowserShell>
	);
};

export default App;
