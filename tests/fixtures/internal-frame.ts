import { createInternalFrameDriver, createInternalFrameMounts } from "../../src/browser/internalPages/internalFrameDriver";
import { createNavigation } from "../../src/browser/navigation/createNavigation";
import { createContextRegistry } from "../../src/browser/navigation/runtime";
import type { NavigationCommand } from "../../src/browser/navigation/types";
import { createProtocolIndex } from "../../src/browser/shared/protocols";
import { createTab } from "../../src/browser/tabs/model/tabTypes";

export function mountInternalFixture () {
	const tabs = new Map(
		[ "left", "right" ].map(( id ) => [ id, { ...createTab(), id }])
	);
	const commands: { command: unknown; binding: NavigationCommand }[] = [];
	const frames = new Map<string, HTMLIFrameElement>();
	const mounts = createInternalFrameMounts(( command, binding ) => {
		commands.push({ command, binding });
		if ( command.type === "route" ) {
			if ( "delta" in command.change ) {
				if ( command.change.delta === -1 ) {
					navigation.back( binding.tabId );
				} else if ( command.change.delta === 1 ) {
					navigation.forward( binding.tabId );
				}
			} else {
				const url = new URL(
					command.change.value,
					"https://internal.invalid"
				);
				const [ , page, ...parts ] = url.pathname.split( "/" );
				navigation.submit(
					binding.tabId,
					`ddx://${page}${
						parts.length ? `/${parts.join( "/" )}` : "/"
					}${url.search}${url.hash}`
				);
			}
		}
	});
	const contexts = createContextRegistry([
		createInternalFrameDriver( mounts )
	]);
	const protocols = createProtocolIndex({
		baseURL: import.meta.env.BASE_URL,
		shellOrigin: location.origin
	});
	const navigation = createNavigation({
		readTab: ( id ) => tabs.get( id ),
		commit: ( id, patch ) => Object.assign( tabs.get( id )!, patch ),
		protocols,
		contexts,
		onChange () {}
	});
	for ( const id of tabs.keys() ) {
		const binding = contexts.prepare( id, {
			kind: "internal",
			page: "settings",
			url: "ddx://settings/"
		})!;
		const frame = document.createElement( "iframe" );
		frame.id = id;
		frame.width = "600";
		frame.height = "800";
		document.body.append( frame );
		frames.set( id, frame );
		mounts.attach( binding, frame );
		contexts.activate( id );
	}
	return {
		navigation,
		frames,
		commands,
		mounts,
		async dispose () {
			await navigation.dispose();
			for ( const frame of frames.values() ) frame.remove();
		}
	};
}
