import { createPointerTracking } from "@browser/shared/createPointerTracking";
import { uiBody, uiRoot } from "@browser/shared/ui/uiRoot";
import { type Accessor, batch, createSignal, onCleanup } from "solid-js";
import { prefersReducedMotion, reducedMotionEvent } from "../shared/reducedMotion";
import type { BookmarkLibrary } from "./bookmarkLibrary";
import { type BookmarkDrop, type BookmarkEntry, applyBookmarkDrop, folderDescendants } from "./bookmarkTree";

const easing = "cubic-bezier(.2,.8,.2,1)";
const selector = "[data-bookmark-kind][data-bookmark-id]";
type Target = {
	element: HTMLElement;
	rect: DOMRect;
	entry: BookmarkDrop["entry"];
	bar: boolean;
};

export const createBookmarkDrag = ( options: {
	root: () => HTMLElement;
	library: Accessor<BookmarkLibrary>;
	commit: ( library: BookmarkLibrary ) => void;
	expand?: ( id: string ) => void;
}) => {
	const [ preview, setPreview ] = createSignal<BookmarkLibrary>();
	const [ source, setSource ] = createSignal<BookmarkEntry>();
	const [ target, setTarget ] = createSignal<BookmarkDrop>();
	const animations = new Set<Animation>();
	let gesture: {
		entry: BookmarkEntry;
		original: BookmarkLibrary;
		element: HTMLElement;
		capture: HTMLElement;
		rect: DOMRect;
		pointerId: number;
		startX: number;
		startY: number;
		x: number;
		y: number;
		started: boolean;
		descendants: Set<string>;
	} | undefined;
	let targets: Target[] = [];
	let ghost: HTMLElement | undefined;
	let frame = 0;
	let hoverTimer: ReturnType<typeof setTimeout> | undefined;
	let clickTimer: ReturnType<typeof setTimeout> | undefined;
	const model = () => preview() ?? options.library();
	const duration = () => prefersReducedMotion() ? 0 : 180;
	const keyOf = ( element: HTMLElement ) =>
		`${element.dataset.bookmarkSurface}:${element.dataset.bookmarkKind}:${element.dataset.bookmarkId}`;
	const isSource = ( entry: BookmarkEntry ) =>
		source()?.kind === entry.kind && source()?.id === entry.id
		|| source()?.kind === "folder" && ( entry
					.kind === "folder"
				? gesture?.descendants.has( entry.id )
				: gesture?.descendants.has(
					model()
						.items
						.find(( item ) => item.id === entry.id )
						?.folderId ?? ""
				) );
	const cacheTargets = () => {
		targets = Array
			.from( options.root().querySelectorAll<HTMLElement>( selector ) )
			.flatMap(( element ) => {
				const rect = element.getBoundingClientRect();
				if ( !rect.width || !rect.height ) return [];
				const scroller = element.closest<HTMLElement>(
					"[data-bookmark-scroll]"
				);
				const bounds = scroller?.getBoundingClientRect();
				if (
					bounds && ( rect.bottom <= bounds.top || rect
								.top >= bounds.bottom || rect
								.right <= bounds.left || rect
								.left >= bounds.right )
				) return [];
				return [{
					element,
					rect,
					entry: {
						kind: element
							.dataset
							.bookmarkKind as BookmarkDrop["entry"]["kind"],
						id: element.dataset.bookmarkId!
					},
					bar: element.dataset.bookmarkAxis === "horizontal"
				}];
			});
	};
	const animatePreview = ( value?: BookmarkLibrary ) => {
		if ( preview() === value ) return;
		const root = options.root();
		const before = new Map(
			Array.from(
				root.querySelectorAll<HTMLElement>( selector ),
				(
					element
				) => [ keyOf( element ), element.getBoundingClientRect() ]
			)
		);
		animations.forEach(( animation ) => animation.cancel() );
		animations.clear();
		setPreview( value );
		cacheTargets();
		for ( const current of targets ) {
			if ( current.entry.kind === "root" || isSource( current.entry ) ) {
				continue;
			}
			const previous = before.get( keyOf( current.element ) );
			if ( !previous ) continue;
			const x = previous.x - current.rect.x;
			const y = previous.y - current.rect.y;
			if ( !x && !y || !duration() ) continue;
			const animation = current.element.animate([{
				transform: `translate(${x}px, ${y}px)`
			}, { transform: "none" }], { duration: duration(), easing });
			animations.add( animation );
			void animation.finished.then(
				() => animations.delete( animation ),
				() => animations.delete( animation )
			);
		}
	};
	const sameDrop = ( a?: BookmarkDrop, b?: BookmarkDrop ) =>
		a?.entry.kind === b?.entry.kind
		&& a?.entry.id === b?.entry.id
		&& a?.position === b?.position
		&& a?.bar === b?.bar
		&& a?.preserveParent === b?.preserveParent;
	const suppressClick = ( event: MouseEvent ) => {
		event.preventDefault();
		event.stopImmediatePropagation();
	};
	const clearClick = () => {
		clearTimeout( clickTimer );
		document.removeEventListener( "click", suppressClick, true );
	};
	const removeGhost = () => {
		ghost?.getAnimations().forEach(( animation ) => animation.cancel() );
		ghost?.remove();
		ghost = undefined;
	};
	const schedule = () => {
		if ( !frame ) frame = requestAnimationFrame( update );
	};
	const findDrop = (): BookmarkDrop | undefined => {
		const current = gesture!;
		const hit = targets
			.filter(({ rect }) =>
				current.x >= rect.left && current.x <= rect.right && current
						.y >= rect.top && current
						.y <= rect.bottom
			)
			.toSorted(( a, b ) => a.rect.width * a.rect.height - b.rect.width * b.rect.height )[0];
		if ( !hit ) return;
		if (
			hit.entry.kind === current.entry.kind
			&& hit.entry.id === current.entry.id
		) return target();
		if (
			hit.entry.kind === "folder"
			&& current.entry.kind === "folder"
			&& current.descendants.has( hit.entry.id )
		) return;
		if (
			hit.entry.kind === "item" && current.entry.kind === "folder" && !hit
				.bar
		) return;
		if ( hit.entry.kind === "root" ) {
			if (
				current.entry.kind === "folder" && hit.entry.id === "shortcuts"
			) return;
			return { entry: hit.entry, position: "inside", bar: hit.bar };
		}
		const fraction = hit.bar || hit.element.dataset.bookmarkAxis === "grid"
			? ( current.x - hit.rect.left ) / hit.rect.width
			: ( current.y - hit.rect.top ) / hit.rect.height;
		const position = hit.entry.kind === "folder"
				&& ( current.entry.kind === "item" && !hit.bar
					|| fraction > .27 && fraction < .73 )
			? "inside"
			: fraction < .5
			? "before"
			: "after";
		return {
			entry: hit.entry,
			position,
			bar: hit.bar,
			preserveParent: hit.element.hasAttribute(
				"data-bookmark-preserve-parent"
			)
		};
	};
	const update = () => {
		frame = 0;
		const current = gesture;
		if ( !current ) return;
		const dx = current.x - current.startX;
		const dy = current.y - current.startY;
		if ( !current.started ) {
			if ( Math.hypot( dx, dy ) < 4 ) return;
			current.started = true;
			removeGhost();
			ghost = current.element.cloneNode( true ) as HTMLElement;
			ghost.removeAttribute( "id" );
			ghost.querySelectorAll( "[id]" ).forEach(( element ) =>
				element.removeAttribute( "id" )
			);
			ghost.classList.add( "bookmark-drag-ghost" );
			ghost.inert = true;
			ghost.setAttribute( "aria-hidden", "true" );
			Object.assign( ghost.style, {
				position: "fixed",
				left: `${current.rect.left}px`,
				top: `${current.rect.top}px`,
				width: `${current.rect.width}px`,
				height: `${current.rect.height}px`,
				margin: "0",
				zIndex: "1000",
				pointerEvents: "none"
			});
			ghost.setAttribute( "popover", "manual" );
			uiBody().append( ghost );
			ghost.showPopover();
			setSource( current.entry );
			current.capture.setPointerCapture( current.pointerId );
			cacheTargets();
		}
		ghost!.style.transform = `translate(${dx}px, ${dy}px)`;
		const drop = findDrop();
		if ( !sameDrop( target(), drop ) ) {
			clearTimeout( hoverTimer );
			setTarget( drop );
			if ( drop?.position === "inside" && drop.entry.kind === "folder" ) {
				hoverTimer = setTimeout(() => {
					if ( gesture !== current ) return;
					options.expand?.( drop.entry.id );
					animatePreview(
						applyBookmarkDrop(
							current.original,
							current.entry,
							drop
						)
					);
					cacheTargets();
				}, 400 );
			} else {animatePreview(
					drop
						? applyBookmarkDrop(
							current.original,
							current.entry,
							drop
						)
						: undefined
				);}
		}
		const hit = uiRoot().elementFromPoint( current.x, current.y )?.closest<HTMLElement>(
			"[data-bookmark-scroll]"
		);
		if ( hit && options.root().contains( hit ) ) {
			const horizontal = hit.dataset.bookmarkScroll === "horizontal";
			const rect = hit.getBoundingClientRect();
			const point = horizontal ? current.x : current.y;
			const start = horizontal ? rect.left : rect.top;
			const end = horizontal ? rect.right : rect.bottom;
			const delta = Math.min( 0, point - start - 28 )
				+ Math.max( 0, point - end + 28 );
			if ( delta ) {
				const previous = horizontal ? hit.scrollLeft : hit.scrollTop;
				const step = Math.max( -8, Math.min( 8, delta / 4 ) );
				if ( horizontal ) hit.scrollLeft += step;
				else hit.scrollTop += step;
				if (
					previous !== ( horizontal ? hit.scrollLeft : hit.scrollTop )
				) {
					cacheTargets();
					schedule();
				}
			}
		}
	};
	const finish = ( cancelled: boolean ) => {
		const current = gesture;
		if ( !current ) return;
		tracking.stop();
		cancelAnimationFrame( frame );
		frame = 0;
		clearTimeout( hoverTimer );
		window.removeEventListener( "scroll", scroll, true );
		if ( current.started ) {
			const drop = target();
			const result = !cancelled && drop
				? applyBookmarkDrop( options.library(), current.entry, drop )
				: undefined;
			batch(() => {
				if ( result ) options.commit( result );
				setPreview( undefined );
				setTarget( undefined );
				setSource( undefined );
			});
			const destination = Array
				.from(
					options.root().querySelectorAll<HTMLElement>( selector )
				)
				.find(( element ) =>
					element.dataset.bookmarkKind === current.entry.kind
					&& element.dataset.bookmarkId === current.entry.id
					&& element.dataset.bookmarkSurface === current
							.element
							.dataset
							.bookmarkSurface
				);
			const to = destination?.getBoundingClientRect();
			const copy = ghost;
			ghost = undefined;
			if ( copy && to?.width && duration() ) {
				const animation = copy.animate([{
					transform: copy.style.transform,
					opacity: 1
				}, {
					transform: `translate(${to.left - current.rect.left}px, ${
						to.top - current.rect.top
					}px)`,
					opacity: 0
				}], { duration: duration(), easing, fill: "forwards" });
				animations.add( animation );
				void animation.finished.then(() => {
					copy.remove();
					animations.delete( animation );
				}, () => copy.remove() );
			} else copy?.remove();
			clearClick();
			document.addEventListener( "click", suppressClick, {
				capture: true,
				once: true
			});
			clickTimer = setTimeout( clearClick, 0 );
		}
		gesture = undefined;
		if ( current.capture.hasPointerCapture( current.pointerId ) ) {
			current
				.capture
				.releasePointerCapture( current.pointerId );
		}
	};
	const move = ( event: PointerEvent ) => {
		gesture!.x = event.clientX;
		gesture!.y = event.clientY;
		schedule();
	};
	const up = ( event: PointerEvent ) => {
		gesture!.x = event.clientX;
		gesture!.y = event.clientY;
		cancelAnimationFrame( frame );
		update();
		finish( false );
	};
	const cancel = () => finish( true );

	const tracking = createPointerTracking({
		pointerId: () => gesture?.pointerId,
		capture: () => gesture?.capture,
		move,
		release: up,
		cancel: () => finish( true )
	});
	const scroll = () => {
		if ( gesture?.started ) {
			cacheTargets();
			schedule();
		}
	};
	const motionChanged = () => {
		if ( prefersReducedMotion() ) {
			cancel();
			animations.forEach(( animation ) => animation.cancel() );
			animations.clear();
			removeGhost();
		}
	};
	document.addEventListener( reducedMotionEvent, motionChanged );
	onCleanup(() => {
		cancel();
		animations.forEach(( animation ) => animation.cancel() );
		animations.clear();
		removeGhost();
		clearClick();
		document.removeEventListener( reducedMotionEvent, motionChanged );
	});
	return {
		model,
		source,
		target,
		isSource,
		start: ( entry: BookmarkEntry, event: PointerEvent ) => {
			if (
				event.button !== 0 || gesture || ( event
					.target as Element )
					.closest(
						"input,select,textarea,.icon-button,[data-drag-ignore]"
					)
			) return;
			event.preventDefault();
			clearClick();
			const element = event.currentTarget as HTMLElement;
			gesture = {
				entry,
				original: options.library(),
				element,
				capture: options.root(),
				rect: element.getBoundingClientRect(),
				pointerId: event.pointerId,
				startX: event.clientX,
				startY: event.clientY,
				x: event.clientX,
				y: event.clientY,
				started: false,
				descendants: entry.kind === "folder"
					? folderDescendants( options.library().folders, entry.id )
					: new Set()
			};
			tracking.start();
			window.addEventListener( "scroll", scroll, true );
		},
		dropClass: (
			entry: BookmarkDrop["entry"],
			position: BookmarkDrop["position"]
		) => target()?.entry.kind === entry.kind
			&& target()?.entry.id === entry.id
			&& target()?.position === position
	};
};
