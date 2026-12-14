import type { Drag, Gesture, Resize } from "@browser/browserTypes";
import { createPointerTracking } from "@browser/shared/createPointerTracking";
import type { ResizeSession } from "@browser/shared/createResizeGesture";
import { uiBody } from "@browser/shared/ui/uiRoot";
import { batch, onCleanup } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";
import { createRightDragGuard, isResizeButton } from "../shared/rightDragGuard";
import type { AnimateLayout } from "./createTabAnimation";
import { type TabDropTarget, type TabDropZone, closestSlot, getDragBlocks, getDragSection, getTabDropTarget, getTabDropZone, getTabDropZoneBounds } from "./model/tabDragging";
import { moveTabsToGroup, reorderGroup } from "./model/tabGroups";
import { reorderTabs } from "./model/tabOrdering";
import { getMovingIds } from "./model/tabSelection";
import { type BrowserTab } from "./model/tabTypes";

const DRAG_THRESHOLD = 5;
const DROP_DURATION = 170;
const GROUP_HOVER_DELAY = 1500;
const SCROLL_EDGE = 44;
const MAX_SCROLL_SPEED = 12;
const SCROLL_GAIN = 0.22;
const CLICK_SUPPRESS_DELAY = 250;
const MIN_PANE_WIDTH = 160;
const SPLIT_SNAP_DISTANCE = 16;

const resizeRatio = ( offset: number, width: number, snap: boolean ) => {
	const min = Math.max( 0.2, Math.min( 0.4, MIN_PANE_WIDTH / width ) );
	return snap && Math.abs( offset - width / 2 ) <= SPLIT_SNAP_DISTANCE
		? 0.5
		: Math.max( min, Math.min( 1 - min, offset / width ) );
};

const extent = ( rects: DOMRect[], vertical: boolean ) => {
	const starts = rects.map(( rect ) => ( vertical ? rect.top : rect.left ));
	const ends = rects.map((
		rect
	) => ( vertical ? rect.bottom : rect.right ));

	return ( Math.min( ...starts ) + Math.max( ...ends ) ) / 2;
};

