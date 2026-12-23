import { createThemeActions } from "@browser/appearance/createThemeActions";
import { defaultTheme, presetVariables, setActiveThemeId } from "@browser/appearance/themes";
import { defaultToolbar } from "@browser/appearance/toolbarPreferences";
import { createNewTab } from "@browser/internalPages/createNewTab";
import { type AppearanceChange, type InternalPageState, sendPageCommand } from "@browser/internalPages/internalPageBridge";
import { type InternalPageId, internalPages, pageFromPath } from "@browser/internalPages/internalPages";
import { normalizeNewTab } from "@browser/internalPages/newTabPreferences";
import { normalizeBrowserPreferences } from "@browser/settings/browserPreferences";
import { createReducedMotion } from "@browser/shared/reducedMotion";
import { listenForShortcuts } from "@browser/shortcuts/keyboardShortcuts";
import { type NewTabController, NewTabPage } from "@components/frame/NewTabPage";
import type { SettingsSection } from "@components/frame/SettingsPage";
import { MemoryRouter, Route, useLocation } from "@solidjs/router";
import { ErrorBoundary, Show, Suspense, createEffect, createSignal, lazy, onCleanup, onMount, startTransition } from "solid-js";
import { connectInternalHost } from "./internalHostBridge";
import { createInternalRouterHistory } from "./internalRouterHistory";
import { parseInternalRoute } from "./internalRoutes";
import "@/internalPage.scss";

const InternalPage = lazy(() =>
	import( "@components/frame/InternalPage" ).then(( module ) => ({
		default: (
			props: Parameters<typeof module.InternalPage>[0] & {
				renderPath: string;
				renderRevision: number;
				onRendered: ( revision: number, path: string ) => void;
			}
		) => (
			<>
				<module.InternalPage { ...props } />
				<PageReady
					path={ props.renderPath }
					revision={ props.renderRevision }
					rendered={ props.onRendered }
				/>
			</>
		)
	}))
);

const PageReady = (
	props: {
		path: string;
		revision: number;
		rendered: ( revision: number, path: string ) => void;
	}
) => {
	createEffect(() => {
		const path = props.path;
		const revision = props.revision;
		// Effects inside Suspense run only after the selected lazy subtree resolves.
		queueMicrotask(() => props.rendered( revision, path ) );
	});
	return null;
};

