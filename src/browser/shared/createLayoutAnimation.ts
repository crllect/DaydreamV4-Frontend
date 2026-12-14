import { uiBody } from "@browser/shared/ui/uiRoot";
import { type Accessor, type Setter, onCleanup, untrack } from "solid-js";
import { prefersReducedMotion, reducedMotionEvent } from "./reducedMotion";

const duration = 220;
const tabLayoutDuration = 300;
const tabEntryDuration = 220;
const tabEntryOffset = 16;
const tabStagger = 24;
const easing = "cubic-bezier(.2,.8,.2,1)";
const panelSelector =
	".page-pane, .sidebar, .tabbar, .toolbar, .toolbar-customization, .bookmarks-bar";
const tabSelector =
	".browser-tab[data-tab-id], .group-label[data-group-id], .sidebar > .new-tab-button, .tabbar > .new-tab-button";
const paddedContainerSelector = ".page-area";
const toolbarContentSelector =
	".toolbar .navigation-controls button, .toolbar > .address-bar, .toolbar > .toolbar-actions";

const visibleTabs = ( shell: HTMLElement ) =>
	Array.from( shell.querySelectorAll<HTMLElement>( tabSelector ) ).flatMap(
		( element ) => {
			const rect = element.getBoundingClientRect();
			const viewport = ( element.closest( ".tab-list, .pinned-tabs" )
				?? element.parentElement! )
				.getBoundingClientRect();

			if (
				!rect.width
				|| !rect.height
				|| rect.right <= viewport.left
				|| rect.left >= viewport.right
				|| rect.bottom <= viewport.top
				|| rect.top >= viewport.bottom
			) return [];

			return [{ element, rect }];
		}
	);

const visiblePanels = ( shell: HTMLElement ) =>
	Array.from( shell.querySelectorAll<HTMLElement>( panelSelector ) ).filter(
		( element ) => element.getBoundingClientRect().width > 0
	);

const panelKey = ( element: HTMLElement ) => element.dataset.paneId ?? element.classList.item( 0 )!;

const gutterProperty = ( element: HTMLElement ) =>
	element.classList.contains( "sidebar" )
		? "--sidebarGutter"
		: element.classList.contains( "toolbar-customization" )
		? "--customizationGutter"
		: undefined;

type Slot = {
	parent: HTMLElement;
	next: Node | null;
	horizontal: boolean;
	atStart: boolean;
	size: number;
	margin: number;
};

const slotOf = ( element: HTMLElement ): Slot | undefined => {
	const parent = element.parentElement;
	if ( !parent ) return;

	const parentStyle = getComputedStyle( parent );
	const style = getComputedStyle( element );
	if (
		!parentStyle.display.endsWith( "flex" )
		|| Number( style.flexGrow ) > 0
	) return;

	const horizontal = parentStyle.flexDirection.startsWith( "row" );
	const rect = element.getBoundingClientRect();
	const bounds = parent.getBoundingClientRect();
	const startMargin = parseFloat(
		horizontal ? style.marginLeft : style.marginTop
	);
	const endMargin = parseFloat(
		horizontal ? style.marginRight : style.marginBottom
	);
	const atStart = horizontal
		? rect.left - bounds.left < bounds.right - rect.right
		: rect.top - bounds.top < bounds.bottom - rect.bottom;

	return {
		parent,
		next: element.nextSibling,
		horizontal,
		atStart,
		size: ( horizontal ? rect.width : rect.height )
			+ startMargin
			+ endMargin,
		margin: atStart ? startMargin : endMargin
	};
};

const marginProperty = ({ horizontal, atStart }: Slot ) =>
	horizontal ? atStart ? "marginLeft" : "marginRight" : atStart ? "marginTop" : "marginBottom";