export const createTabDragging = (
	store: BrowserStore,
	animateLayout: AnimateLayout,
	releaseCloseAnchor: () => void
) => {
	const {
		tabs,
		setTabs,
		groups,
		setActiveId,
		vertical,
		split,
		setSplit,
		setSplits,
		splitForTab,
		drag,
		setDrag,
		hoveredGroupId,
		setHoveredGroupId,
		setDragOverGroupIds,
		dragExpandedGroupIds,
		setDragExpandedGroupIds,
		setMenu,
		selectedIds,
		setSelectedIds,
		dropTarget,
		setDropTarget,
		tabStripLayout,
		tabElements,
		groupElements,
		splits,
		railTabs,
		tabIndex,
		isTabHidden,
		visibleTabs,
		headersFor,
		isDragging,
		isResizing,
		setIsResizing,
		draggingBlocks,
		draggingSection,
		pruneGroups,
		expandGroups,
		actionIds,
		refs
	} = store;
	let gesture: Gesture | undefined;
	let resize: Resize | undefined;
	let scrollFrame = 0;
	let resizeFrame = 0;
	let dropTimer: ReturnType<typeof setTimeout> | undefined;
	const rightDrag = createRightDragGuard();
	let groupHoverTimer: ReturnType<typeof setTimeout> | undefined;
	let pendingCollapsedTarget: TabDropTarget | undefined;
	let dropZoneLayout: ReturnType<typeof tabStripLayout> | undefined;
	let dropZones: TabDropZone[] = [];
	let dropPosition: number | undefined;
	let dragGeometryLayout: ReturnType<typeof tabStripLayout> | undefined;
	let dragGeometry: { rect: DOMRect; companions: Drag["companions"]} | undefined;
	const dragResizeObserver = new ResizeObserver(() => {
		dragGeometryLayout = undefined;
		dropZoneLayout = undefined;

		if ( gesture?.started ) gesture.dirty = true;
	});

	const listScroll = () => vertical() ? refs.tabList!.scrollTop : refs.tabList!.scrollLeft;

	const dragCenter = ( g: Gesture ) => ( vertical() ? g.pointerY : g.pointerX ) + g.centerOffset;

	const readDragGeometry = ( g: Gesture ) => {
		const layout = tabStripLayout();
		if ( dragGeometry && dragGeometryLayout === layout ) {
			return dragGeometry;
		}

		const element = g.groupId ? groupElements.get( g.groupId ) : tabElements.get( g.id );
		const measured = element?.getBoundingClientRect();
		const rect = measured?.width ? measured : dragGeometry?.rect ?? g.rect;
		const companions: Drag["companions"] = [];

		if ( !g.groupId ) {
			const listStyle = getComputedStyle( refs.tabList! );
			const gap = parseFloat(
				vertical() ? listStyle.rowGap : listStyle.columnGap
			) || 0;
			const previousSizes = new Map(
				drag()?.companions.map((
					companion
				) => [ companion.tab.id, companion ])
			);
			let offset = 0;
			let primaryOffset = 0;
			for ( const id of g.ids ) {
				const memberRect = id === g.id
					? rect
					: tabElements.get( id )?.getBoundingClientRect();
				const previous = previousSizes.get( id );
				const width = memberRect?.width
					|| previous?.width
					|| rect.width;
				const height = memberRect?.height
					|| previous?.height
					|| rect.height;
				if ( id === g.id ) primaryOffset = offset;
				else {
					companions.push({
						tab: tabIndex().byId.get( id )!,
						offsetX: vertical() ? 0 : offset,
						offsetY: vertical() ? offset : 0,
						width,
						height
					});
				}
				offset += ( vertical() ? height : width ) + gap;
			}
			for ( const companion of companions ) {
				if ( vertical() ) companion.offsetY -= primaryOffset;
				else companion.offsetX -= primaryOffset;
			}
			const previousCenterOffset = g.centerOffset;
			g.selectionSize = offset - gap;
			g.centerOffset = g.selectionSize / 2
				- primaryOffset
				- ( vertical() ? g.offsetY : g.offsetX );
			if ( dropPosition !== undefined ) {
				dropPosition += g.centerOffset - previousCenterOffset;
			}
		}

		dragGeometryLayout = layout;
		dragGeometry = { rect, companions };
		return dragGeometry;
	};

	const readDropZones = () => {
		const layout = tabStripLayout();

		if ( dropZoneLayout === layout ) return dropZones;

		dropZoneLayout = layout;
		dropZones = [];
		const isSplitPair = ( first: string, second: string ) =>
			splitForTab( first )?.left === second
			|| splitForTab( first )?.right === second;
		const recoverable = new Set(
			layout.retainedGroups.map(( preview ) => preview.group.id )
		);

		for ( const child of refs.tabList!.children ) {
			const element = child as HTMLElement;
			const { tabId: id, groupId, emptyGroupId } = element.dataset;
			const group = groupId ?? emptyGroupId;

			if ( !id && !group ) continue;

			const size = vertical() ? element.offsetHeight : element.offsetWidth;

			if ( !size ) continue;

			const start = vertical() ? element.offsetTop : element.offsetLeft;
			const tab = id ? layout.index.byId.get( id ) : undefined;
			const membership = group ?? tab?.groupId;
			const previous = dropZones.at( -1 );

			if (
				id
				&& previous?.id
				&& !previous.endId
				&& previous.groupId === membership
				&& isSplitPair( previous.id, id )
			) {
				previous.endId = id;
				previous.end = start + size;
				continue;
			}

			dropZones.push({
				id,
				groupId: membership,
				pinned: Boolean( tab?.pinned ),
				recoverable: recoverable.has( membership ?? "" ),
				collapsed: Boolean(
					layout.index.groupsById.get( membership ?? "" )?.collapsed
				),
				start,
				end: start + size
			});
		}

		return dropZones;
	};

	const emptyGroupElements = () => {
		const elements: HTMLElement[] = [];
		const previews = tabStripLayout().emptyGroups;

		if ( !previews.length ) return elements;

		for ( const preview of previews ) {
			const element = groupElements.get( preview.group.id );

			if ( element ) elements.push( element );
		}

		for ( const child of refs.tabList!.children ) {
			if (( child as HTMLElement ).dataset.emptyGroupId ) {
				elements.push( child as HTMLElement );
			}
		}

		return elements;
	};

	const blockElements = (
		block: BrowserTab[],
		emptyGroups = emptyGroupElements()
	) => {
		const elements = new Set<HTMLElement>();

		for ( const tab of block ) {
			for ( const group of headersFor( tab ) ) {
				const element = groupElements.get( group.id );

				if ( element ) elements.add( element );
			}

			const element = tabElements.get( tab.id );

			if ( element && !isTabHidden( tab ) ) elements.add( element );
		}

		for ( const element of emptyGroups ) elements.add( element );

		return [ ...elements ];
	};

	const resetGroupHover = () => {
		clearTimeout( groupHoverTimer );
		groupHoverTimer = undefined;
		setHoveredGroupId( undefined );
		pendingCollapsedTarget = undefined;
	};

	const hoverGroup = ( groupId: string, destination?: TabDropTarget ) => {
		pendingCollapsedTarget = destination;

		if ( hoveredGroupId() === groupId ) return;

		clearTimeout( groupHoverTimer );
		setHoveredGroupId( groupId );
		const g = gesture;
		groupHoverTimer = setTimeout(() => {
			groupHoverTimer = undefined;

			if ( !g?.started || gesture !== g ) return;

			updateDrag();

			if ( hoveredGroupId() !== groupId ) return;

			const destination = pendingCollapsedTarget ?? {
				groupId,
				beforeId: railTabs()
					.find(( tab ) => tab.groupId === groupId && !g.ids.includes( tab.id ) )
					?.id
			};
			resetGroupHover();
			animateLayout(
				blockElements( railTabs() ),
				() =>
					batch(() => {
						setDropTarget( destination );
						setDragExpandedGroupIds(( current ) =>
							new Set([ ...current, groupId ])
						);
					})
			);
			dropPosition = undefined;
			updateDrag();
		}, GROUP_HOVER_DELAY );
	};

	const animatedReorder = ( from: number, to: number ) => {
		const source = tabs()[from];
		const target = tabs()[to];

		if ( from === to || !source || !target ) return;

		const rail = railTabs();
		const sourceIndex = rail.findIndex(( tab ) => tab.id === source.id );
		const targetIndex = rail.findIndex(( tab ) => tab.id === target.id );
		const affected = rail.slice(
			Math.min( sourceIndex, targetIndex ),
			Math.max( sourceIndex, targetIndex ) + 1
		);
		const ids = gesture?.ids
			?? getMovingIds(
				rail,
				new Set( actionIds( source.id ) ),
				splits()
			);
		const moving = new Set( ids );
		const next = reorderTabs( tabs(), ids, target.id, splits() );

		if ( next === tabs() ) return;

		animateLayout(
			blockElements([
				...affected,
				...rail.filter(
					( tab ) =>
						moving.has( tab.id )
						|| Boolean(
							target.groupId
								&& source.groupId !== target.groupId
								&& tab.groupId === target.groupId
						)
				)
			]),
			() => setTabs( next )
		);
	};

	const animatedGroupReorder = ( targetId: string ) => {
		const blocks = draggingBlocks();
		const from = blocks.findIndex(( block ) =>
			block.some(( tab ) => tab.groupId === gesture?.groupId )
		);
		const to = blocks.findIndex(( block ) => block.some(( tab ) => tab.id === targetId ) );

		if ( from < 0 || to < 0 || from === to ) return;

		const affected = blocks
			.slice( Math.min( from, to ), Math.max( from, to ) + 1 )
			.flat();
		animateLayout(
			blockElements( affected ),
			() =>
				setTabs(( current ) =>
					reorderGroup(
						current,
						groups(),
						gesture!.groupId!,
						targetId,
						splits()
					)
				)
		);
	};

	const beginGesture = (
		event: PointerEvent,
		tab: BrowserTab,
		groupId?: string
	) => {
		const target = event.target as HTMLElement;
		const selected = getMovingIds(
			railTabs(),
			selectedIds(),
			splits()
		)
			.includes( tab.id );

		if (
			event.button !== 0
			|| drag()
			|| isResizing()
			|| ( event.shiftKey && ( groupId || !selected ))
			|| target.closest( groupId ? ".group-actions" : "button" )
		) {
			return;
		}

		releaseCloseAnchor();
		setMenu( undefined );

		if ( !groupId && !selected ) {
			setSelectedIds( new Set([ tab.id ]) );
		}

		const source = event.currentTarget as HTMLElement;
		const rect = source.getBoundingClientRect();
		const element = groupId ? refs.tabList! : source;
		gesture = {
			id: tab.id,
			ids: groupId ? [] : getMovingIds( railTabs(), selectedIds(), splits() ),
			groupId,
			centerOffset: 0,
			selectionSize: vertical() ? rect.height : rect.width,
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			pointerX: event.clientX,
			pointerY: event.clientY,
			offsetX: event.clientX - rect.left,
			offsetY: event.clientY - rect.top,
			rect,
			original: [ ...tabs() ],
			originalSplits: splits(),
			centers: [],
			dirty: true,
			initialScroll: listScroll(),
			started: false,
			element
		};

		if ( !groupId ) element.setPointerCapture( event.pointerId );

		tracking.start();
	};

	const updateDrag = () => {
		const g = gesture;

		if ( !g?.started || !refs.tabList ) return;

		g.dirty = false;
		const geometry = readDragGeometry( g );
		const list = refs.tabList;
		const bounds = list.getBoundingClientRect();
		const position = dragCenter( g )
			- ( vertical() ? bounds.top : bounds.left )
			+ listScroll();
		const x = vertical() ? geometry.rect.left : g.pointerX - g.offsetX;
		const y = vertical() ? g.pointerY - g.offsetY : geometry.rect.top;
		setDrag(( current ) => {
			if ( !current ) return current;

			const moved = current.x !== x || current.y !== y;
			const resized = current.width !== geometry.rect.width
				|| current.height !== geometry.rect.height;
			if (
				!moved && !resized && current
						.companions === geometry.companions
			) {
				return current;
			}

			return {
				...current,
				x,
				y,
				width: geometry.rect.width,
				height: geometry.rect.height,
				companions: geometry.companions
			};
		});
		const scrollDelta = listScroll() - g.initialScroll;
		const center = dragCenter( g ) + scrollDelta;

		if ( g.groupId ) {
			const target = closestSlot( g.centers, center );
			animatedGroupReorder( draggingBlocks()[target]?.[0]?.id ?? "" );

			return;
		}

		if ( !g.ids.some(( id ) => tabIndex().byId.get( id )?.pinned ) ) {
			if ( dropPosition === position ) return;

			const previousPosition = dropPosition
				?? ( vertical() ? g.startY - bounds.top : g.startX - bounds.left )
					+ g.centerOffset
					+ g.initialScroll;
			dropPosition = position;
			const zones = readDropZones();
			const previous = dropTarget();

			const destination = getTabDropTarget(
				zones,
				position,
				railTabs(),
				g.ids,
				previous,
				{
					start: position - g.selectionSize / 2,
					end: position + g.selectionSize / 2,
					direction: Math.sign( position - previousPosition ),
					vertical: vertical()
				}
			);
			setDragOverGroupIds(
				new Set(
					zones
						.filter(( target ) =>
							target.recoverable
							&& destination?.groupId === target.groupId
							&& position >= target.start
							&& position <= target.end
						)
						.map(( target ) => target.groupId! )
				)
			);

			const zone = getTabDropZone( zones, position );
			const zoneBounds = zone && getTabDropZoneBounds( zone );
			const group = tabStripLayout().index.groupsById.get(
				zone?.groupId ?? ""
			);
			const hoverDestination = group?.collapsed
				? getTabDropTarget(
					zones,
					position,
					railTabs(),
					g.ids,
					previous
				)
				: undefined;

			if (
				group?.collapsed
				&& hoverDestination?.groupId === group.id
				&& zoneBounds
				&& position >= zoneBounds.start
				&& position <= zoneBounds.end
			) {
				hoverGroup(
					group.id,
					destination?.groupId === group.id ? destination : undefined
				);

				if ( destination?.groupId === group.id ) return;
			} else {
				resetGroupHover();
			}

			if (
				Boolean( previous ) !== Boolean( destination )
				|| previous?.groupId !== destination?.groupId
				|| previous?.beforeId !== destination?.beforeId
				|| previous?.afterId !== destination?.afterId
				|| previous?.beforeGroupId !== destination?.beforeGroupId
				|| previous?.afterGroupId !== destination?.afterGroupId
			) {
				animateLayout(
					blockElements( railTabs() ),
					() => setDropTarget( destination )
				);
				g.dirty = true;
			}

			return;
		}

		const target = closestSlot( g.centers, center );
		const section = draggingSection();
		animatedReorder(
			tabIndex().positions.get( g.id ) ?? -1,
			tabIndex().positions.get( section[target]?.[0]?.id ?? "" ) ?? -1
		);
	};

	const autoScroll = () => {
		const g = gesture;

		if ( !g?.started || !refs.tabList ) return;

		const tab = tabIndex().byId.get( g.id )!;

		if ( vertical() || !tab.pinned ) {
			const list = refs.tabList;
			const bounds = list.getBoundingClientRect();
			const position = dragCenter( g );
			const start = ( vertical() ? bounds.top : bounds.left )
				+ SCROLL_EDGE;
			const end = ( vertical() ? bounds.bottom : bounds.right )
				- SCROLL_EDGE;
			const speed = position < start
				? -Math.min(
					MAX_SCROLL_SPEED,
					( start - position ) * SCROLL_GAIN
				)
				: position > end
				? Math.min(
					MAX_SCROLL_SPEED,
					( position - end ) * SCROLL_GAIN
				)
				: 0;

			if ( speed ) {
				const before = listScroll();

				if ( vertical() ) list.scrollTop += speed;
				else list.scrollLeft += speed;

				g.dirty ||= before !== listScroll();
			}
		}

		if ( g.dirty ) updateDrag();

		scrollFrame = requestAnimationFrame( autoScroll );
	};

	const updateResize = () => {
		if ( !resize ) return;

		const ratio = resizeRatio( resize.pointerX - resize.left, resize.width, resize.snap );
		setSplit(( current ) =>
			current && current.ratio !== ratio ? { ...current, ratio } : current
		);
	};

	const startDrag = ( g: Gesture ) => {
		g.started = true;
		g.element = refs.tabList!;
		g.element.setPointerCapture( g.pointerId );
		const tab = tabIndex().byId.get( g.id )!;
		const pointerStart = vertical() ? g.startY : g.startX;
		const emptyGroups = emptyGroupElements();

		if ( g.groupId ) {
			const blocks = getDragBlocks( railTabs(), splits() );
			g.centers = blocks.map(( block ) =>
				extent(
					blockElements( block, emptyGroups ).map(( element ) =>
						element.getBoundingClientRect()
					),
					vertical()
				)
			);
			const index = blocks.findIndex(( block ) =>
				block.some(( member ) => member.groupId === g.groupId )
			);
			g.ids = blocks[index].map(( member ) => member.id );
			g.centerOffset = g.centers[index] - pointerStart;
		} else setActiveId( g.id );

		const geometry = readDragGeometry( g );

		if ( !g.groupId ) {
			const center = pointerStart + g.centerOffset;
			g.centers = getDragSection(
				tab.groupId || tab.pinned ? visibleTabs() : railTabs(),
				tab,
				splits(),
				new Set( g.ids )
			)
				.map(( block ) => {
					if ( block.some(( other ) => other.id === g.id ) ) {
						return center;
					}

					const elements = tab.groupId || tab.pinned
						? block.map(( other ) => tabElements.get( other.id )! )
						: blockElements( block, emptyGroups );

					return extent(
						elements.map(( element ) => element.getBoundingClientRect() ),
						vertical()
					);
				});
		}

		setDrag({
			tab,
			ids: g.ids,
			companions: geometry.companions,
			groupId: g.groupId,
			x: g.rect.left,
			y: g.rect.top,
			width: geometry.rect.width,
			height: geometry.rect.height,
			dropping: false
		});
		for (
			const element of [
				g.groupId ? groupElements.get( g.groupId ) : tabElements.get( g.id ),
				...geometry.companions.map(( companion ) => tabElements.get( companion.tab.id ) )
			]
		) {
			if ( element ) dragResizeObserver.observe( element );
		}
		uiBody().classList.add( "is-dragging" );
		scrollFrame = requestAnimationFrame( autoScroll );
	};

	const moveGesture = ( event: PointerEvent ) => {
		if ( resize ) {
			if ( resize.pointerId === event.pointerId ) {
				resize.pointerX = event.clientX;
				cancelAnimationFrame( resizeFrame );
				resizeFrame = requestAnimationFrame( updateResize );
			}

			return;
		}

		const g = gesture;

		if ( !g || g.pointerId !== event.pointerId ) return;

		g.pointerX = event.clientX;
		g.pointerY = event.clientY;
		g.dirty = true;
		const distance = Math.hypot(
			event.clientX - g.startX,
			event.clientY - g.startY
		);

		if ( !g.started && distance < DRAG_THRESHOLD ) return;

		event.preventDefault();

		if ( !g.started ) startDrag( g );
	};

	const finishResize = ( cancel: boolean ) => {
		if ( !resize ) return;

		cancelAnimationFrame( resizeFrame );

		if ( cancel ) {
			const ratio = resize.originalRatio;
			setSplit(( current ) => current && { ...current, ratio });
		} else {
			updateResize();
		}

		if ( resize.element.hasPointerCapture( resize.pointerId ) ) {
			resize.element.releasePointerCapture( resize.pointerId );
		}

		rightDrag.finish();
		resize = undefined;
		setIsResizing( false );
		uiBody().classList.remove( "is-resizing" );
	};

	const finishGesture = ( cancel = false ) => {
		tracking.stop();
		finishResize( cancel );
		const g = gesture;

		if ( !g ) return;

		if ( !cancel && g.started && g.dirty ) updateDrag();

		const destination = pendingCollapsedTarget ?? dropTarget();
		resetGroupHover();

		gesture = undefined;
		dragResizeObserver.disconnect();
		dragGeometryLayout = undefined;
		dragGeometry = undefined;
		dropZoneLayout = undefined;
		dropZones = [];
		dropPosition = undefined;
		cancelAnimationFrame( scrollFrame );

		if ( g.element.hasPointerCapture( g.pointerId ) ) {
			g.element.releasePointerCapture( g.pointerId );
		}

		if ( !g.started ) return;

		refs.suppressClickUntil = performance.now() + CLICK_SUPPRESS_DELAY;
		animateLayout( blockElements( railTabs() ), () => {
			if ( cancel ) {
				batch(() => {
					setTabs( g.original );
					setSplits( g.originalSplits );
				});
			} else if ( destination ) {
				batch(() => {
					if (
						destination.groupId
						&& dragExpandedGroupIds().has( destination.groupId )
					) {
						expandGroups( new Set([ destination.groupId ]) );
					}
					setTabs(( current ) =>
						moveTabsToGroup(
							current,
							groups(),
							g.ids,
							destination.groupId,
							destination.afterId,
							destination.beforeId,
							splits(),
							destination
						)
					);
					pruneGroups();
				});
			}

			setDropTarget( undefined );
			setDragOverGroupIds( new Set<string>() );
			setDragExpandedGroupIds( new Set<string>() );
		});
		const tabLanding = (
			g.groupId ? groupElements.get( g.groupId ) : tabElements.get( g.id )
		)
			?.getBoundingClientRect();
		const landing = tabLanding?.width ? tabLanding : groupElements
			.get( destination?.groupId ?? "" )
			?.getBoundingClientRect();

		if ( landing ) {
			setDrag(
				( current ) =>
					current && {
						...current,
						x: landing.left,
						y: landing.top,
						width: landing.width,
						height: landing.height,
						companions: current.companions.map(( companion ) => {
							const rect = tabElements
								.get( companion.tab.id )
								?.getBoundingClientRect();

							return rect?.width
								? {
									...companion,
									width: rect.width,
									height: rect.height,
									offsetX: rect.left - landing.left,
									offsetY: rect.top - landing.top
								}
								: companion;
						}),
						dropping: true
					}
			);
		}

		dropTimer = setTimeout(() => {
			setDrag( undefined );
			for ( const id of g.ids ) {
				tabElements.get( id )?.getBoundingClientRect();
			}
			uiBody().classList.remove( "is-dragging" );
		}, DROP_DURATION );
	};

	const pointerUp = ( event: PointerEvent ) => {
		if ( gesture?.pointerId === event.pointerId ) {
			gesture.dirty ||= gesture.pointerX !== event.clientX
				|| gesture.pointerY !== event.clientY;
			gesture.pointerX = event.clientX;
			gesture.pointerY = event.clientY;
		}

		finishGesture();
	};

	const windowResize = () => {
		dragGeometryLayout = undefined;
		dropZoneLayout = undefined;
		dropPosition = undefined;

		if ( gesture ) gesture.dirty = true;
	};

	const tracking = createPointerTracking({
		pointerId: () => resize?.pointerId ?? gesture?.pointerId,
		capture: () => resize?.element ?? gesture?.element,
		move: moveGesture,
		release: pointerUp,
		cancel: () => finishGesture( true ),
		resize: windowResize
	});

	const beginResize = ( event: PointerEvent ) => {
		if ( !isResizeButton( event ) || isDragging() || isResizing() ) return;

		event.preventDefault();
		const element = event.currentTarget as HTMLElement;
		const rect = refs.content!.getBoundingClientRect();
		resize = {
			pointerId: event.pointerId,
			element,
			left: rect.left,
			width: rect.width,
			originalRatio: split()!.ratio,
			pointerX: event.clientX,
			snap: event.button === 0
		};
		rightDrag.start( event );
		tracking.start();
		setIsResizing( true );
		element.setPointerCapture( event.pointerId );
		uiBody().classList.add( "is-resizing" );
	};

	const prepareSplitResize = ( event: PointerEvent ): ResizeSession => {
		const rect = refs.content!.getBoundingClientRect();
		const original = split()!.ratio;
		const snap = event.button === 0;
		uiBody().classList.add( "is-resizing" );
		return {
			update ( event ) {
				const ratio = resizeRatio( event.clientX - rect.left, rect.width, snap );
				setSplit(( current ) =>
					current && current.ratio !== ratio ? { ...current, ratio } : current
				);
			},
			finish ( cancelled ) {
				if ( cancelled ) {
					setSplit(( current ) => current && { ...current, ratio: original });
				}
				uiBody().classList.remove( "is-resizing" );
			}
		};
	};

	onCleanup(() => {
		dragResizeObserver.disconnect();
		tracking.stop();
		cancelAnimationFrame( resizeFrame );
		cancelAnimationFrame( scrollFrame );
		clearTimeout( dropTimer );
		clearTimeout( groupHoverTimer );
		uiBody().classList.remove( "is-dragging", "is-resizing" );
	});

	return { beginGesture, beginResize, prepareSplitResize };
};
