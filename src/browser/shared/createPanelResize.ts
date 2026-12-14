import type { BrowserStore } from "@browser/createBrowserStore";
import { createPointerTracking } from "@browser/shared/createPointerTracking";
import { createRightDragGuard, isResizeButton } from "@browser/shared/rightDragGuard";
import { batch, createEffect, createMemo, createSignal, onCleanup, onMount } from "solid-js";

type PanelResize<T> = {
	side: "left" | "right";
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
	const rightDrag = createRightDragGuard();
	let frame = 0;
	let boundsFrame = 0;
	let gesture: {
		pointerId: number;
		element: HTMLElement;
		workspace: HTMLElement;
		startX: number;
		x: number;
		width: number;
		maximum: number;
		visible: boolean;
		original: T;
		snap: boolean;
	} | undefined;
	const updateMaximum = () => {
		const workspace = store.refs.content?.parentElement;
		if ( workspace ) setMaximum( options.maximum( workspace ) );
	};
	const update = () => {
		frame = 0;
		if ( !gesture ) return;
		const next = gesture.width
			+ ( gesture.x - gesture.startX )
				* ( options.side === "left" ? 1 : -1 );
		const visible = next > ( options.visible() ? options.closeWidth ?? 20 : 32 );
		if ( !visible && gesture.element !== gesture.workspace ) {
			gesture.element = gesture.workspace;
			gesture.element.setPointerCapture( gesture.pointerId );
		}
		batch(() => {
			options.setVisible( visible );
			if ( visible ) {
				options.apply(
					next,
					gesture!.maximum,
					gesture!.snap
				);
			}
		});
	};
	const finish = ( cancelled: boolean ) => {
		if ( !gesture ) return;
		cancelAnimationFrame( frame );
		frame = 0;
		if ( cancelled ) {
			batch(() => {
				options.restore( gesture!.original );
				options.setVisible( gesture!.visible );
			});
		} else update();
		const { element, pointerId } = gesture;
		gesture = undefined;
		tracking.stop();
		rightDrag.finish();
		if ( element.hasPointerCapture( pointerId ) ) {
			element.releasePointerCapture( pointerId );
		}
		batch(() => {
			setIsResizing( false );
			store.setIsResizing( false );
		});
	};
	const tracking = createPointerTracking({
		pointerId: () => gesture?.pointerId,
		capture: () => gesture?.element,
		move: ( event ) => {
			event.preventDefault();
			gesture!.x = event.clientX;
			if ( !frame ) frame = requestAnimationFrame( update );
		},
		release: ( event ) => {
			gesture!.x = event.clientX;
			finish( false );
		},
		cancel: () => finish( true )
	});
	const beginResize = ( event: PointerEvent ) => {
		if (
			!event.isPrimary || !isResizeButton( event ) || store
				.isDragging() || store
				.isResizing()
		) return;
		const workspace = store.refs.content?.parentElement;
		if ( !workspace ) return;
		event.preventDefault();
		store.setMenu( undefined );
		updateMaximum();
		options.prepare?.();
		gesture = {
			pointerId: event.pointerId,
			element: options.visible() ? event.currentTarget as HTMLElement : workspace,
			workspace,
			startX: event.clientX,
			x: event.clientX,
			width: options.visible() ? width() : 0,
			maximum: maximum(),
			visible: options.visible(),
			original: options.snapshot(),
			snap: event.button === 0
		};
		rightDrag.start( event );
		batch(() => {
			setIsResizing( true );
			store.setIsResizing( true );
		});
		tracking.start();
		gesture.element.setPointerCapture( event.pointerId );
	};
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
		finish( true );
		cancelAnimationFrame( boundsFrame );
		observer.disconnect();
	});
	return { width, maximum, isResizing, beginResize };
};
