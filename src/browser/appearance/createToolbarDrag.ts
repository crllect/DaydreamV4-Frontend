import { moveToolbarItem } from "@browser/appearance/toolbarOrdering";
import { createPointerTracking } from "@browser/shared/createPointerTracking";
import { prefersReducedMotion } from "@browser/shared/reducedMotion";
import { uiBody } from "@browser/shared/ui/uiRoot";
import { createSignal, onCleanup } from "solid-js";

const DRAG_THRESHOLD = 4;
const REORDER_DURATION = 180;
const SCROLL_EDGE = 28;
const EASING = "cubic-bezier(.2,.8,.2,1)";

export const createToolbarDrag = <T extends string>(
	getOrder: () => T[],
	commit: ( order: T[] ) => void,
	canMove: ( action: T ) => boolean = () => true
) => {
	const [ preview, setPreview ] = createSignal<T[]>();
	const [ isDragging, setIsDragging ] = createSignal( false );
	let frame = 0;
	let ghost: HTMLElement | undefined;
	let settling: Animation | undefined;
	let clickTimer: ReturnType<typeof setTimeout> | undefined;
	let gesture: {
		action: T;
		pointerId: number;
		source: HTMLElement;
		body: HTMLElement;
		rows: HTMLElement[];
		order: T[];
		movableIds: Set<T>;
		centers: number[];
		rect: DOMRect;
		bodyRect: DOMRect;
		scrollTop: number;
		startY: number;
		pointerY: number;
		index: number;
		started: boolean;
	} | undefined;

	const duration = () => prefersReducedMotion() ? 0 : REORDER_DURATION;

	const animateOrder = ( change: () => void ) => {
		const current = gesture!;
		const before = current.rows.map(( row ) => row.getBoundingClientRect().top );
		current.rows.forEach(( row ) =>
			row.getAnimations().forEach(( animation ) => animation.cancel() )
		);
		change();
		const after = current.rows.map(( row ) => row.getBoundingClientRect().top );
		current.rows.forEach(( row, index ) => {
			const delta = before[index] - after[index];

			if ( delta && row !== current.source ) {
				row.animate(
					{
						transform: [ `translateY(${delta}px)`, "translateY(0)" ]
					},
					{ duration: duration(), easing: EASING }
				);
			}
		});
	};

	const schedule = () => {
		if ( !frame ) frame = requestAnimationFrame( update );
	};

	const update = () => {
		frame = 0;
		const current = gesture;

		if ( !current ) return;

		const delta = current.pointerY - current.startY;

		if ( !current.started ) {
			if ( Math.abs( delta ) < DRAG_THRESHOLD ) return;

			current.started = true;
			setIsDragging( true );
			ghost = current.source.cloneNode( true ) as HTMLElement;
			ghost.removeAttribute( "id" );
			ghost.querySelectorAll( "[id]" ).forEach(( element ) =>
				element.removeAttribute( "id" )
			);
			ghost.classList.add( "customization-drag-ghost" );
			ghost.inert = true;
			ghost.setAttribute( "aria-hidden", "true" );
			Object.assign( ghost.style, {
				left: `${current.rect.left}px`,
				top: `${current.rect.top}px`,
				width: `${current.rect.width}px`,
				height: `${current.rect.height}px`
			});
			uiBody().append( ghost );
			current.source.classList.add( "dragging" );
			current.source.setPointerCapture( current.pointerId );
		}

		const center = current.rect.top + current.rect.height / 2 + delta;
		const scrollDelta = current.body.scrollTop - current.scrollTop;
		const index = current
			.centers
			.filter(
				( value ) => center > value - scrollDelta
			)
			.length;
		const distance = Math.min( 0, current.pointerY - current.bodyRect.top - SCROLL_EDGE )
			+ Math.max(
				0,
				current.pointerY - current.bodyRect.bottom + SCROLL_EDGE
			);
		const scrollTop = current.body.scrollTop;

		if ( index !== current.index ) {
			current.index = index;
			const order = moveToolbarItem(
				current.order,
				current.action,
				index,
				( action ) => current.movableIds.has( action )
			);
			animateOrder(() => setPreview( order ) );
			current.source.setPointerCapture( current.pointerId );
		}

		ghost!.style.transform = `translateY(${delta}px)`;

		if ( distance ) {
			current.body.scrollTop += Math.max(
				-6,
				Math.min( 6, distance / 4 )
			);

			if ( current.body.scrollTop !== scrollTop ) schedule();
		}
	};

	const suppressClick = ( event: MouseEvent ) => {
		event.preventDefault();
		event.stopImmediatePropagation();
	};

	const clearClick = () => {
		clearTimeout( clickTimer );
		document.removeEventListener( "click", suppressClick, true );
	};

	const finish = ( cancelled: boolean ) => {
		const current = gesture;

		if ( !current ) return;
		tracking.stop();

		cancelAnimationFrame( frame );
		frame = 0;

		if ( current.started ) {
			if ( cancelled ) animateOrder(() => setPreview( undefined ) );
			else commit( preview() ?? current.order );

			const target = current.source.getBoundingClientRect();
			settling = ghost!.animate(
				{
					transform: [
						ghost!.style.transform,
						`translateY(${target.top - current.rect.top}px)`
					],
					opacity: [ 1, 0 ]
				},
				{ duration: duration(), easing: EASING, fill: "forwards" }
			);
			settling.onfinish = () => {
				ghost?.remove();
				ghost = undefined;
				settling = undefined;
			};
			document.addEventListener( "click", suppressClick, {
				capture: true,
				once: true
			});
			clickTimer = setTimeout( clearClick, 0 );
		}

		current.source.classList.remove( "dragging" );
		setIsDragging( false );
		setPreview( undefined );
		gesture = undefined;
		current.body.removeEventListener( "scroll", schedule );

		if ( current.source.hasPointerCapture( current.pointerId ) ) {
			current
				.source
				.releasePointerCapture( current.pointerId );
		}
	};

	const pointerMove = ( event: PointerEvent ) => {
		gesture!.pointerY = event.clientY;
		schedule();
	};

	const pointerUp = ( event: PointerEvent ) => {
		gesture!.pointerY = event.clientY;
		cancelAnimationFrame( frame );
		update();
		finish( false );
	};

	const cancel = () => finish( true );

	const tracking = createPointerTracking({
		pointerId: () => gesture?.pointerId,
		capture: () => gesture?.source,
		move: pointerMove,
		release: pointerUp,
		cancel: () => finish( true )
	});
	const start = ( action: T, event: PointerEvent ) => {
		if (
			event.button !== 0
			|| !canMove( action )
			|| gesture
			|| ( event.target as Element ).closest(
				"button, input, .customization-toggle"
			)
		) return;

		settling?.cancel();
		ghost?.remove();
		ghost = undefined;
		clearClick();
		const source = event.currentTarget as HTMLElement;
		const body = source.closest<HTMLElement>(
			".customization-body, [data-customization-scroll]"
		);
		if ( !body ) return;
		const rows = Array.from(
			source.parentElement!.querySelectorAll<HTMLElement>(
				".customization-tool"
			)
		);
		rows.forEach(( row ) =>
			row.getAnimations().forEach(( animation ) => animation.cancel() )
		);
		const rects = rows.map(( row ) => row.getBoundingClientRect() );
		const order = [ ...getOrder() ];
		const movable = order.filter( canMove );
		const movableIds = new Set( movable );
		const index = movable.indexOf( action );
		gesture = {
			action,
			pointerId: event.pointerId,
			source,
			body,
			rows,
			order,
			movableIds,
			centers: rects
				.filter(( _, position ) =>
					order[position] !== action
					&& movableIds.has( order[position])
				)
				.map(( rect ) => rect.top + rect.height / 2 ),
			rect: rects[order.indexOf( action )],
			bodyRect: body.getBoundingClientRect(),
			scrollTop: body.scrollTop,
			startY: event.clientY,
			pointerY: event.clientY,
			index,
			started: false
		};
		tracking.start();
		body.addEventListener( "scroll", schedule );
	};

	onCleanup(() => {
		const rows = gesture?.rows;
		cancel();
		rows?.forEach(( row ) =>
			row.getAnimations().forEach(( animation ) => animation.cancel() )
		);
		settling?.cancel();
		ghost?.remove();
		clearClick();
	});

	return { order: () => preview() ?? getOrder(), start, isDragging };
};
