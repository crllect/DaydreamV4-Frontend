import { sameSection } from "./tabOrdering";
import { getSplitForTab } from "./tabSplit";
import { type BrowserTab, type SplitPair } from "./tabTypes";

const groupEdgeSize = 6;
const collapsedGroupHitPadding = 6;
const collapsedGroupHitSize = 50;
const dragSwapOvershoot = { horizontal: 16, vertical: 2 };
const groupAppendOverlapRatio = 1 / 3;
const groupExitOverlapRatio = 1 / 4;

export type TabDropZone = {
	id?: string;
	endId?: string;
	groupId?: string;
	pinned?: boolean;
	collapsed?: boolean;
	recoverable?: boolean;
	start: number;
	end: number;
};

export type TabDropTarget = {
	groupId?: string;
	afterId?: string;
	beforeId?: string;
	afterGroupId?: string;
	beforeGroupId?: string;
};

export const getTabDropZoneBounds = ( zone: TabDropZone ) => {
	if ( !zone.collapsed || zone.id ) return zone;

	const padding = Math.max(
		collapsedGroupHitPadding,
		( collapsedGroupHitSize - ( zone.end - zone.start )) / 2
	);
	return { start: zone.start - padding, end: zone.end + padding };
};

export const getTabDropZone = ( zones: TabDropZone[], position: number ) => {
	let collapsed: TabDropZone | undefined;
	let collapsedDistance = Infinity;

	for ( const zone of zones ) {
		if ( !zone.collapsed || zone.id ) continue;
		const bounds = getTabDropZoneBounds( zone );
		const distance = Math.abs( position - ( zone.start + zone.end ) / 2 );
		if (
			position >= bounds.start
			&& position <= bounds.end
			&& distance < collapsedDistance
		) {
			collapsed = zone;
			collapsedDistance = distance;
		}
	}

	if ( collapsed ) return collapsed;

	let previous: TabDropZone | undefined;

	for ( const zone of zones ) {
		if ( position >= zone.start && position <= zone.end ) return zone;

		if ( position < zone.start ) {
			return previous?.groupId && previous.groupId === zone.groupId
				? position < ( previous.end + zone.start ) / 2 ? previous : zone
				: undefined;
		}

		previous = zone;
	}

	return undefined;
};

