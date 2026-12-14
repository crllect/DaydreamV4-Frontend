import type { NavigationCommand } from "@browser/navigation/types";
import { internalBridgeVersion, sameNavigation } from "./internalFrameBridge";
import { type InternalPageCommand, type InternalPageState, bindPageCommands, internalPageChannel } from "./internalPageBridge";
import type { InternalRouteRequest } from "./internalRouterHistory";
import { parseInternalRoute } from "./internalRoutes";

export const connectInternalHost = (
	options: {
		onNavigate( route: string ): void;
		onState( state: InternalPageState ): void;
	}
) => {
	const boot = crypto.randomUUID();
	let port: MessagePort | undefined;
	let current: NavigationCommand | undefined;
	let disposed = false;
	let rendered = false;
	let revision = 0;
	let route = "";
	const send = ( type: string, payload: object = {}) => {
		if ( port && current && !disposed ) {
			port.postMessage({
				version: internalBridgeVersion,
				type,
				binding: current,
				...payload
			});
		}
	};
	const command = ( command: InternalPageCommand ) => {
		if ( rendered ) send( "command", { command });
	};
	const unbind = bindPageCommands( command );
	const receive = ( event: MessageEvent ) => {
		const message = event.data;
		const bound = message?.binding
			&& [ "tabId", "contextId", "documentId", "navigationId", "entryId" ]
				.every(( key ) => typeof message.binding[key] === "string" );
		if (
			disposed || port || !bound || event
					.source !== window.parent || window
					.parent === window || event
					.origin !== window.location.origin || message
					?.channel !== internalPageChannel || message
					.version !== internalBridgeVersion || message
					.type !== "init" || message
					.boot !== boot || event
					.ports
					.length !== 1
		) {
			for ( const unexpected of event.ports ) unexpected.close();
			return;
		}
		port = event.ports[0];
		current = message.binding;
		window.removeEventListener( "message", receive );
		port.onmessage = ( event ) => {
			if ( event.ports.length ) {
				for ( const port of event.ports ) port.close();
				return;
			}
			const message = event.data;
			if (
				disposed
				|| message?.version !== internalBridgeVersion
				|| !message.binding
				|| ![
					"tabId",
					"contextId",
					"documentId",
					"navigationId",
					"entryId"
				]
					.every(( key ) => typeof message.binding[key] === "string" )
			) return;
			if ( message.type === "navigate" ) {
				if (
					typeof message.route !== "string"
					|| !parseInternalRoute( message.route )
				) return;
				if (
					current
					&& ( message.binding.contextId !== current.contextId
						|| message.binding.documentId !== current.documentId
						|| message.binding.tabId !== current.tabId )
				) return;
				current = message.binding;
				route = message.route;
				rendered = false;
				revision++;
				options.onNavigate( message.route );
			} else if (
				message.type === "state"
				&& current
				&& sameNavigation( current, message.binding )
			) options.onState( message.state );
		};
		port.start();
		send( "connected", { boot });
	};
	window.addEventListener( "message", receive );
	if ( window.parent !== window ) {
		window.parent.postMessage({
			channel: internalPageChannel,
			version: internalBridgeVersion,
			type: "boot",
			boot
		}, window.location.origin );
	}
	const dispose = () => {
		disposed = true;
		rendered = false;
		current = undefined;
		port?.close();
		unbind();
		window.removeEventListener( "message", receive );
		window.removeEventListener( "pagehide", dispose );
	};
	window.addEventListener( "pagehide", dispose );
	return {
		request ( change: InternalRouteRequest ) {
			if ( rendered ) {
				send( "command", { command: { type: "route", change }});
			}
		},
		rendered ( expected: number, path: string ) {
			if (
				current && expected === revision && path === route && !rendered
			) {
				rendered = true;
				send( "rendered" );
			}
		},
		failed ( expected: number, path: string ) {
			if (
				current && expected === revision && path === route && !rendered
			) {
				send( "failed" );
			}
		},
		dispose
	};
};