export const InternalPageHost = () => {
	const alias = internalPages.find(( page ) =>
		window.location.pathname
			=== `${import.meta.env.BASE_URL}pages/${page.id}.html`
	);
	const initial = alias
		? `/${alias.id}${window.location.search}${window.location.hash}`
		: new URLSearchParams( window.location.search ).get( "route" )
			?? "/newtab";
	const [ revision, setRevision ] = createSignal( 0 );
	const router = createInternalRouterHistory( initial, ( change ) => {
		if ( window.parent === window ) {
			if ( "value" in change && parseInternalRoute( change.value ) ) {
				router.apply( change.value );
			}
		} else connection.request( change );
	});
	const connection = connectInternalHost({
		onNavigate ( route ) {
			void startTransition(() => {
				router.apply( route );
				setRevision(( value ) => value + 1 );
			});
		},
		onState ( value ) {
			const root = document.documentElement;
			root.style.cssText = value.themeStyle;
			root.dataset.theme = value.themeId;
			root.toggleAttribute(
				"data-theme-background",
				value.themeBackground
			);
			setState( value );
		}
	});
	onCleanup(() => {
		connection.dispose();
		router.dispose();
	});
	const [ state, setState ] = createSignal<InternalPageState>({
		preferences: normalizeNewTab( undefined ),
		browserPreferences: normalizeBrowserPreferences( undefined ),
		dataReset: { phase: "idle", failures: [] },
		themePreferences: defaultTheme(),
		toolbar: defaultToolbar(),
		vertical: false,
		compactSidebar: false,
		customizing: false,
		saveError: "",
		latency: { status: "checking" },
		measuringLatency: false,
		themeStyle: "",
		themeId: defaultTheme().id,
		themeBackground: false
	});
	createEffect(() => setActiveThemeId( state().themePreferences.id ) );
	createReducedMotion(() => state().browserPreferences.reducedMotion );
	listenForShortcuts(
		() => state().browserPreferences.keyboard,
		( action ) => sendPageCommand({ type: "shortcut", action })
	);

	const openPage = ( page: InternalPageId, query = "" ) => {
		router.history.set({
			value: `/${page}${query ? `?q=${encodeURIComponent( query )}` : ""}`,
			replace: false,
			scroll: false
		});
	};

	const changeAppearance = ( change: AppearanceChange ) => {
		setState(( current ) => ({
			...current,
			[change.field]: change.value
		}));
		sendPageCommand({ type: "appearance", change });
	};
	const theme = () => state().themePreferences;
	const appearance = {
		theme,
		...createThemeActions({
			theme,
			setTheme: ( update ) =>
				changeAppearance({
					field: "themePreferences",
					value: update( theme() )
				})
		}),
		toolbar: () => state().toolbar,
		setToolbar: (
			update: (
				current: InternalPageState["toolbar"]
			) => InternalPageState["toolbar"]
		) => changeAppearance({
			field: "toolbar",
			value: update( state().toolbar )
		}),
		vertical: () => state().vertical,
		setVertical: ( value: boolean ) => changeAppearance({ field: "vertical", value }),
		compactSidebar: () => state().compactSidebar,
		setCompactSidebar: ( value: boolean ) =>
			changeAppearance({ field: "compactSidebar", value }),
		isDragging: () => false,
		isResizing: () => false
	};
	const controller: NewTabController = {
		dataReset: () => state().dataReset,
		resetAllData: async () => {
			sendPageCommand({ type: "reset-data" });
		},
		...createNewTab(),
		appearance,
		newTabPreferences: () => state().preferences,
		browserPreferences: () => state().browserPreferences,
		setBrowserPreferences: ( update ) => {
			const value = normalizeBrowserPreferences(
				update( state().browserPreferences )
			);
			setState(( current ) => ({
				...current,
				browserPreferences: value
			}));
			sendPageCommand({ type: "browser-preferences", value });
		},
		setNewTabPreferences: ( update ) => {
			const value = update( state().preferences );
			setState(( state ) => ({ ...state, preferences: value }));
			sendPageCommand({ type: "preferences", value });
		},
		customizing: () => state().customizing,
		setCustomizing: () => sendPageCommand({ type: "personalize" }),
		personalizeBrowser: () => sendPageCommand({ type: "personalize" }),
		isMeasuringLatency: () => state().measuringLatency,
		serverLatency: () => state().latency,
		refreshServerLatency: async () => sendPageCommand({ type: "refresh-latency" }),
		sessionSaveError: () => state().saveError
	};

	onMount(() => {
		const focus = () => sendPageCommand({ type: "focus" });
		window.addEventListener( "pointerdown", focus );
		window.addEventListener( "focus", focus );
		onCleanup(() => {
			window.removeEventListener( "pointerdown", focus );
			window.removeEventListener( "focus", focus );
		});
	});

	const Content = () => {
		const location = useLocation();
		const route = () =>
			parseInternalRoute(
				location.pathname + location.search + location.hash
			);
		createEffect(() => {
			document.title = internalPages
				.find(( page ) => page.id === route()?.page )
				?.title ?? "Unknown internal page";
		});
		const Failed = () => {
			createEffect(() =>
				connection.failed(
					revision(),
					location.pathname + location.search + location.hash
				)
			);
			return (
				<main role="alert">
					Unable to load internal page
				</main>
			);
		};
		return (
			<Show
				when={ route() }
				fallback={
					<main>
						Unknown internal page
					</main>
				}
			>
				{
					( selected ) => (
						<>
							<ErrorBoundary fallback={() => <Failed /> }>
								<Suspense>
									<Show
										when={ selected().page !== "newtab" }
									>
										<InternalPage
											renderPath={
												location.pathname
													+ location.search
													+ location.hash
											}
											renderRevision={ revision() }
											onRendered={ connection.rendered }
											page={ selected().page }
											query={ selected().query }
											section={
												selected()
													.section as SettingsSection
											}
											onSectionChange={
												( section ) =>
													router.history.set({
														value: `/settings/${section}${location.search}`,
														replace: false,
														scroll: false
													})
											}
											onOpenPage={ openPage }
											onShowHelp={
												() =>
													sendPageCommand({
														type: "show-help"
													})
											}
											browser={ controller }
										/>
									</Show>
									<Show when={ selected().page === "newtab" }>
										<NewTabPage
											browser={ controller }
											onNavigate={
												( value ) => {
													if ( window.parent !== window ) {
														sendPageCommand({
															type: "submit",
															value
														});
														return;
													}
													const page = pageFromPath(
														value.trim()
													);
													if ( page ) openPage( page );
												}
											}
										/>
										<PageReady
											path={
												location.pathname + location
													.search + location
													.hash
											}
											revision={ revision() }
											rendered={ connection.rendered }
										/>
									</Show>
								</Suspense>
							</ErrorBoundary>
						</>
					)
				}
			</Show>
		);
	};
	return (
		<MemoryRouter history={ router.history } explicitLinks>
			<Route path="*" component={ Content } />
		</MemoryRouter>
	);
};

for (
	const [ name, value ] of Object.entries(
		presetVariables.get( defaultTheme().id )!
	)
) {
	document.documentElement.style.setProperty( name, value );
}
