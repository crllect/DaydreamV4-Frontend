import type { LogicalTarget } from "@browser/shared/protocols/types";
import type { ContextBinding, NavigationCommand, RuntimeEvent } from "./types";

export interface RuntimeHandle {
	/** Native navigation replacement only; explicit invalidation never waits. */
	beforeRetire?(): Promise<void>;
	execute( command: NavigationCommand, signal: AbortSignal ): Promise<void>;
	stop(): void;
	dispose(): Promise<void>;
}

export interface RuntimeDriver {
	supports( target: LogicalTarget ): boolean;
	create(
		binding: ContextBinding,
		emit: ( event: RuntimeEvent ) => void
	): RuntimeHandle;
}

// Coordination is deliberately history-free: the service alone owns transactions.
export interface ContextRegistry {
	supports( target: LogicalTarget ): boolean;
	activate( tabId: string ): void;
	revoke( tabId: string ): void;
	dispose(): Promise<void>;
	prepare(
		tabId: string,
		target: LogicalTarget,
		replace?: boolean
	): ContextBinding | undefined;
	execute(
		command: NavigationCommand,
		emit: ( event: RuntimeEvent ) => void,
		onAdmit?: () => void
	): void;
	stop( tabId: string ): void;
}

export const matchesCommand = (
	event: RuntimeEvent,
	command: NavigationCommand
) => event.tabId === command.tabId
	&& event.contextId === command.contextId
	&& event.documentId === command.documentId
	&& event.navigationId === command.navigationId
	&& event.entryId === command.entryId;

type Work = {
	command: NavigationCommand;
	emit: ( event: RuntimeEvent ) => void;
	abort: AbortController;
};
type Context = {
	binding: ContextBinding;
	driver: RuntimeDriver;
	handle?: RuntimeHandle;
	work?: Work;
	revision: number;
	stopping: number;
	running: Set<Promise<void>>;
};

