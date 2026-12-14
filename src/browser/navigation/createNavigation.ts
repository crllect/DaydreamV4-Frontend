import { resolveInput } from "@browser/shared/protocols/resolveInput";
import type { LogicalTarget, ProtocolIndex, SearchProvider } from "@browser/shared/protocols/types";
import type { BrowserTab } from "@browser/tabs/model/tabTypes";
import { commitNavigation } from "./history";
import { matchesCommand } from "./runtime";
import type { ContextRegistry } from "./runtime";
import type { NavigationCommand, NavigationResult, NavigationSnapshot, RuntimeEvent, SavedNavigation } from "./types";

export interface NavigationService {
	snapshot( id: string ): NavigationSnapshot;
	navigate(
		id: string,
		target: LogicalTarget,
		options?: { replace?: boolean; initiatorURL?: string }
	): NavigationResult;
	submit( id: string, input: string ): NavigationResult;
	back( id: string ): NavigationResult;
	forward( id: string ): NavigationResult;
	reload( id: string ): NavigationResult;
	home( id: string ): NavigationResult;
	stop( id: string ): void;
	restore( id: string ): NavigationResult;
	close( id: string ): void;
	dispose(): Promise<void>;
}

type State = {
	command: NavigationCommand;
	committed: boolean;
	sameDocument: boolean;
	loading: boolean;
	error?: NavigationSnapshot["error"];
};

