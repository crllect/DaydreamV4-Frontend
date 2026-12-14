export const SIDEBAR_WIDTHS = {
	compact: 46,
	minimum: 160,
	default: 228,
	maximum: 640
};

const SNAP_DISTANCE = 14;
const SNAP_RELEASE_DISTANCE = 18;
const COMPACT_SNAP_DISTANCE = 12;
const MIN_CONTENT_WIDTH = 320;

export type SidebarSize = { width: number; compact: boolean };

export const normalizeSidebarWidth = ( value: unknown ) =>
	typeof value === "number" && Number.isFinite( value )
		? Math.max(
			SIDEBAR_WIDTHS.minimum,
			Math.min( SIDEBAR_WIDTHS.maximum, value )
		)
		: SIDEBAR_WIDTHS.default;

export const getSidebarMaxWidth = ( availableWidth: number ) =>
	Math.max(
		SIDEBAR_WIDTHS.minimum,
		Math.min( SIDEBAR_WIDTHS.maximum, availableWidth - MIN_CONTENT_WIDTH )
	);

export const snapSidebarWidth = (
	width: number,
	maximum: number,
	current: SidebarSize,
	snapToDefault = true
): SidebarSize => {
	const compactBoundary = ( SIDEBAR_WIDTHS.compact + SIDEBAR_WIDTHS.minimum ) / 2
		+ ( current.compact ? COMPACT_SNAP_DISTANCE : -COMPACT_SNAP_DISTANCE );

	if ( width <= compactBoundary ) {
		return { width: SIDEBAR_WIDTHS.compact, compact: true };
	}

	const clamped = Math.max(
		SIDEBAR_WIDTHS.minimum,
		Math.min( maximum, width )
	);
	const snapDistance = !current.compact
			&& current.width === SIDEBAR_WIDTHS.default
		? SNAP_RELEASE_DISTANCE
		: SNAP_DISTANCE;
	const snapped = snapToDefault
		&& maximum >= SIDEBAR_WIDTHS.default
		&& Math.abs( clamped - SIDEBAR_WIDTHS.default ) <= snapDistance;

	return {
		width: snapped ? SIDEBAR_WIDTHS.default : Math.round( clamped ),
		compact: false
	};
};