export const createLayoutAnimation = (
	getShell: () => HTMLElement | undefined,
	busy: () => boolean,
	renderReady: () => boolean
) => {
	const animations = new Set<Animation>();
	const overlays = new Set<HTMLElement>();
	const gutterRestores = new Set<() => void>();
	let generation = 0;
	let disposed = false;
	let pending = false;
	let animatePanes = true;
	let renderFrame = 0;
	let animationDuration = duration;

	const releaseGutters = () => {
		gutterRestores.forEach(( restore ) => restore() );
		gutterRestores.clear();
	};

	const holdGutter = ( element: HTMLElement ) => {
		const gutter = gutterProperty( element );
		if ( !gutter ) return;

		const value = getComputedStyle( element ).getPropertyValue( gutter );
		const styles = [ gutter, "transition" ].map(( name ) => ({
			name,
			value: element.style.getPropertyValue( name ),
			priority: element.style.getPropertyPriority( name )
		}));
		element.style.transition = "none";
		element.style.setProperty( gutter, value );
		gutterRestores.add(() => {
			styles.forEach(({ name, value, priority }) => {
				if ( value ) element.style.setProperty( name, value, priority );
				else element.style.removeProperty( name );
			});
		});
	};

	const removeOverlay = ( element: HTMLElement ) => {
		element.getAnimations({ subtree: true }).forEach(( animation ) => animation.cancel() );
		element.remove();
		overlays.delete( element );
	};

	const cancel = () => {
		generation++;
		animations.forEach(( animation ) => animation.cancel() );
		animations.clear();
		overlays.forEach( removeOverlay );
		releaseGutters();
	};

	const animate = (
		element: HTMLElement,
		frames: Keyframe[],
		options: KeyframeAnimationOptions = {}
	) => {
		const animation = element.animate( frames, {
			duration: animationDuration,
			easing,
			...options
		});
		animations.add( animation );
		animation.finished.then(
			() => animations.delete( animation ),
			() => animations.delete( animation )
		);
		return animation;
	};

	const animateVisibility = ( element: HTMLElement, entering: boolean ) => {
		const fromOpacity = entering ? 0 : 1;
		const toOpacity = entering ? 1 : 0;
		const layers = [ "::before", "::after" ].filter(( pseudoElement ) =>
			getComputedStyle( element, pseudoElement ).content !== "none"
		);
		const filtered = layers.some(( pseudoElement ) =>
			getComputedStyle( element, pseudoElement ).backdropFilter !== "none"
		);

		if ( !filtered ) {
			return animate( element, [
				{ opacity: fromOpacity },
				{ opacity: toOpacity }
			]);
		}

		for ( const child of element.children ) {
			if ( !( child instanceof HTMLElement ) ) continue;
			const opacity = Number( getComputedStyle( child ).opacity );
			animate( child, [
				{ opacity: fromOpacity * opacity },
				{ opacity: toOpacity * opacity }
			]);
		}

		return layers
			.map(( pseudoElement ) =>
				animate( element, [
					{ opacity: fromOpacity },
					{ opacity: toOpacity }
				], { pseudoElement })
			)[0];
	};

	const clipTabbarCorner = ( element: HTMLElement ) => {
		if ( !element.classList.contains( "tabbar" ) ) return;

		const padding = parseFloat( getComputedStyle( element ).paddingLeft );
		const clipPath = `inset(0 0 0 ${padding}px)`;
		animate( element, [{ clipPath }, { clipPath }]);
	};

	const slideIn = (
		element: HTMLElement,
		slot: Slot,
		direction?: "up" | "down"
	) => {
		clipTabbarCorner( element );
		if ( element.classList.contains( "bookmarks-bar" ) ) {
			const margin = parseFloat(
				getComputedStyle( element ).marginBottom
			);
			animate( element, [
				{ marginBottom: `${margin - slot.size}px` },
				{ marginBottom: `${margin}px` }
			]);
			animate( element, [
				{
					opacity: 0,
					transform: `translateY(${direction === "up" ? slot.size : -slot.size}px)`
				},
				{ opacity: 1, transform: "none" }
			]);
			return;
		}
		const property = marginProperty( slot );
		animate( element, [
			{ [property]: `${slot.margin - slot.size}px` },
			{ [property]: `${slot.margin}px` }
		]);
	};

	const slideOut = (
		clone: HTMLElement,
		rect: DOMRect,
		slot: Slot,
		direction?: "up" | "down"
	) => {
		clipTabbarCorner( clone );
		if ( clone.classList.contains( "bookmarks-bar" ) ) {
			animate( clone, [{ opacity: 1 }, { opacity: 0 }], {
				duration: 60,
				fill: "forwards"
			});
		}
		if ( slot.parent.isConnected ) {
			const spacer = document.createElement( "div" );
			spacer.setAttribute( "aria-hidden", "true" );
			Object.assign( spacer.style, {
				flex: `0 0 ${slot.size}px`,
				minWidth: "0",
				minHeight: "0"
			});
			slot.parent.insertBefore(
				spacer,
				slot.next?.parentNode === slot.parent ? slot.next : null
			);
			overlays.add( spacer );
			animate( spacer, [
				{ flexBasis: `${slot.size}px` },
				{ flexBasis: "0px" }
			], { fill: "forwards" })
				.finished
				.then(() => removeOverlay( spacer ), () => {});
		}

		const property = slot.horizontal ? "left" : "top";
		const position = slot.horizontal ? rect.left : rect.top;
		const distance = clone.classList.contains( "bookmarks-bar" )
			? direction === "down" ? slot.size : -slot.size
			: slot.atStart
			? -slot.size
			: slot.size;
		return animate( clone, [
			{ [property]: `${position}px` },
			{ [property]: `${position + distance}px` }
		], { fill: "forwards" });
	};

	const animateResize = (
		element: HTMLElement,
		from: DOMRect,
		padding: string
	) => {
		const slot = slotOf( element );
		const to = element.getBoundingClientRect();
		const currentPadding = getComputedStyle( element ).padding;
		const fromSize = slot?.horizontal ? from.width : from.height;
		const toSize = slot?.horizontal ? to.width : to.height;
		const frames: [ Keyframe, Keyframe ] = [{}, {}];

		if ( slot && fromSize !== toSize ) {
			const minimum = slot.horizontal ? "minWidth" : "minHeight";
			frames[0].flexBasis = `${fromSize}px`;
			frames[1].flexBasis = `${toSize}px`;
			frames[0][minimum] = frames[1][minimum] = "0px";
		}
		if ( padding !== currentPadding ) {
			frames[0].padding = padding;
			frames[1].padding = currentPadding;
		}
		if ( Object.keys( frames[0]).length ) animate( element, frames );
	};

	const staggerTabs = ( shell: HTMLElement ) => {
		const vertical = shell.classList.contains( "vertical-layout" );
		const tabs = visibleTabs( shell ).sort(( a, b ) =>
			vertical
				? a.rect.top - b.rect.top || a.rect.left - b.rect.left
				: a.rect.left - b.rect.left || a.rect.top - b.rect.top
		);
		const staggerDuration = Math.max(
			0,
			animationDuration - tabEntryDuration
		);
		const step = Math.min(
			tabStagger,
			staggerDuration / Math.max( 1, tabs.length - 1 )
		);
		const offset = vertical
			? `translateX(-${tabEntryOffset}px)`
			: `translateY(-${tabEntryOffset}px)`;

		tabs.forEach(({ element }, index ) => {
			animate( element, [
				{ opacity: 0, transform: offset },
				{
					opacity: getComputedStyle( element ).opacity,
					transform: "none"
				}
			], {
				duration: tabEntryDuration,
				delay: index * step,
				fill: "backwards"
			});
		});
	};

	const prepare = ( panes: boolean, bookmarksDirection?: "up" | "down" ) => {
		if ( pending ) {
			animatePanes &&= panes;
			return;
		}
		if ( disposed || busy() || prefersReducedMotion() ) return;
		const shell = getShell();
		if ( !shell ) return;
		animatePanes = panes;

		const before = new Map(
			visiblePanels( shell ).map(( element ) => {
				const clone = element.cloneNode( true ) as HTMLElement;
				const gutter = gutterProperty( element );
				if ( gutter ) {
					clone.style.setProperty(
						gutter,
						getComputedStyle( element ).getPropertyValue( gutter )
					);
					clone.style.transition = "none";
				}
				return [ panelKey( element ), {
					rect: element.getBoundingClientRect(),
					padding: getComputedStyle( element ).padding,
					slot: slotOf( element ),
					clone,
					scroll: Array
						.from( element.querySelectorAll<HTMLElement>(
							".tab-list, .customization-body"
						) )
						.map(( scroller ) => ({
							top: scroller.scrollTop,
							left: scroller.scrollLeft
						}))
				}] as const;
			})
		);
		const tabbarBackground = shell.querySelector( ".tabbar-background" );
		const tabbarHeight = tabbarBackground ? getComputedStyle( tabbarBackground ).height : "0px";
		const shellClass = shell.className;
		const shellStyle = shell.style.cssText;
		const beforePadding = Array.from(
			shell.querySelectorAll<HTMLElement>( paddedContainerSelector ),
			( element ) => ({
				element,
				padding: getComputedStyle( element ).padding
			})
		);
		const beforeControls = Array.from(
			shell.querySelectorAll<HTMLElement>( toolbarContentSelector ),
			( element ) => ({
				element,
				rect: element.getBoundingClientRect()
			})
		);
		const beforeLayoutControls = Array.from(
			shell.querySelectorAll<HTMLElement>( ".toolbar .layout-controls" ),
			( element ) => ({
				element,
				width: element.getBoundingClientRect().width
			})
		);
		pending = true;

		const finish = () => {
			renderFrame = 0;
			if ( disposed ) return;
			if ( !renderReady() ) {
				renderFrame = requestAnimationFrame( finish );
				return;
			}
			pending = false;
			cancel();
			if ( prefersReducedMotion() || busy() ) return;
			const tabLayoutChanged = shellClass.includes( "vertical-layout" )
				!== shell.classList.contains( "vertical-layout" );
			const enteringHorizontal = tabLayoutChanged
				&& !shell.classList.contains( "vertical-layout" );
			animationDuration = tabLayoutChanged ? tabLayoutDuration : duration;
			if ( tabLayoutChanged ) {
				for (
					const [ selector, property ] of [
						[ ".tabbar-background", "height" ],
						[ ".toolbar-background", "top" ]
					] as const
				) {
					const background = shell.querySelector<HTMLElement>(
						selector
					);
					if ( !background ) continue;
					animate( background, [
						{ [property]: tabbarHeight },
						{ [property]: getComputedStyle( background )[property]}
					]);
				}
				shell.querySelector( ".browser-tab.active" )?.scrollIntoView({
					block: "nearest",
					inline: "nearest"
				});
			}
			if ( enteringHorizontal ) {
				for ( const { element, width } of beforeLayoutControls ) {
					if ( !element.isConnected ) continue;
					const destinationWidth = element
						.getBoundingClientRect()
						.width;
					if ( width === destinationWidth ) continue;
					animate( element, [
						{ width: `${width}px` },
						{ width: `${destinationWidth}px` }
					]);
				}
			}

			const animated = ( element: HTMLElement ) =>
				animatePanes || !element.classList.contains( "page-pane" );
			const after = new Map(
				visiblePanels( shell ).filter( animated ).map((
					element
				) => [ panelKey( element ), element ])
			);
			const toolbarBottom = after
				.get( "toolbar" )
				?.getBoundingClientRect()
				.bottom;
			after.forEach( holdGutter );
			const currentGeneration = generation;
			if ( tabLayoutChanged ) staggerTabs( shell );
			const entering = Array
				.from( after )
				.filter(([ key ]) => !before.has( key ) )
				.map(([ , element ]) => ({
					element,
					slot: slotOf( element )
				}));

			for ( const { element, slot } of entering ) {
				if ( slot ) slideIn( element, slot, bookmarksDirection );
				else animateVisibility( element, true );
			}

			for ( const [ key, element ] of after ) {
				const previous = before.get( key );
				if ( previous ) {
					animateResize(
						element,
						previous.rect,
						previous.padding
					);
				}
			}

			for ( const { element, padding } of beforePadding ) {
				const currentPadding = getComputedStyle( element ).padding;
				if ( element.isConnected && padding !== currentPadding ) {
					animate( element, [{ padding }, {
						padding: currentPadding
					}]);
				}
			}

			for ( const [ key, previous ] of before ) {
				if ( after.has( key ) || !animated( previous.clone ) ) continue;
				const overlay = document.createElement( "div" );
				overlay.className = shellClass;
				overlay.style.cssText = shellStyle;
				Object.assign( overlay.style, {
					position: "fixed",
					inset: "0",
					background: "transparent",
					pointerEvents: "none",
					zIndex: "50"
				});
				overlay.inert = true;
				overlay.setAttribute( "aria-hidden", "true" );
				const { clone, rect, slot } = previous;
				Object.assign( clone.style, {
					position: "absolute",
					left: `${rect.left}px`,
					top: `${rect.top}px`,
					width: `${rect.width}px`,
					height: `${rect.height}px`,
					margin: "0",
					minHeight: "0"
				});
				clone.removeAttribute( "id" );
				clone.querySelectorAll( "[id]" ).forEach(( node ) =>
					node.removeAttribute( "id" )
				);
				overlay.append( clone );
				uiBody().append( overlay );
				if ( clone.classList.contains( "sidebar" ) ) {
					Object.assign( overlay.style, {
						top: `${rect.top}px`,
						height: "auto",
						overflow: "clip"
					});
					clone.style.top = "0";
					if ( tabLayoutChanged && toolbarBottom !== undefined ) {
						animate( overlay, [
							{ top: `${rect.top}px` },
							{ top: `${toolbarBottom}px` }
						]);
						animate( clone, [
							{ top: "0px" },
							{ top: `${rect.top - toolbarBottom}px` }
						]);
					}
				}
				clone
					.querySelectorAll<HTMLElement>(
						".tab-list, .customization-body"
					)
					.forEach(( scroller, index ) => {
						scroller.scrollTop = previous.scroll[index].top;
						scroller.scrollLeft = previous.scroll[index].left;
					});
				overlays.add( overlay );
				( slot
					? slideOut( clone, rect, slot, bookmarksDirection )
					: animateVisibility( clone, false ) )
					.finished
					.then(() => removeOverlay( overlay ), () => {});
			}

			for ( const [ key, element ] of after ) {
				const previous = before.get( key );
				if ( !previous ) continue;
				const from = previous.rect;
				const to = element.getBoundingClientRect();
				if ( from.x === to.x && from.y === to.y ) continue;

				animate( element, [
					{
						transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)`
					},
					{ transform: "none" }
				]);
			}

			const previousToolbar = before.get( "toolbar" );
			const toolbar = after.get( "toolbar" );
			if (
				tabLayoutChanged
				&& !enteringHorizontal
				&& previousToolbar
				&& toolbar
			) {
				const toToolbar = toolbar.getBoundingClientRect();
				const deltaX = previousToolbar.rect.x - toToolbar.x;
				const deltaY = previousToolbar.rect.y - toToolbar.y;
				for ( const { element, rect: from } of beforeControls ) {
					if ( !element.isConnected ) continue;
					const to = element.getBoundingClientRect();
					const x = from.x - to.x - deltaX;
					const y = from.y - to.y - deltaY;
					if ( !from.width || !to.width || ( !x && !y ) ) continue;

					const style = getComputedStyle( element );
					if ( !y && Number( style.flexGrow ) > 0 ) {
						const margin = parseFloat( style.marginLeft );
						animate( element, [
							{ marginLeft: `${margin + x}px` },
							{ marginLeft: `${margin}px` }
						]);
						continue;
					}

					animate( element, [
						{ transform: `translate(${x}px, ${y}px)` },
						{ transform: "none" }
					]);
				}
			}
			void Promise
				.allSettled(
					Array.from(
						animations,
						( animation ) => animation.finished
					)
				)
				.then(() => {
					if ( generation === currentGeneration ) releaseGutters();
				});
		};
		queueMicrotask( finish );
	};

	const wrapSetter = <T>(
		read: Accessor<T>,
		write: Setter<T>,
		changed: ( previous: T, next: T ) => boolean = ( previous, next ) => previous !== next,
		{ panes = true }: { panes?: boolean } = {}
	): Setter<T> =>
		(( value: T | (( previous: T ) => T)) =>
			untrack(() => {
				const previous = read();
				const next = typeof value === "function"
					? ( value as ( previous: T ) => T )( previous )
					: value;
				if ( changed( previous, next ) ) prepare( panes );
				return write(() => next );
			}) ) as Setter<T>;

	document.addEventListener( reducedMotionEvent, cancel );
	onCleanup(() => {
		disposed = true;
		cancelAnimationFrame( renderFrame );
		cancel();
		document.removeEventListener( reducedMotionEvent, cancel );
	});

	return {
		wrapSetter,
		prepareBookmarksBar: ( direction?: "up" | "down" ) => prepare( true, direction )
	};
};
