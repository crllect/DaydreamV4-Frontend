import { createNavigation } from "../../src/browser/navigation/createNavigation";
import { createContextRegistry } from "../../src/browser/navigation/runtime";
import type { RuntimeDriver } from "../../src/browser/navigation/runtime";
import type { NavigationCommand, RuntimeEvent } from "../../src/browser/navigation/types";
import { createProtocolIndex } from "../../src/browser/shared/protocols";
import type { SearchProvider } from "../../src/browser/shared/protocols";
import { createTab } from "../../src/browser/tabs/model/tabTypes";

export function createNavigationHarness ( options: {
	hidden?: boolean;
	execute?: (
		command: NavigationCommand,
		signal: AbortSignal
	) => Promise<void>;
	dispose?: () => Promise<void>;
	stop?: () => void;
	search?: () => SearchProvider | undefined;
} = {}) {
	const tab = createTab();
	const tabs = new Map([[ tab.id, tab ]]);
	const commands: NavigationCommand[] = [];
	const signals: AbortSignal[] = [];
	const callbacks: (( event: RuntimeEvent ) => void)[] = [];
	let creates = 0, stops = 0, disposals = 0, changes = 0;
	const driver: RuntimeDriver = {
		supports: ( target ) => !target.url.includes( "unsupported.test" ),
		create ( _binding, emit ) {
			creates++;
			callbacks.push( emit );
			return {
				execute ( command, signal ) {
					commands.push( command );
					signals.push( signal );
					return options.execute?.( command, signal )
						?? Promise.resolve();
				},
				stop () {
					stops++;
					options.stop?.();
				},
				async dispose () {
					disposals++;
					await options.dispose?.();
				}
			};
		}
	};
	const contexts = createContextRegistry([ driver ]);
	const navigation = createNavigation({
		readTab: ( id ) => tabs.get( id ),
		commit: ( id, patch ) => Object.assign( tabs.get( id )!, patch ),
		protocols: createProtocolIndex({
			baseURL: "/app/",
			shellOrigin: "https://shell.test"
		}),
		contexts,
		search: options.search,
		onChange: () => {
			changes++;
		}
	});
	if ( !options.hidden ) contexts.activate( tab.id );
	return {
		tabId: tab.id,
		navigation,
		contexts,
		tabs,
		commands,
		signals,
		latestCommand (): NavigationCommand {
			return commands.at( -1 )!;
		},
		emit ( event: RuntimeEvent ) {
			callbacks.at( -1 )!( event );
		},
		emitFrom ( index: number, event: RuntimeEvent ) {
			callbacks[index]( event );
		},
		get creates () {
			return creates;
		},
		get stops () {
			return stops;
		},
		get disposals () {
			return disposals;
		},
		get changes () {
			return changes;
		}
	};
}
