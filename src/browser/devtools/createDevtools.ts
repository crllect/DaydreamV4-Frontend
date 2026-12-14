import type { BrowserStore } from "@browser/createBrowserStore";
import { createPanelResize } from "@browser/shared/createPanelResize";
import { createSignal } from "solid-js";

export const DEVTOOLS_HEIGHTS = { minimum: 120, default: 260, maximum: 640 };

export const createDevtools = ( store: BrowserStore ) => {
	const [ open, setOpen ] = createSignal( false );
	const [ height, setHeight ] = createSignal( DEVTOOLS_HEIGHTS.default );
	const clamp = ( value: number, maximum: number ) =>
		Math.max( DEVTOOLS_HEIGHTS.minimum, Math.min( maximum, value ) );
	const resize = createPanelResize( store, {
		side: "bottom",
		visible: open,
		setVisible: setOpen,
		width: height,
		maximum: ( workspace ) =>
			Math.max(
				DEVTOOLS_HEIGHTS.minimum,
				Math.min( DEVTOOLS_HEIGHTS.maximum, workspace.clientHeight - 160 )
			),
		apply: ( value, maximum, snap ) => {
			const next = clamp( value, maximum );
			const distance = resize.width() === DEVTOOLS_HEIGHTS.default ? 18 : 14;
			const snapped = snap
				&& maximum >= DEVTOOLS_HEIGHTS.default
				&& Math.abs( next - DEVTOOLS_HEIGHTS.default ) <= distance;
			setHeight( snapped ? DEVTOOLS_HEIGHTS.default : next );
		},
		snapshot: height,
		restore: setHeight
	});
	const busy = () => store.isDragging() || store.isResizing();
	const show = () => {
		if ( busy() ) return;
		store.setMenu( undefined );
		setOpen( true );
	};
	const toggle = () => {
		if ( busy() ) return;
		store.setMenu( undefined );
		setOpen(( value ) => !value );
	};
	const resetHeight = () => {
		if ( !busy() ) setHeight( clamp( DEVTOOLS_HEIGHTS.default, resize.maximum() ) );
	};
	const resizeByKeyboard = ( event: KeyboardEvent ) => {
		if ( busy() ) return;
		const step = event.shiftKey ? 32 : 16;
		let next: number;
		switch ( event.key ) {
			case "ArrowUp":
				next = resize.width() + step;
				break;
			case "ArrowDown":
				next = resize.width() - step;
				break;
			case "Home":
				next = DEVTOOLS_HEIGHTS.minimum;
				break;
			case "End":
				next = resize.maximum();
				break;
			case "Enter":
				event.preventDefault();
				resetHeight();
				return;
			default:
				return;
		}
		event.preventDefault();
		setHeight( clamp( next, resize.maximum() ) );
	};
	return {
		open,
		show,
		toggle,
		close: () => setOpen( false ),
		height: resize.width,
		maximum: resize.maximum,
		beginResize: resize.beginResize,
		prepareResize: resize.prepareResize,
		isResizing: resize.isResizing,
		resetHeight,
		resizeByKeyboard
	};
};
