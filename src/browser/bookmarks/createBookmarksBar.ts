import { createPointerTracking } from "@browser/shared/createPointerTracking";
import { createSignal, onCleanup } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";

export const createBookmarksBar = ( store: BrowserStore ) => {
	const [ isBookmarksBarDragging, setIsBookmarksBarDragging ] = createSignal(
		false
	);
	let gesture: {
		pointerId: number;
		element: HTMLElement;
		startY: number;
		original: boolean;
		upper: boolean;
	} | undefined;
	let suppressDoubleClickUntil = 0;
	const setVisible = store.setBookmarksBarVisible;
	const toggleBookmarksBar = () => {
		setVisible( !store.toolbar().bookmarksBar );
		store.setMenu( undefined );
	};
	const update = ( y: number ) => {
		if ( !gesture ) return;
		const distance = y - gesture.startY;
		if ( Math.abs( distance ) < 12 ) return;
		suppressDoubleClickUntil = performance.now() + 250;
		const hidesDown = gesture.original && gesture.upper;
		setVisible(
			hidesDown ? distance < 0 : distance > 0,
			distance > 0 ? "down" : "up"
		);
	};
	const finish = ( cancelled = false ) => {
		const current = gesture;
		if ( !current ) return;
		tracking.stop();
		gesture = undefined;
		if ( current.element.hasPointerCapture( current.pointerId ) ) {
			current.element.releasePointerCapture( current.pointerId );
		}
		current.element.classList.remove( "is-bookmarks-bar-handle-dragging" );
		setIsBookmarksBarDragging( false );
		if ( cancelled ) setVisible( current.original );
	};
	const move = ( event: PointerEvent ) => {
		event.preventDefault();
		update( event.clientY );
	};
	const up = ( event: PointerEvent ) => {
		update( event.clientY );
		finish();
	};
	const tracking = createPointerTracking({
		pointerId: () => gesture?.pointerId,
		capture: () => gesture?.element,
		move,
		release: up,
		cancel: () => finish( true )
	});
	const beginBookmarksBarDrag = ( event: PointerEvent ) => {
		if (
			event.button !== 0 || !event.isPrimary || gesture || store
				.isDragging() || store
				.isResizing()
		) return;
		event.preventDefault();
		store.setMenu( undefined );
		gesture = {
			pointerId: event.pointerId,
			element: event.currentTarget as HTMLElement,
			startY: event.clientY,
			original: store.toolbar().bookmarksBar,
			upper: ( event.currentTarget as HTMLElement ).classList.contains(
				"bookmarks-bar-divider-top"
			)
		};
		gesture.element.classList.add( "is-bookmarks-bar-handle-dragging" );
		setIsBookmarksBarDragging( true );
		tracking.start();
		gesture.element.setPointerCapture( event.pointerId );
	};
	const toggleBookmarksBarFromHandle = ( upper: boolean ) => {
		if (
			performance.now() < suppressDoubleClickUntil || gesture || store
				.isDragging() || store
				.isResizing()
		) return;
		setVisible( !store.toolbar().bookmarksBar, upper ? "down" : "up" );
		store.setMenu( undefined );
	};
	onCleanup(() => finish( true ) );
	return {
		toggleBookmarksBar,
		beginBookmarksBarDrag,
		toggleBookmarksBarFromHandle,
		isBookmarksBarDragging
	};
};
