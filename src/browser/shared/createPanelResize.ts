import type { BrowserStore } from "@browser/createBrowserStore";
import { type ResizeSession, createResizeGesture } from "@browser/shared/createResizeGesture";
import { createEffect, createMemo, createSignal, onCleanup, onMount } from "solid-js";

type PanelResize<T> = {
	side: "left" | "right" | "bottom";
	closeWidth?: number;
	visible: () => boolean;
	setVisible: ( visible: boolean ) => void;
	width: () => number;
	maximum: ( workspace: HTMLElement ) => number;
	apply: ( width: number, maximum: number, snap: boolean ) => void;
	snapshot: () => T;
	restore: ( original: T ) => void;
	prepare?: () => void;
};

export const createPanelResize = <T>(
	store: BrowserStore,
	options: PanelResize<T>
) => {
	const [ maximum, setMaximum ] = createSignal( 640 );
	const [ isResizing, setIsResizing ] = createSignal( false );
	const width = createMemo(() => Math.min( options.width(), maximum() ) );
	const gesture = createResizeGesture( store );
	let boundsFrame = 0;
	const updateMaximum = () => {
		const workspace = store.refs.content?.parentElement;
		if ( workspace ) setMaximum( options.maximum( workspace ) );
	};
	const prepareResize = ( event: PointerEvent ): ResizeSession => {
		updateMaximum();
		options.prepare?.();
		const coordinate = ( event: PointerEvent ) =>
			options.side === "bottom" ? event.clientY : event.clientX;
		const start = coordinate( event );
		const visible = options.visible();
		const original = options.snapshot();
		const initialWidth = visible ? width() : 0;
		const max = maximum();
		const snap = event.button === 0;
		setIsResizing( true );
		return {
			update ( event ) {
				const next = initialWidth
					+ ( coordinate( event ) - start ) * ( options.side === "left" ? 1 : -1 );
				const show = next > ( options.visible() ? options.closeWidth ?? 20 : 32 );
				options.setVisible( show );
				if ( show ) options.apply( next, max, snap );
			},
			finish ( cancelled ) {
				if ( cancelled ) {
					options.restore( original );
					options.setVisible( visible );
				}
				setIsResizing( false );
			}
		};
	};
	const beginResize = ( event: PointerEvent ) =>
		gesture.begin( event, () => [ prepareResize( event ) ]);
	const scheduleMaximum = () => {
		cancelAnimationFrame( boundsFrame );
		boundsFrame = requestAnimationFrame( updateMaximum );
	};
	const observer = new ResizeObserver( scheduleMaximum );
	onMount(() => {
		updateMaximum();
		if ( store.refs.content ) observer.observe( store.refs.content );
	});
	createEffect(() => {
		store.vertical();
		store.compactSidebar();
		store.sidebarWidth();
		store.customizing();
		scheduleMaximum();
	});
	onCleanup(() => {
		cancelAnimationFrame( boundsFrame );
		observer.disconnect();
	});
	return { width, maximum, isResizing, beginResize, prepareResize };
};
