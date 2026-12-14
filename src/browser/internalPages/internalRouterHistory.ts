import type { MemoryHistory } from "@solidjs/router";

export type InternalRouteRequest = { value: string; replace: boolean } | {
	delta: number;
};

export const createInternalRouterHistory = (
	initial: string,
	request: ( change: InternalRouteRequest ) => void
) => {
	let value = initial;
	let disposed = false;
	const listeners = new Set<( value: string ) => void>();
	const history: MemoryHistory = {
		get: () => value,
		set: ( change ) => {
			if ( !disposed ) {
				request({
					value: change.value,
					replace: !!change.replace
				});
			}
		},
		go: ( delta ) => {
			if ( !disposed ) request({ delta });
		},
		listen: ( listener ) => {
			listeners.add( listener );
			return () => {
				listeners.delete( listener );
			};
		}
	};
	return {
		history,
		apply ( next: string ) {
			if ( disposed ) return;
			value = next;
			for ( const listener of listeners ) listener( value );
		},
		dispose () {
			disposed = true;
			listeners.clear();
		}
	};
};
