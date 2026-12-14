import { type ResizeSession, createResizeGesture } from "@browser/shared/createResizeGesture";
import { createSignal } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";

export const createBookmarksBar = ( store: BrowserStore ) => {
	const [ isBookmarksBarDragging, setIsBookmarksBarDragging ] = createSignal( false );
	const gesture = createResizeGesture( store );
	let suppressDoubleClickUntil = 0;
	const setVisible = store.setBookmarksBarVisible;
	const toggleBookmarksBar = () => {
		setVisible( !store.toolbar().bookmarksBar );
		store.setMenu( undefined );
	};
	const prepareBookmarksBarDrag = (
		event: PointerEvent,
		element = event.currentTarget as HTMLElement
	): ResizeSession => {
		const startY = event.clientY;
		const original = store.toolbar().bookmarksBar;
		const upper = element.classList.contains( "bookmarks-bar-divider-top" );
		element.classList.add( "is-bookmarks-bar-handle-dragging" );
		setIsBookmarksBarDragging( true );
		return {
			update ( event ) {
				const distance = event.clientY - startY;
				if ( Math.abs( distance ) < 12 ) return;
				suppressDoubleClickUntil = performance.now() + 250;
				setVisible(
					original && upper ? distance < 0 : distance > 0,
					distance > 0 ? "down" : "up"
				);
			},
			finish ( cancelled ) {
				element.classList.remove( "is-bookmarks-bar-handle-dragging" );
				setIsBookmarksBarDragging( false );
				if ( cancelled ) setVisible( original );
			}
		};
	};
	const beginBookmarksBarDrag = ( event: PointerEvent ) => {
		if ( event.button === 0 ) {
			gesture.begin( event, () => [ prepareBookmarksBarDrag( event ) ]);
		}
	};
	const toggleBookmarksBarFromHandle = ( upper: boolean ) => {
		if (
			performance.now() < suppressDoubleClickUntil || isBookmarksBarDragging() || store
				.isDragging() || store
				.isResizing()
		) return;
		setVisible( !store.toolbar().bookmarksBar, upper ? "down" : "up" );
		store.setMenu( undefined );
	};
	return {
		toggleBookmarksBar,
		beginBookmarksBarDrag,
		prepareBookmarksBarDrag,
		toggleBookmarksBarFromHandle,
		isBookmarksBarDragging
	};
};
