import { onCleanup } from "solid-js";

const RELEASE_DELAY = 250;

export const isResizeButton = ( event: PointerEvent ) => event.button === 0 || event.button === 2;

export const createRightDragGuard = () => {
	let active = false;
	let releasedAt = -Infinity;

	const contextMenu = ( event: MouseEvent ) => {
		if ( !active && performance.now() - releasedAt > RELEASE_DELAY ) return;

		event.preventDefault();
		event.stopPropagation();
	};

	window.addEventListener( "contextmenu", contextMenu, true );
	onCleanup(() => window.removeEventListener( "contextmenu", contextMenu, true ) );

	return {
		start: ( event: PointerEvent ) => {
			active = event.button === 2;
		},
		finish: () => {
			if ( !active ) return;

			active = false;
			releasedAt = performance.now();
		}
	};
};
