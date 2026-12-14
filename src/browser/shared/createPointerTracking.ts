import { onCleanup } from "solid-js";

type PointerTracking = {
	pointerId: () => number | undefined;
	capture?: () => HTMLElement | undefined;
	move: ( event: PointerEvent ) => void;
	release: ( event: PointerEvent ) => void;
	cancel: () => void;
	resize?: () => void;
};

export const createPointerTracking = ( options: PointerTracking ) => {
	const owns = ( event: PointerEvent ) => event.pointerId === options.pointerId();
	const move = ( event: PointerEvent ) => {
		if ( owns( event ) ) options.move( event );
	};
	const release = ( event: PointerEvent ) => {
		if ( owns( event ) ) options.release( event );
	};
	const cancel = ( event: PointerEvent ) => {
		if ( owns( event ) ) options.cancel();
	};
	const lostCapture = ( event: PointerEvent ) => {
		const element = options.capture?.();
		if (
			owns( event ) && element && !element
				.hasPointerCapture( event.pointerId )
		) options.cancel();
	};
	const keyDown = ( event: KeyboardEvent ) => {
		if ( event.key !== "Escape" ) return;
		event.preventDefault();
		options.cancel();
	};
	const resize = options.resize ?? options.cancel;
	const stop = () => {
		window.removeEventListener( "pointermove", move );
		window.removeEventListener( "pointerup", release );
		window.removeEventListener( "pointercancel", cancel );
		window.removeEventListener( "lostpointercapture", lostCapture );
		window.removeEventListener( "keydown", keyDown );
		window.removeEventListener( "blur", options.cancel );
		window.removeEventListener( "resize", resize );
	};
	onCleanup( stop );
	return {
		start: () => {
			window.addEventListener( "pointermove", move, { passive: false });
			window.addEventListener( "pointerup", release );
			window.addEventListener( "pointercancel", cancel );
			window.addEventListener( "lostpointercapture", lostCapture );
			window.addEventListener( "keydown", keyDown );
			window.addEventListener( "blur", options.cancel );
			window.addEventListener( "resize", resize );
		},
		stop
	};
};
