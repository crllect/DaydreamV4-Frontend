import { uiRoot } from "@browser/shared/ui/uiRoot";
import { onCleanup } from "solid-js";

const resetEvent = "daydream-data-reset";
const channelName = "daydream-data-reset";
let resetting = false;

export const isDataResetting = () => resetting;

const notifyReset = ( message: "start" | "complete" ) => {
	if ( typeof BroadcastChannel === "undefined" ) return;
	const sender = new BroadcastChannel( channelName );
	sender.postMessage( message );
	sender.close();
};

export const createDataResetGuard = ( onPause: () => void = () => {}) => {
	const pause = () => {
		resetting = true;
		onPause();
	};
	if ( resetting ) pause();
	window.addEventListener( resetEvent, pause );
	if ( typeof BroadcastChannel !== "undefined" ) {
		const localChannel = new BroadcastChannel( channelName );
		localChannel.onmessage = ( event: MessageEvent<unknown> ) => {
			if ( event.data === "start" ) pause();
			if ( event.data === "complete" ) {
				pause();
				// Broadcast is only a conservative fence, never reload authority.
			}
		};
		onCleanup(() => localChannel.close() );
	}
	onCleanup(() => {
		window.removeEventListener( resetEvent, pause );
	});
};

export const sameOriginWindows = ( root = window ): Window[] => {
	const windows: Window[] = [];
	const visit = ( target: Window ) => {
		try {
			if ( target.origin !== window.origin ) return;
			windows.push( target );
			for (
				const frame of ( target === window ? uiRoot() : target
					.document )
					.querySelectorAll( "iframe" )
			) {
				if ( frame.contentWindow ) visit( frame.contentWindow );
			}
		} catch {}
	};
	visit( root );
	return windows;
};

export const beginDataReset = () => {
	resetting = true;
	for ( const target of sameOriginWindows() ) {
		target.dispatchEvent( new Event( resetEvent ) );
	}
	notifyReset( "start" );
};

export const completeDataReset = () => {
	notifyReset( "complete" );
	window.location.replace( import.meta.env.BASE_URL );
};
