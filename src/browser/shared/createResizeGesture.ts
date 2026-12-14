import type { BrowserStore } from "@browser/createBrowserStore";
import { batch, createSignal, onCleanup } from "solid-js";
import { createPointerTracking } from "./createPointerTracking";
import { createRightDragGuard, isResizeButton } from "./rightDragGuard";

export type ResizeSession = {
	update( event: PointerEvent ): void;
	finish( cancelled: boolean ): void;
};

// One pointer owns all axes, including capture, cancellation and the busy flag.
export const createResizeGesture = ( store: BrowserStore ) => {
	const [ active, setActive ] = createSignal( false );
	const rightDrag = createRightDragGuard();
	let frame = 0;
	let clearPointerFocus = () => {};
	let gesture: {
		pointerId: number;
		capture: HTMLElement;
		event: PointerEvent;
		sessions: ResizeSession[];
	} | undefined;
	const update = () => {
		frame = 0;
		if ( gesture ) {
			batch(() => {
				for ( const session of gesture!.sessions ) session.update( gesture!.event );
			});
		}
	};
	const finish = ( cancelled: boolean ) => {
		if ( !gesture ) return;
		cancelAnimationFrame( frame );
		frame = 0;
		if ( !cancelled ) update();
		const current = gesture;
		gesture = undefined;
		tracking.stop();
		rightDrag.finish();
		if ( current.capture.hasPointerCapture( current.pointerId ) ) {
			current.capture.releasePointerCapture( current.pointerId );
		}
		batch(() => {
			for ( const session of current.sessions ) session.finish( cancelled );
			setActive( false );
			store.setIsResizing( false );
		});
	};
	const tracking = createPointerTracking({
		pointerId: () => gesture?.pointerId,
		capture: () => gesture?.capture,
		move: ( event ) => {
			event.preventDefault();
			const workspace = store.refs.content?.parentElement;
			if ( workspace && gesture!.capture !== workspace ) {
				gesture!.capture = workspace;
				workspace.setPointerCapture( event.pointerId );
			}
			gesture!.event = event;
			if ( !frame ) frame = requestAnimationFrame( update );
		},
		release: ( event ) => {
			gesture!.event = event;
			finish( false );
		},
		cancel: () => finish( true )
	});
	onCleanup(() => {
		finish( true );
		clearPointerFocus();
	});
	return {
		active,
		begin (
			event: PointerEvent,
			prepare: () => ResizeSession[],
			handle = event.currentTarget as HTMLElement
		) {
			if (
				!event.isPrimary || !isResizeButton( event ) || store
					.isDragging() || store
					.isResizing()
			) return;
			const capture = store.refs.content?.parentElement;
			if ( !capture ) return;
			event.preventDefault();
			clearPointerFocus();
			const focusEvents = new AbortController();
			clearPointerFocus = () => {
				handle.removeAttribute( "data-resize-pointer-focus" );
				focusEvents.abort();
			};
			handle.setAttribute( "data-resize-pointer-focus", "" );
			handle.addEventListener( "keydown", clearPointerFocus, { signal: focusEvents.signal } );
			handle.addEventListener( "blur", clearPointerFocus, { signal: focusEvents.signal } );
			handle.focus({ preventScroll: true });
			store.setMenu( undefined );
			batch(() => {
				gesture = { pointerId: event.pointerId, capture, event, sessions: prepare() };
				if ( gesture.sessions.length === 1 ) gesture.capture = handle;
				setActive( true );
				store.setIsResizing( true );
			});
			rightDrag.start( event );
			tracking.start();
			gesture!.capture.setPointerCapture( event.pointerId );
		}
	};
};
