import type { BrowserStore } from "@browser/createBrowserStore";
import { createEffect, onCleanup, onMount } from "solid-js";
import { type ResizeSession, createResizeGesture } from "./createResizeGesture";
import { isResizeButton } from "./rightDragGuard";

type HandleKind = "sidebar" | "customization" | "split" | "bookmarks" | "devtools";
type Handle = { element: HTMLElement; kind: HandleKind; rect: DOMRect };
type Corner = { horizontal: Handle; vertical: Handle };
const selectors: [ HandleKind, string ][] = [
	[ "sidebar", ".sidebar-resizer, .workspace-edge-handle-left:not([hidden])" ],
	[ "customization", ".customization-resizer, .workspace-edge-handle-right:not([hidden])" ],
	[ "split", ".split-divider" ],
	[ "bookmarks", ".bookmarks-bar-divider:not([hidden])" ],
	[ "devtools", ".devtools-edge-handle, .devtools-resizer" ]
];

export const createCornerResize = (
	store: BrowserStore,
	prepare: Record<HandleKind, ( event: PointerEvent, element: HTMLElement ) => ResizeSession>
) => {
	const gesture = createResizeGesture( store );
	let workspace: HTMLElement | undefined;
	let surface: HTMLElement | undefined;
	let corner: Corner | undefined;
	let point: { x: number; y: number } | undefined;
	let frame = 0;
	const findCorner = ( x: number, y: number ): Corner | undefined => {
		if ( !workspace ) return;
		const handles: Handle[] = selectors.flatMap(([ kind, selector ]) =>
			Array.from( workspace!.querySelectorAll<HTMLElement>( selector ) ).flatMap(
				( element ) => {
					const rect = element.getBoundingClientRect();
					if (
						!rect.width || !rect.height || element
								.closest( ".workspace" ) !== workspace
					) return [];
					const distance = Math.hypot(
						Math.max( rect.left - x, 0, x - rect.right ),
						Math.max( rect.top - y, 0, y - rect.bottom )
					);
					return distance <= 12 ? [{ element, kind, rect }] : [];
				}
			)
		);
		const vertical = handles.find(( handle ) =>
			handle.kind !== "bookmarks" && handle.kind !== "devtools"
		);
		const horizontal = handles
			.filter(( handle ) => handle.kind === "bookmarks" || handle.kind === "devtools" )
			.sort(( a, b ) =>
				Math
					.abs( y - ( a.rect.top + a.rect.bottom ) / 2 ) - Math
					.abs( y - ( b.rect.top + b.rect.bottom ) / 2 )
			)[0];
		if ( !vertical || !horizontal ) return;
		const target = workspace.ownerDocument.elementFromPoint( x, y );
		if (
			target?.closest( "button, input, textarea, .popover, .browser-tab" )
			&& !vertical.element.contains( target )
			&& !horizontal.element.contains( target )
		) return;
		return { vertical, horizontal };
	};
	const mark = ( next?: Corner ) => {
		if (
			next?.horizontal.element === corner?.horizontal.element
			&& next?.vertical.element === corner?.vertical.element
		) return;
		corner?.horizontal.element.removeAttribute( "data-corner-hover" );
		corner?.vertical.element.removeAttribute( "data-corner-hover" );
		corner = next;
		if ( next ) {
			next.horizontal.element.setAttribute( "data-corner-hover", "" );
			next.vertical.element.setAttribute( "data-corner-hover", "" );
			workspace!.dataset.cornerResize = ( next
					.vertical
					.kind === "customization" ) === ( next.horizontal.kind === "devtools" )
				? "nwse"
				: "nesw";
		} else if ( workspace ) delete workspace.dataset.cornerResize;
	};
	const refresh = () => {
		frame = 0;
		if ( gesture.active() ) return;
		mark(
			point && !store.isDragging() && !store.isResizing()
				? findCorner( point.x, point.y )
				: undefined
		);
	};
	const move = ( event: PointerEvent ) => {
		point = { x: event.clientX, y: event.clientY };
		if ( !frame && !gesture.active() ) frame = requestAnimationFrame( refresh );
	};
	const leave = () => {
		point = undefined;
		if ( !gesture.active() ) mark();
	};
	const out = ( event: PointerEvent ) => {
		if ( event.relatedTarget instanceof HTMLIFrameElement ) leave();
	};
	const begin = ( event: PointerEvent ) => {
		if (
			!event.isPrimary || !isResizeButton( event ) || store
				.isDragging() || store
				.isResizing()
		) return;
		const next = findCorner( event.clientX, event.clientY );
		if ( !next ) return;
		if ( next.horizontal.kind === "bookmarks" && event.button !== 0 ) return;
		mark( next );
		event.stopPropagation();
		gesture.begin( event, () => [
			prepare[next.vertical.kind]( event, next.vertical.element ),
			prepare[next.horizontal.kind]( event, next.horizontal.element )
		], next.horizontal.element );
	};
	createEffect(() => {
		if ( !gesture.active() ) refresh();
	});
	onMount(() => {
		workspace = store.refs.content?.parentElement ?? undefined;
		surface = workspace?.closest<HTMLElement>( ".browser-shell" ) ?? workspace;
		surface?.addEventListener( "pointermove", move, true );
		surface?.addEventListener( "pointerdown", begin, true );
		surface?.addEventListener( "pointerleave", leave );
		surface?.addEventListener( "pointerout", out );
	});
	onCleanup(() => {
		cancelAnimationFrame( frame );
		mark();
		surface?.removeEventListener( "pointermove", move, true );
		surface?.removeEventListener( "pointerdown", begin, true );
		surface?.removeEventListener( "pointerleave", leave );
		surface?.removeEventListener( "pointerout", out );
	});
	return { isCornerResizing: gesture.active };
};
