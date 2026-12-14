export const observePopupPosition = (
	update: () => void,
	elements: readonly HTMLElement[]
) => {
	const view = elements[0].ownerDocument.defaultView!;
	const observer = new ResizeObserver( update );
	for ( const element of elements ) observer.observe( element );
	view.addEventListener( "resize", update );
	view.addEventListener( "scroll", update, true );
	update();
	return () => {
		observer.disconnect();
		view.removeEventListener( "resize", update );
		view.removeEventListener( "scroll", update, true );
	};
};
