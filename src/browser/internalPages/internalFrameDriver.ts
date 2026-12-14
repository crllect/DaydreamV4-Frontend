import { type InternalBridge, createInternalFrameBridge } from "@browser/internalPages/internalFrameBridge";
import type { InternalPageCommand, InternalPageState } from "@browser/internalPages/internalPageBridge";
import type { RuntimeDriver } from "@browser/navigation/runtime";
import type { ContextBinding, NavigationCommand } from "@browser/navigation/types";
import { pageMetadata } from "@browser/shared/protocols/builtins";

export interface InternalFrameMounts {
	release( binding: ContextBinding ): void;
	attach( binding: ContextBinding, frame: HTMLIFrameElement ): () => void;
	wait(
		binding: ContextBinding,
		signal: AbortSignal
	): Promise<HTMLIFrameElement | undefined>;
	onCommand( command: InternalPageCommand, binding: NavigationCommand ): void;
	sendState( binding: ContextBinding, state: InternalPageState ): void;
	register( binding: ContextBinding, bridge: InternalBridge ): () => void;
}

export const createInternalFrameMounts = (
	onCommand: InternalFrameMounts["onCommand"]
): InternalFrameMounts => {
	const records = new Map<string, {
		frame?: HTMLIFrameElement;
		bridge?: InternalBridge;
		state?: InternalPageState;
		listeners: Set<() => void>;
	}>();
	const record = ( binding: ContextBinding ) => {
		const key = `${binding.tabId}:${binding.contextId}`;
		let value = records.get( key );
		if ( !value ) {
			value = { listeners: new Set() };
			records.set( key, value );
		}
		return value;
	};
	return {
		onCommand,
		release ( binding ) {
			const key = `${binding.tabId}:${binding.contextId}`;
			records.get( key )?.bridge?.revoke();
			records.delete( key );
		},
		attach ( binding, frame ) {
			const value = record( binding );
			if ( value.frame && value.frame !== frame ) {
				throw new Error( "Internal context already mounted" );
			}
			value.frame = frame;
			for ( const notify of value.listeners ) notify();
			return () => {
				if ( value.frame === frame ) {
					value.bridge?.revoke();
					value.frame = undefined;
				}
			};
		},
		wait ( binding, signal ) {
			const value = record( binding );
			if ( value.frame || signal.aborted ) {
				return Promise.resolve(
					signal.aborted ? undefined : value.frame
				);
			}
			return new Promise(( resolve ) => {
				const notify = () => {
					if ( !value.frame && !signal.aborted ) return;
					value.listeners.delete( notify );
					signal.removeEventListener( "abort", notify );
					resolve( signal.aborted ? undefined : value.frame );
				};
				value.listeners.add( notify );
				signal.addEventListener( "abort", notify, { once: true });
			});
		},
		register ( binding, bridge ) {
			const value = record( binding );
			value.bridge = bridge;
			if ( value.state ) bridge.sendState( value.state );
			return () => {
				bridge.revoke();
				if ( value.bridge === bridge ) {
					records.delete( `${binding.tabId}:${binding.contextId}` );
				}
			};
		},
		sendState ( binding, state ) {
			const value = record( binding );
			value.state = state;
			value.bridge?.sendState( state );
		}
	};
};

export const createInternalFrameDriver = (
	mounts: InternalFrameMounts
): RuntimeDriver => {
	return {
		supports: ( target ) => target.kind === "internal",
		create ( binding, emit ) {
			let work = new AbortController();
			let bridge: InternalBridge | undefined;
			let unregister: (() => void) | undefined;
			return {
				async execute ( command, signal ) {
					work = new AbortController();
					signal = AbortSignal.any([ signal, work.signal ]);
					const frame = await mounts.wait( binding, signal );
					if ( !frame || signal.aborted ) return;
					if ( !bridge ) {
						bridge = createInternalFrameBridge({
							frame,
							binding,
							onCommand: ( command, binding ) => mounts.onCommand( command, binding ),
							onFailed ( command ) {
								emit({
									...command,
									type: "failure",
									code: "INTERNAL_RENDER_FAILED",
									message: "Unable to load internal page"
								});
							},
							onRendered ( command, sameDocument ) {
								if (
									command.target.kind !== "internal"
								) return;
								emit({
									...command,
									type: sameDocument ? "same-document" : "commit",
									title: pageMetadata( command.target.page )
										.title,
									target: command.target
								});
								emit({ ...command, type: "complete" });
							}
						});
						unregister = mounts.register( binding, bridge );
					}
					emit({ ...command, type: "accepted" });
					await bridge.load( command, signal );
				},
				stop () {
					work.abort();
				},
				async dispose () {
					work.abort();
					unregister?.();
					bridge?.revoke();
					mounts.release( binding );
				}
			};
		}
	};
};
