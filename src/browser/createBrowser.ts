import { createBrowserTheme } from "@browser/appearance/createBrowserTheme";
import { createBrowserController } from "@browser/createBrowserController";
import { createBrowserStore } from "@browser/createBrowserStore";
import { createNewTab } from "@browser/internalPages/createNewTab";
import type { InternalFrameMounts } from "@browser/internalPages/internalFrameDriver";
import { readInternalPageState } from "@browser/internalPages/internalPageActions";
import { searchEngines } from "@browser/internalPages/newTabPreferences";
import type { ServerLatency } from "@browser/internalPages/serverLatency";
import { type NavigationService, createNavigation } from "@browser/navigation/createNavigation";
import { type RuntimeDriver, createContextRegistry } from "@browser/navigation/runtime";
import type { NavigationCommand, NavigationResult } from "@browser/navigation/types";
import { persistSession, restoreSession } from "@browser/shared/data/browserSession";
import { createSiteDataReset } from "@browser/shared/data/createSiteDataReset";
import { createProtocolIndex } from "@browser/shared/protocols/protocolIndex";
import { createReducedMotion } from "@browser/shared/reducedMotion";
import { createKeyboardShortcuts } from "@browser/shortcuts/createKeyboardShortcuts";
import { createEffect, createSignal, onCleanup, untrack } from "solid-js";

// Shell composition only. External browsing is intentionally unimplemented.
export const createBrowser = ( options: {
	driver: RuntimeDriver;
	mounts: InternalFrameMounts;
}) => {
	const store = createBrowserStore( restoreSession() );
	createReducedMotion(() => store.browserPreferences().reducedMotion );
	const contexts = createContextRegistry([ options.driver ]);
	const protocols = createProtocolIndex({
		baseURL: import.meta.env.BASE_URL,
		shellOrigin: location.origin
	});
	const [ revision, changed ] = createSignal( 0 );
	const [ commandErrors, setCommandErrors ] = createSignal<Record<string, string>>({});
	const core = createNavigation({
		readTab: ( id ) => store.tabs().find(( tab ) => tab.id === id ),
		commit: ( id, patch ) =>
			store.setTabs(( tabs ) =>
				tabs.map(( tab ) => tab.id === id ? { ...tab, ...patch } : tab )
			),
		protocols,
		contexts,
		onChange: () => changed(( value ) => value + 1 ),
		search: () => ({
			buildURL: ( query ) => {
				const engine = searchEngines.find(( engine ) =>
					engine.id === store.newTabPreferences().engine
				)!;
				return engine.url + encodeURIComponent( query );
			}
		})
	});
	const report = ( id: string, result: NavigationResult ) => {
		setCommandErrors(( errors ) => ({
			...errors,
			[id]: result.status === "accepted" ? "" : result.message
		}));
		return result;
	};
	const navigation: NavigationService = {
		...core,
		submit: ( id, input ) => report( id, core.submit( id, input ) ),
		navigate: ( id, target, options ) => report( id, core.navigate( id, target, options ) ),
		back: ( id ) => report( id, core.back( id ) ),
		forward: ( id ) => report( id, core.forward( id ) ),
		reload: ( id ) => report( id, core.reload( id ) ),
		home: ( id ) => report( id, core.submit( id, "ddx://home/" ) ),
		restore: ( id ) => report( id, core.restore( id ) )
	};
	const navigationSnapshot = ( id = store.activeId() ) => {
		revision();
		return core.snapshot( id );
	};
	onCleanup(() => {
		void navigation.dispose();
	});
	const browser = {
		...createBrowserController( store, navigation ),
		...persistSession( store ),
		...createBrowserTheme( store ),
		...createNewTab(),
		...createSiteDataReset(),
		serverLatency: (): ServerLatency => ({ status: "unavailable" }),
		isMeasuringLatency: () => false,
		refreshServerLatency: async () => {},
		navigation,
		contexts,
		navigationSnapshot,
		navigationError: ( id = store.activeId() ) =>
			commandErrors()[id] || navigationSnapshot( id ).error?.message || "",
		stopNavigation: ( id = store.activeId() ) => navigation.stop( id ),
		activateNavigation: ( id: string ) => contexts.activate( id ),
		attachFrame: ( id: string, frame: HTMLIFrameElement ) => {
			let attached: NavigationCommand | undefined;
			let detach: (() => void) | undefined;
			createEffect(() => {
				const binding = navigationSnapshot( id ).pending;
				if (
					binding?.target.kind === "internal" && binding.contextId !== attached?.contextId
				) {
					detach?.();
					attached = binding;
					detach = options.mounts.attach( binding, frame );
				}
				if ( attached ) {
					options.mounts.sendState( attached, readInternalPageState( result ) );
				}
			});
			onCleanup(() => {
				contexts.revoke( id );
				detach?.();
			});
		}
	};
	const result = { ...browser, ...createKeyboardShortcuts( browser ) };
	const known = new Set<string>();
	createEffect(() => {
		const tabs = store.tabs();
		untrack(() => {
			for ( const tab of tabs ) {
				if ( !known.has( tab.id ) ) {
					known.add( tab.id );
					navigation.restore( tab.id );
				}
			}
		});
	});
	return result;
};

export type Browser = ReturnType<typeof createBrowser>;