export function createContextRegistry (
	drivers: readonly RuntimeDriver[]
): ContextRegistry {
	const contexts = new Map<string, Context>();
	const successors = new Map<string, Context>();
	const transitions = new Map<
		string,
		{ revision: number; fence: Promise<void> }
	>();
	const invalidateTransition = ( id: string ) => {
		transitions.delete( id );
		successors.delete( id );
	};
	const active = new Set<string>();
	const revoked = new Set<string>();
	const cleanups = new Set<Promise<void>>();
	const errors: unknown[] = [];
	let disposed = false;
	const collect = ( action: () => void ) => {
		try {
			action();
		} catch ( error ) {
			errors.push( error );
		}
	};
	const stop = ( context: Context ) => {
		const revision = ++context.revision;
		const work = context.work;
		context.work = undefined; // Fence before abort listeners or stop can emit synchronously.
		context.stopping++;
		try {
			work?.abort.abort();
			if ( context.handle ) collect(() => context.handle!.stop() );
		} finally {
			context.stopping--;
			// Reentrant replacements queue until the prior handle stop has finished.
			if ( !context.stopping && context.revision !== revision ) {
				run( context );
			}
		}
		return revision;
	};
	const cleanup = ( context: Context, stopped = false ) => {
		if ( !stopped ) stop( context );
		const pending = ( async () => {
			// A driver may finish attaching resources after cancellation. Drain it before disposal.
			await Promise.all([ ...context.running ]);
			if ( context.handle ) await context.handle.dispose();
		})()
			.catch(( error ) => {
				errors.push( error );
			});
		cleanups.add( pending );
		void pending.then(() => cleanups.delete( pending ) );
	};
	const run = ( context: Context ) => {
		const work = context.work;
		if (
			!work
			|| context.stopping
			|| !active.has( context.binding.tabId )
			|| disposed
			|| contexts.get( context.binding.tabId ) !== context
		) return;
		const failure = ( error: unknown ) => {
			if ( context.work === work && !work.abort.signal.aborted ) {
				work.emit({
					...work.command,
					type: "failure",
					code: "RUNTIME_EXECUTION_FAILED",
					message: error instanceof Error
						? error.message
						: String( error )
				});
			}
		};
		// Register before invoking driver code: create/execute may revoke reentrantly.
		let finish!: () => void;
		const pending = new Promise<void>(( resolve ) => {
			finish = resolve;
		});
		context.running.add( pending );
		void pending.then(() => context.running.delete( pending ) );
		try {
			context.handle ??= context.driver.create(
				{ ...context.binding },
				( event ) => {
					const current = context.work;
					if (
						contexts.get( context.binding.tabId ) === context
						&& current
						&& !current.abort.signal.aborted
						&& matchesCommand( event, current.command )
					) current.emit( event );
				}
			);
			// create can invoke application callbacks reentrantly.
			if (
				disposed
				|| contexts.get( context.binding.tabId ) !== context
				|| context.work !== work
				|| work
					.abort
					.signal
					.aborted
			) {
				finish();
				return;
			}
			void Promise
				.resolve( context.handle.execute(
					structuredClone( work.command ),
					work.abort.signal
				) )
				.catch( failure )
				.finally( finish );
		} catch ( error ) {
			try {
				failure( error );
			} finally {
				finish();
			}
		}
	};
	return {
		supports: ( target ) =>
			!disposed
			&& drivers.some(( driver ) => driver.supports( target ) ),
		activate ( tabId ) {
			if ( disposed || revoked.has( tabId ) || active.has( tabId ) ) {
				return;
			}
			active.add( tabId );
			const context = contexts.get( tabId );
			if ( context ) run( context );
		},
		prepare ( tabId, target, replace ) {
			if ( disposed ) return undefined;
			const driver = drivers.find(( candidate ) =>
				candidate.supports( target )
			);
			if ( !driver ) return undefined;
			revoked.delete( tabId );
			let context = contexts.get( tabId );
			if ( context && ( context.driver !== driver || replace ) ) {
				if ( context.handle?.beforeRetire && context.work ) {
					let next = successors.get( tabId );
					if ( next?.driver !== driver ) {
						next = {
							binding: { tabId, contextId: crypto.randomUUID() },
							driver,
							revision: 0,
							stopping: 0,
							running: new Set()
						};
						successors.set( tabId, next );
					}
					return { ...next.binding };
				}
				contexts.delete( tabId );
				cleanup( context );
				context = undefined;
			}
			if ( !context ) {
				context = {
					binding: { tabId, contextId: crypto.randomUUID() },
					driver,
					revision: 0,
					stopping: 0,
					running: new Set()
				};
				contexts.set( tabId, context );
			}
			return { ...context.binding };
		},
		execute ( command, emit, onAdmit ) {
			const old = contexts.get( command.tabId ),
				candidate = successors.get( command.tabId );
			const context = candidate?.binding.contextId === command.contextId
				? candidate
				: old;
			if (
				disposed || !context || context
						.binding
						.contextId !== command.contextId
			) return;
			if ( old?.handle?.beforeRetire && old.work ) {
				let transition = transitions.get( command.tabId );
				if ( !transition ) {
					let timer: ReturnType<typeof setTimeout>;
					const deadline = new Promise<never>(( _, reject ) => {
						timer = setTimeout(
							() => reject( Error( "NATIVE_FENCE_TIMEOUT" ) ),
							5000
						);
					});
					const fence = Promise
						.race([
							Promise.resolve().then(() =>
								old.handle!.beforeRetire!()
							),
							deadline
						])
						.finally(() => clearTimeout( timer ) );
					transition = { revision: 0, fence };
					transitions.set( command.tabId, transition );
				}
				const owned = transition, revision = ++owned.revision;
				const live = () =>
					!disposed
					&& contexts.get( command.tabId ) === old
					&& transitions.get( command.tabId ) === owned
					&& owned.revision === revision;
				void owned.fence.then(() => {
					if ( !live() ) return;
					transitions.delete( command.tabId );
					successors.delete( command.tabId );
					const retiredRevision = stop( old );
					if (
						disposed || contexts.get( command.tabId ) !== old || old
								.revision !== retiredRevision
					) return;
					if ( context !== old ) {
						contexts.set( command.tabId, context );
						cleanup( old, true );
					}
					const admittedRevision = context.revision;
					onAdmit?.();
					if (
						disposed
						|| contexts.get( command.tabId ) !== context
						|| context.revision !== admittedRevision
					) return;
					context.work = {
						command: structuredClone( command ),
						emit,
						abort: new AbortController()
					};
					run( context );
				}, () => {
					if ( !live() ) return;
					invalidateTransition( command.tabId );
					stop( old );
					emit({
						...command,
						type: "failure",
						code: "NATIVE_FENCE_FAILED",
						message:
							"Outgoing document mutations could not be fenced"
					});
				});
				return;
			}
			const revision = context.work
				? stop( context )
				: ++context.revision;
			// stop/abort callbacks can revoke, dispose, or issue a newer execute.
			if (
				disposed || contexts.get( command.tabId ) !== context || context
						.revision !== revision
			) return;
			onAdmit?.();
			if (
				disposed || contexts.get( command.tabId ) !== context || context
						.revision !== revision
			) return;
			context.work = {
				command: structuredClone( command ),
				emit,
				abort: new AbortController()
			};
			run( context );
		},
		stop ( tabId ) {
			invalidateTransition( tabId );
			const context = contexts.get( tabId );
			if ( context ) stop( context );
		},
		revoke ( tabId ) {
			invalidateTransition( tabId );
			revoked.add( tabId );
			const context = contexts.get( tabId );
			contexts.delete( tabId ); // Authority is revoked synchronously, before cleanup.
			if ( context ) cleanup( context );
		},
		async dispose () {
			transitions.clear();
			successors.clear();
			disposed = true;
			const all = [ ...contexts.values() ];
			contexts.clear();
			active.clear();
			for ( const context of all ) cleanup( context );
			while ( cleanups.size ) await Promise.all([ ...cleanups ]);
			if ( errors.length ) {
				throw new AggregateError(
					[ ...errors ],
					"Runtime cleanup failed"
				);
			}
		}
	};
}
