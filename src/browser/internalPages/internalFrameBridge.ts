import type { ContextBinding, NavigationCommand } from "@browser/navigation/types";
import { type InternalPageCommand, type InternalPageState, internalPageChannel } from "./internalPageBridge";
import { internalHostURL, internalRoute } from "./internalRoutes";

export const internalBridgeVersion = 1;
export const internalRenderDeadline = 8000;
export const sameNavigation = ( a: NavigationCommand, b: NavigationCommand ) =>
	a.tabId === b.tabId
	&& a.contextId === b.contextId
	&& a.documentId === b.documentId
	&& a.navigationId === b.navigationId
	&& a.entryId === b.entryId;

export interface InternalBridge {
	load( command: NavigationCommand, signal: AbortSignal ): Promise<void>;
	sendState( state: InternalPageState ): void;
	revoke(): void;
}

export const createInternalFrameBridge = ( options: {
	frame: HTMLIFrameElement;
	binding: ContextBinding;
	onCommand: (
		command: InternalPageCommand,
		binding: NavigationCommand
	) => void;
	onRendered: ( command: NavigationCommand, sameDocument: boolean ) => void;
	onFailed?: ( command: NavigationCommand ) => void;
}): InternalBridge => {
	const { frame, binding } = options;
	let port: MessagePort | undefined;
	let connected = false;
	const candidates = new Set<MessagePort>();
	let document: Document | undefined;
	let replacedDocument: Document | null | undefined;
	let current: NavigationCommand | undefined;
	let rendered = false;
	let active = false;
	let retained = false;
	let dead = false;
	let state: InternalPageState | undefined;
	let settle: (() => void) | undefined;
	let unabort: (() => void) | undefined;
	let deadline: ReturnType<typeof setTimeout> | undefined;
	const boots = new Set<string>();
	const finish = () => {
		clearTimeout( deadline );
		deadline = undefined;
		const done = settle;
		settle = undefined;
		done?.();
	};
	const close = () => {
		port?.close();
		for ( const candidate of candidates ) candidate.close();
		candidates.clear();
		port = undefined;
		connected = false;
		document = undefined;
		rendered = false;
	};
	const validDocument = () => {
		try {
			return !!document
				&& frame.contentDocument === document
				&& frame.contentWindow?.location.href === internalHostURL();
		} catch {
			return false;
		}
	};
	const send = ( type: string, payload: object = {}) => {
		if ( active && connected && port && current && validDocument() ) {
			port.postMessage({
				version: internalBridgeVersion,
				type,
				binding: current,
				...payload
			});
		}
	};
	const receive = ( event: MessageEvent ) => {
		const message = event.data;
		if ( message?.channel === internalPageChannel && event.ports.length ) {
			for ( const port of event.ports ) port.close();
			return;
		}
		if (
			dead || !active || ( port && connected ) || !current || event
					.source !== frame
					.contentWindow || event
					.origin !== window
					.location
					.origin || event.ports.length || message
					?.channel !== internalPageChannel || message
					.version !== internalBridgeVersion || message
					.type !== "boot" || typeof message
					.boot !== "string" || !/^[0-9a-f-]{36}$/
				.test( message.boot ) || boots
				.has( message.boot )
		) return;
		try {
			if (
				frame.contentWindow?.location.href !== internalHostURL()
				|| !frame.contentDocument
				|| frame.contentDocument === replacedDocument
			) return;
			connected = false;
			document = frame.contentDocument;
		} catch {
			return;
		}
		boots.add( message.boot );
		const boot = message.boot;
		const channel = new MessageChannel();
		port = channel.port1;
		candidates.add( port );
		port.onmessage = ( event ) => {
			if ( event.ports.length ) {
				for ( const port of event.ports ) port.close();
				return;
			}
			const message = event.data;
			if (
				!active || !validDocument() || !current || message
						?.version !== internalBridgeVersion || !message
					.binding || !sameNavigation(
						message.binding,
						current
					)
			) return;
			if (
				message.type === "connected"
				&& message.boot === boot
				&& !connected
			) {
				port = channel.port1;
				for ( const candidate of candidates ) {
					if ( candidate !== port ) candidate.close();
				}
				candidates.clear();
				connected = true;
				send( "navigate", { route: internalRoute( current.target ) });
				if ( state ) send( "state", { state });
				return;
			}
			if ( !connected || port !== channel.port1 ) return;
			if ( message.type === "failed" ) {
				fail( current );
			} else if ( message.type === "rendered" ) {
				if ( rendered ) return;
				rendered = true;
				options.onRendered({ ...current }, retained );
				finish();
			} else if (
				message.type === "command" && rendered && message
					.command && typeof message
						.command === "object"
			) {
				if (
					message.command.type === "reset-data"
					&& current.target.kind === "internal"
					&& current.target.page !== "settings"
				) return;
				options.onCommand( message.command, { ...current });
			}
		};
		port.start();
		frame.contentWindow.postMessage(
			{
				channel: internalPageChannel,
				version: internalBridgeVersion,
				type: "init",
				boot: message.boot,
				binding: current
			},
			window.location.origin,
			[ channel.port2 ]
		);
	};
	const unlisten = () => {
		window.removeEventListener( "message", receive );
		frame.removeEventListener( "load", loaded );
	};
	const fail = ( command: NavigationCommand ) => {
		if (
			dead
			|| !active
			|| rendered
			|| !current
			|| !sameNavigation( command, current )
		) return;
		active = false;
		close();
		unlisten();
		unabort?.();
		unabort = undefined;
		finish();
		options.onFailed?.({ ...command });
	};
	const loaded = () => {
		if ( document && !validDocument() ) {
			if ( current && !rendered ) {
				fail( current );
				return;
			}
			active = false;
			close();
			finish();
		}
	};
	return {
		load ( command, signal ) {
			if ( dead || signal.aborted ) return Promise.resolve();
			if (
				command.contextId !== binding.contextId
				|| command.tabId !== binding.tabId
			) return Promise.reject( new Error( "Wrong frame context" ) );
			const route = internalRoute( command.target );
			unabort?.();
			unabort = undefined;
			unlisten();
			finish();
			retained = current?.documentId === command.documentId
				&& validDocument()
				&& !!port;
			// Never convert retained authority into a replacing commit.
			if ( current?.documentId === command.documentId && !retained ) {
				return Promise.reject(
					new Error( "Retained internal document unavailable" )
				);
			}
			current = structuredClone( command );
			rendered = false;
			active = true;
			const pending = new Promise<void>(( resolve ) => {
				settle = resolve;
			});
			const abort = () => {
				active = false;
				rendered = false;
				unlisten();
				unabort?.();
				unabort = undefined;
				finish();
			};
			signal.addEventListener( "abort", abort, { once: true });
			unabort = () => signal.removeEventListener( "abort", abort );
			window.addEventListener( "message", receive );
			frame.addEventListener( "load", loaded );
			const expected = current;
			deadline = setTimeout(
				() => fail( expected ),
				internalRenderDeadline
			);
			if ( retained ) {
				send( "navigate", { route });
				if ( state ) send( "state", { state });
			} else {
				replacedDocument = frame.contentDocument;
				close();
				frame.src = internalHostURL();
			}
			return pending;
		},
		sendState ( value ) {
			state = value;
			send( "state", { state });
		},
		revoke () {
			dead = true;
			active = false;
			current = undefined;
			state = undefined;
			close();
			unabort?.();
			unabort = undefined;
			finish();
			unlisten();
		}
	};
};
