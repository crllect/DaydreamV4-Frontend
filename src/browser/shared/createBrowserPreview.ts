import { createThemeActions } from "@browser/appearance/createThemeActions";
import { customVariables } from "@browser/appearance/customTheme";
import { presetVariables } from "@browser/appearance/themes";
import type { BookmarkLibrary } from "@browser/bookmarks/bookmarkLibrary";
import type { Browser } from "@browser/createBrowser";
import { createBrowserController } from "@browser/createBrowserController";
import { createBrowserStore } from "@browser/createBrowserStore";
import { createNewTab } from "@browser/internalPages/createNewTab";
import { createNavigation } from "@browser/navigation/createNavigation";
import { createContextRegistry } from "@browser/navigation/runtime";
import { createDefaultSession } from "@browser/shared/data/browserSession";
import { pageMetadata } from "@browser/shared/protocols/builtins";
import { createProtocolIndex } from "@browser/shared/protocols/protocolIndex";
import type { NewTabController } from "@components/frame/NewTabPage";
import { batch, createEffect, createMemo, createSignal } from "solid-js";
import { onCleanup } from "solid-js";

type PreviewSource =
	& Pick<
		NewTabController,
		"browserPreferences" | "newTabTime" | "newTabDate" | "newTabPeriod" | "serverLatency"
	>
	& {
		appearance: Pick<NewTabController["appearance"], "theme" | "toolbar">;
	};

export const createBrowserPreview = ( source?: PreviewSource ) => {
	const initial = createDefaultSession();
	if ( source ) {
		initial.theme = structuredClone( source.appearance.theme() );
		initial.toolbar = structuredClone( source.appearance.toolbar() );
		initial.preferences = structuredClone( source.browserPreferences() );
	}
	const presentation = source ?? {
		...createNewTab(),
		serverLatency: () => ({ status: "checking" } as const )
	};
	const store = createBrowserStore( initial );
	const contexts = createContextRegistry([{
		supports: ( target ) => target.kind === "internal",
		create: ( _binding, emit ) => {
			let documentId = "";
			return {
				execute: async ( command ) => {
					const sameDocument = documentId === command.documentId;
					documentId = command.documentId;
					emit({
						...command,
						type: sameDocument ? "same-document" : "commit",
						target: command.target,
						title: command.target.kind === "internal"
							? pageMetadata( command.target.page ).title
							: command.target.url
					});
					emit({ ...command, type: "complete" });
				},
				stop: () => {},
				dispose: async () => {}
			};
		}
	}]);
	createEffect(() => {
		for ( const id of store.displayedIds() ) contexts.activate( id );
	});
	const navigation = createNavigation({
		readTab: ( id ) => store.tabs().find(( tab ) => tab.id === id ),
		commit: ( id, patch ) =>
			store.setTabs(( tabs ) =>
				tabs.map(( tab ) => tab.id === id ? { ...tab, ...patch } : tab )
			),
		protocols: createProtocolIndex({
			baseURL: import.meta.env.BASE_URL,
			shellOrigin: location.origin
		}),
		contexts,
		onChange: () => {}
	});
	onCleanup(() => {
		void navigation.dispose();
	});
	const [ library, setLibrary ] = createSignal<BookmarkLibrary>({
		items: [],
		folders: []
	});
	const [ error, setError ] = createSignal( "" );
	const reset = () =>
		batch(() => {
			const fresh = createDefaultSession();
			store.setTabs( fresh.tabs );
			store.setActiveId( fresh.activeId );
			store.setGroups([] );
			store.setSplits([] );
			store.setSelectedIds( new Set([ fresh.activeId ]) );
			store.setTheme( structuredClone( initial.theme ) );
			store.setToolbar( structuredClone( initial.toolbar ) );
			store.setBrowserPreferences(
				structuredClone( initial.preferences )
			);
			store.setNewTabPreferences( fresh.newTab );
			store.setVertical( false );
			store.setCompactSidebar( false );
			store.setCustomizing( false );
			store.setMenu( undefined );
			setLibrary({ items: [], folders: [] });
		});
	const browser: Browser = {
		...createBrowserController( store, navigation ),
		...createThemeActions( store ),
		newTabTime: presentation.newTabTime,
		newTabDate: presentation.newTabDate,
		newTabPeriod: presentation.newTabPeriod,
		isMeasuringLatency: () => false,
		serverLatency: presentation.serverLatency,
		refreshServerLatency: async () => {},
		sessionSaveError: () => "",
		retrySessionSave: () => undefined,
		navigation,
		contexts,
		navigationSnapshot: ( id = store.activeId() ) => navigation.snapshot( id ),
		navigationError: () => "",
		stopNavigation: ( id ) => navigation.stop( id ?? store.activeId() ),
		activateNavigation: ( id ) => contexts.activate( id ),
		attachFrame: () => {},
		dataReset: () => ({ phase: "idle", failures: [] }),
		resetAllData: async () => {
			reset();
		},
		runShortcutAction: () => {}
	};
	return {
		browser,
		pageController: {
			...browser,
			appearance: browser
		} satisfies NewTabController,
		bookmarks: { library, setLibrary, error, setError },
		variables: createMemo(() =>
			store.theme().id === "custom"
				? customVariables( store.theme().custom )
				: presetVariables.get( store.theme().id )
		)
	};
};