export function createNavigation (
	{ readTab, commit, protocols, contexts, onChange, search }: {
		readTab: ( id: string ) => BrowserTab | undefined;
		commit: (
			id: string,
			patch: { navigation: SavedNavigation; title: string }
		) => void;
		protocols: ProtocolIndex;
		contexts: ContextRegistry;
		onChange: () => void;
		search?: () => SearchProvider | undefined;
	}
): NavigationService {
	const states = new Map<string, State>();
	const failed = new WeakSet<State>();
	const closed = new Set<string>();
	let disposed = false;
	const unavailable = (
		code: string,
		message: string
	): NavigationResult => ({ status: "unavailable", code, message });
	const tabFor = ( id: string ) => !disposed && !closed.has( id ) ? readTab( id ) : undefined;
	const save = ( id: string, navigation: SavedNavigation ) =>
		commit( id, {
			navigation,
			title: navigation.entries[navigation.index].title
		});
	const receive = ( event: RuntimeEvent ) => {
		const tab = tabFor( event.tabId ), state = states.get( event.tabId );
		if (
			!tab || !state || failed
				.has( state ) || !matchesCommand(
					event,
					state.command
				)
		) return;
		const command = state.command;
		if ( event.type === "failure" ) {
			state.loading = false;
			state.error = {
				code: event.code,
				message: event.message,
				target: { ...command.target }
			};
			// Retire the failed transaction before the driver can report a late commit.
			failed.add( state );
			contexts.stop( event.tabId );
		} else if (
			event.type === "commit" || event.type === "same-document"
		) {
			if ( event.type === "commit" && state.committed ) return;
			if ( event.type === "commit" && state.sameDocument ) {
				receive({
					...command,
					type: "failure",
					code: "DOCUMENT_REPLACEMENT_REQUIRES_NEW_TRANSACTION",
					message: "A retained document requires a same-document acknowledgement"
				});
				return;
			}
			const resolved = protocols.resolveURL( event.target.url );
			if (
				resolved.status !== "resolved"
				|| ( resolved.target.kind === "internal"
					&& ( command.target.kind !== "internal" || resolved
								.target
								.page !== command.target.page ))
			) {
				receive({
					...command,
					type: "failure",
					code: "INVALID_RUNTIME_TARGET",
					message: "Runtime target is not permitted"
				});
				return;
			}
			if (
				event.type === "same-document"
				&& (( !state.committed && !state.sameDocument )
					|| new URL( resolved.target.url ).origin !== new URL(
							tab
								.navigation
								.entries[
									tab
										.navigation
										.index
								]
								.target
								.url
						)
							.origin )
			) return;
			const entry = {
				id: command.entryId,
				target: { ...resolved.target },
				title: event.title
			};
			const navigation = state.committed
				? {
					entries: tab.navigation.entries.map(( item ) =>
						item.id === entry.id ? entry : item
					),
					index: tab.navigation.index
				}
				: commitNavigation( tab.navigation, command, entry );
			state.committed = true;
			save( event.tabId, navigation );
		} else if ( event.type === "metadata" ) {
			if ( !state.committed ) return;
			save( event.tabId, {
				...tab.navigation,
				entries: tab.navigation.entries.map(( entry ) =>
					entry.id === command.entryId ? { ...entry, title: event.title } : entry
				)
			});
		} else if ( event.type === "complete" ) state.loading = false;
		onChange();
	};
	const begin = (
		id: string,
		target: LogicalTarget,
		mode: NavigationCommand["mode"],
		index?: number,
		initiatorURL?: string
	): NavigationResult => {
		const tab = tabFor( id );
		if ( !tab ) {
			return unavailable( "TAB_UNAVAILABLE", "Tab is unavailable" );
		}
		const resolved = protocols.resolveURL( target.url );
		if ( resolved.status !== "resolved" ) return resolved;
		const binding = contexts.prepare( id, resolved.target );
		if ( !binding ) {
			return unavailable(
				"RUNTIME_UNAVAILABLE",
				"No runtime supports this target"
			);
		}
		const position = index ?? tab.navigation.index;
		const previous = states.get( id );
		const selected = tab.navigation.entries[tab.navigation.index].target;
		const from = new URL( selected.url ),
			to = new URL( resolved.target.url );
		from.hash = "";
		to.hash = "";
		const sameRouteDocument =
			selected.kind === "internal" && resolved.target.kind === "internal"
				? true // Built-in pages share one internal host document.
				: selected.kind === "external"
					&& resolved.target.kind === "external"
					&& selected.url !== resolved.target.url
					&& from.href === to.href;
		const sameDocument = mode !== "reload"
			&& mode !== "restore"
			&& !!previous?.committed
			&& !failed.has( previous )
			&& previous.command.contextId === binding.contextId
			&& sameRouteDocument;
		const command: NavigationCommand = {
			...binding,
			documentId: sameDocument ? previous!.command.documentId : crypto.randomUUID(),
			navigationId: crypto.randomUUID(),
			entryId: mode === "push" || mode === "replace"
				? crypto.randomUUID()
				: tab.navigation.entries[position].id,
			target: { ...resolved.target },
			mode,
			index: position
		};
		if ( initiatorURL ) command.initiatorURL = initiatorURL;
		states.set( id, {
			command,
			committed: false,
			sameDocument,
			loading: true
		});
		contexts.execute( command, receive );
		onChange();
		return { status: "accepted", navigationId: command.navigationId };
	};
	const traverse = ( id: string, delta: number ) => {
		const tab = tabFor( id ),
			index = tab ? tab.navigation.index + delta : -1;
		if ( !tab || !tab.navigation.entries[index] ) {
			return unavailable(
				"HISTORY_UNAVAILABLE",
				"History entry is unavailable"
			);
		}
		return begin(
			id,
			tab.navigation.entries[index].target,
			"traverse",
			index
		);
	};
	const current = ( id: string, mode: "restore" | "reload" ) => {
		const tab = tabFor( id );
		if ( !tab ) {
			return unavailable( "TAB_UNAVAILABLE", "Tab is unavailable" );
		}
		return begin(
			id,
			tab.navigation.entries[tab.navigation.index].target,
			mode
		);
	};
	const stop = ( id: string ) => {
		states.delete( id ); // Fence before callbacks from stop/abort.
		contexts.stop( id );
		onChange();
	};
	return {
		snapshot ( id ) {
			const tab = readTab( id );
			if ( !tab ) throw new Error( `Unknown tab: ${id}` );
			const state = states.get( id );
			const canLoad = ( index: number ) => {
				const entry = tab.navigation.entries[index];
				return !!tabFor( id )
					&& !!entry
					&& contexts.supports( entry.target );
			};
			return structuredClone({
				committed: tab.navigation.entries[tab.navigation.index],
				...( state && !state.committed && !state.error ? { pending: state.command } : {}),
				loading: state?.loading ?? false,
				retainingDocument: state?.sameDocument ?? false,
				...( state?.error ? { error: state.error } : {}),
				canGoBack: canLoad( tab.navigation.index - 1 ),
				canGoForward: canLoad( tab.navigation.index + 1 ),
				canReload: canLoad( tab.navigation.index )
			});
		},
		navigate: ( id, target, options ) =>
			begin(
				id,
				target,
				options?.replace ? "replace" : "push",
				undefined,
				options?.initiatorURL
			),
		submit ( id, input ) {
			const resolved = resolveInput( input, protocols, search?.() );
			return resolved.status === "resolved" ? begin( id, resolved.target, "push" ) : resolved;
		},
		back: ( id ) => traverse( id, -1 ),
		forward: ( id ) => traverse( id, 1 ),
		reload: ( id ) => current( id, "reload" ),
		home: ( id ) =>
			begin( id, {
				kind: "internal",
				page: "newtab",
				url: "ddx://newtab/"
			}, "push" ),
		stop,
		restore ( id ) {
			if ( !tabFor( id ) ) {
				return unavailable( "TAB_UNAVAILABLE", "Tab is unavailable" );
			}
			states.delete( id );
			contexts.revoke( id );
			return current( id, "restore" );
		},
		close ( id ) {
			closed.add( id );
			states.delete( id );
			contexts.revoke( id );
			onChange();
		},
		async dispose () {
			disposed = true;
			states.clear();
			await contexts.dispose();
		}
	};
}