export const getTabDropTarget = (
	zones: TabDropZone[],
	position: number,
	tabs: BrowserTab[],
	ids: string[],
	current?: TabDropTarget,
	bounds?: {
		start: number;
		end: number;
		direction: number;
		vertical: boolean;
	}
): TabDropTarget | undefined => {
	const movingIds = new Set( ids );
	const zone = getTabDropZone( zones, position );
	const groupId = zone?.groupId;
	const groupZones = groupId ? zones.filter(( target ) => target.groupId === groupId ) : [];
	const firstGroupZone = groupZones[0];
	const lastGroupZone = groupZones.at( -1 );

	const anchorId = ( target: TabDropZone, last = false ) => {
		if ( target.id ) return last ? target.endId ?? target.id : target.id;

		const members = tabs.filter(( tab ) =>
			tab.groupId === target.groupId && !movingIds.has( tab.id )
		);

		return ( last ? members.at( -1 ) : members[0])?.id;
	};
	const outside = ( target: TabDropZone, before: boolean ): TabDropTarget => {
		if ( target.groupId ) {
			return before ? { beforeGroupId: target.groupId } : { afterGroupId: target.groupId };
		}

		const index = zones.indexOf( target );
		const neighbor = before
			? zones.slice( 0, index ).findLast(( item ) => !movingIds.has( item.id ?? "" ) )
			: zones.slice( index + 1 ).find(( item ) => !movingIds.has( item.id ?? "" ) );

		if ( neighbor?.groupId ) {
			return before
				? { afterGroupId: neighbor.groupId }
				: { beforeGroupId: neighbor.groupId };
		}

		return before ? { beforeId: anchorId( target ) } : { afterId: anchorId( target, true ) };
	};

	if ( bounds ) {
		const overshoot = bounds.vertical
			? dragSwapOvershoot.vertical
			: dragSwapOvershoot.horizontal;
		const moving = zones.filter(( target ) => movingIds.has( target.id ?? "" ) );
		const first = moving[0];
		const last = moving.at( -1 );
		const ahead = ( target: TabDropZone ) =>
			bounds.direction < 0
				? first && target.end <= first.start
				: last && target.start >= last.end;
		const swappable = ( target: TabDropZone ) =>
			target.id
				? !movingIds.has( target.id ) && !target.pinned
				: Boolean( target.groupId ) && !target.recoverable;
		const crossed = ( target: TabDropZone ) => {
			if ( !swappable( target ) || !ahead( target ) ) return false;
			if ( !target.id ) {
				const targetBounds = getTabDropZoneBounds( target );
				return bounds.direction < 0
					? bounds.start <= targetBounds.start - overshoot
					: bounds.end >= targetBounds.end + overshoot;
			}

			const midpoint = ( target.start + target.end ) / 2;
			return bounds.direction < 0
				? bounds.start < midpoint - overshoot
				: bounds.end > midpoint + overshoot;
		};
		const target = bounds.direction < 0 && first
			? zones.find( crossed )
			: bounds.direction > 0 && last
			? zones.findLast( crossed )
			: undefined;

		if ( target ) {
			if ( !target.id ) {
				return target.collapsed || bounds.direction < 0
					? outside( target, bounds.direction < 0 )
					: { groupId: target.groupId, beforeId: anchorId( target ) };
			}

			if ( !target.groupId ) {
				return outside( target, bounds.direction < 0 );
			}

			return bounds.direction < 0 ? { groupId: target.groupId, beforeId: target.id } : {
				groupId: target.groupId,
				afterId: anchorId( target, true )
			};
		}

		const sourceGroupId = first?.groupId;
		if (
			sourceGroupId
			&& moving.every(( item ) => item.groupId === sourceGroupId )
		) {
			const sourceZones = zones.filter(( item ) => item.groupId === sourceGroupId );
			const header = sourceZones[0];
			const tail = sourceZones.at( -1 )!;
			if (
				bounds.direction < 0
				&& !header.id
				&& sourceZones.find(( item ) => item.id )?.id === first.id
				&& bounds.start < header.start
						+ ( header.end - header.start ) * groupExitOverlapRatio
						- overshoot
			) return { beforeGroupId: sourceGroupId };

			if (
				bounds.direction > 0
				&& tail.id === last?.id
				&& bounds.end > tail.end + Math.max(
							overshoot,
							Math.min(
								bounds.end - bounds.start,
								tail.end - tail.start
							)
								* groupExitOverlapRatio
						)
			) return { afterGroupId: sourceGroupId };
		}

		const pending = bounds.direction < 0
			? zones.findLast(( target ) => swappable( target ) && ahead( target ) )
			: bounds.direction > 0
			? zones.find(( target ) => swappable( target ) && ahead( target ) )
			: undefined;
		const appendOverlap = pending
			? Math.max(
				overshoot,
				Math.min(
					bounds.end - bounds.start,
					pending.end - pending.start
				) * groupAppendOverlapRatio
			)
			: overshoot;
		if (
			bounds.direction < 0
			&& pending?.id
			&& pending.groupId
			&& !pending.collapsed
			&& !pending.recoverable
			&& !moving.some(( target ) => target.groupId === pending.groupId )
			&& bounds.start < pending.end - appendOverlap
		) {
			return {
				groupId: pending.groupId,
				afterId: anchorId( pending, true )
			};
		}

		if ( pending && !zone?.recoverable ) {
			const pendingBounds = getTabDropZoneBounds( pending );
			if (
				bounds.direction < 0
					? position <= pendingBounds.end
					: position >= pendingBounds.start
			) return current;
		}
	}

	if ( groupId && firstGroupZone && lastGroupZone ) {
		const firstBounds = getTabDropZoneBounds( firstGroupZone );
		const lastBounds = getTabDropZoneBounds( lastGroupZone );

		if (
			!firstGroupZone.id
			&& position < ( firstBounds.start + firstBounds.end ) / 2
		) return { beforeGroupId: groupId };

		if ( position >= lastBounds.end - groupEdgeSize ) {
			return { afterGroupId: groupId };
		}

		if ( groupZones.some(( target ) => target.recoverable ) ) {
			return { groupId };
		}
	}

	if ( !zone ) {
		const next = zones.find(( target ) =>
			target.start > position && !movingIds.has( target.id ?? "" )
		);

		if ( next ) return outside( next, true );

		const previous = zones.findLast(( target ) => !movingIds.has( target.id ?? "" ) );

		return previous ? outside( previous, false ) : current;
	}

	if ( movingIds.has( zone.id ?? "" ) ) return current;

	const before = position < ( zone.start + zone.end ) / 2;

	if ( !zone.id ) {
		return {
			groupId: zone.groupId,
			beforeId: anchorId( zone )
		};
	}

	if ( zone.pinned ) return current;

	if ( !zone.groupId ) return outside( zone, before );

	return {
		groupId: zone.groupId,
		beforeId: before ? zone.id : undefined,
		afterId: before ? undefined : anchorId( zone, true )
	};
};

export const closestSlot = ( centers: number[], position: number ) =>
	centers.reduce(
		( best, center, index ) =>
			Math.abs( center - position ) < Math.abs( centers[best] - position ) ? index : best,
		0
	);

export const getDragBlocks = (
	tabs: BrowserTab[],
	splits: readonly SplitPair[] = []
) => {
	const blocks = new Map<string, BrowserTab[]>();

	for ( const tab of tabs ) {
		if ( tab.pinned ) continue;
		const pair = getSplitForTab( splits, tab.id );
		const key = tab.groupId
			? `group:${tab.groupId}`
			: pair
			? `split:${pair.left}`
			: `tab:${tab.id}`;
		const block = blocks.get( key ) ?? [];
		block.push( tab );
		blocks.set( key, block );
	}

	return [ ...blocks.values() ];
};

export const getDragSection = (
	tabs: BrowserTab[],
	tab: BrowserTab,
	splits: readonly SplitPair[] = [],
	movingIds?: ReadonlySet<string>
) => {
	const paired = Boolean( getSplitForTab( splits, tab.id ) );
	const section = !tab.pinned && !tab.groupId
		? getDragBlocks( tabs, splits )
		: ( !tab.pinned && paired
			? tabs.filter(( other ) => !other.pinned )
			: tabs.filter(( other ) => sameSection( tab, other ) ) )
			.map(( other ) => [ other ]);

	return movingIds
		? section.filter(
			( block ) =>
				block.some(( other ) => other.id === tab.id )
				|| !block.some(( other ) => movingIds.has( other.id ) )
		)
		: section;
};
