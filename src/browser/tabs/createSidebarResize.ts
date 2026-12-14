import type { BrowserStore } from "@browser/createBrowserStore";
import { createPanelResize } from "@browser/shared/createPanelResize";
import { type SidebarSize, SIDEBAR_WIDTHS, getSidebarMaxWidth, snapSidebarWidth } from "@browser/tabs/sidebarSizing";
import { batch } from "solid-js";

export const createSidebarResize = (
	store: BrowserStore,
	releaseCloseAnchor: () => void
) => {
	const {
		compactSidebar,
		setCompactSidebar,
		sidebarWidth,
		setSidebarWidth,
		isDragging,
		isResizing
	} = store;
	const applySize = ( size: SidebarSize ) =>
		batch(() => {
			if ( !size.compact ) setSidebarWidth( size.width );
			setCompactSidebar( size.compact );
		});
	const resize = createPanelResize( store, {
		side: "left",
		closeWidth: 8,
		visible: store.vertical,
		setVisible: store.setVertical,
		width: () => compactSidebar() ? SIDEBAR_WIDTHS.compact : sidebarWidth(),
		maximum: ( workspace ) => {
			const customizationWidth = workspace
				.querySelector<HTMLElement>( ".toolbar-customization" )
				?.offsetWidth ?? 0;
			return getSidebarMaxWidth(
				workspace.clientWidth
					- customizationWidth
					- ( customizationWidth ? 24 : 12 )
			);
		},
		apply: ( width, maximum, snap ) =>
			applySize(
				snapSidebarWidth( width, maximum, {
					width: sidebarWidth(),
					compact: compactSidebar()
				}, snap )
			),
		snapshot: () => ({
			width: sidebarWidth(),
			compact: compactSidebar()
		}),
		restore: ( original ) => {
			setSidebarWidth(
				original.width
			);
			setCompactSidebar( original.compact );
		},
		prepare: releaseCloseAnchor
	});
	const sidebarMaxWidth = resize.maximum;
	const resetSidebarWidth = () => {
		if ( isDragging() || isResizing() ) return;

		applySize({ width: SIDEBAR_WIDTHS.default, compact: false });
	};

	const resizeSidebarByKeyboard = ( event: KeyboardEvent ) => {
		if ( isDragging() || isResizing() ) return;

		const width = compactSidebar()
			? SIDEBAR_WIDTHS.compact
			: Math.min( sidebarWidth(), sidebarMaxWidth() );
		const step = event.shiftKey ? 32 : 16;
		let next: number;

		switch ( event.key ) {
			case "ArrowLeft":
				next = width <= SIDEBAR_WIDTHS.minimum
					? SIDEBAR_WIDTHS.compact
					: Math.max( SIDEBAR_WIDTHS.minimum, width - step );
				break;
			case "ArrowRight":
				next = Math.min(
					sidebarMaxWidth(),
					Math.max( SIDEBAR_WIDTHS.minimum, width + step )
				);
				break;
			case "Home":
				next = SIDEBAR_WIDTHS.compact;
				break;
			case "End":
				next = sidebarMaxWidth();
				break;
			case "Enter":
				event.preventDefault();
				resetSidebarWidth();
				return;
			default:
				return;
		}

		event.preventDefault();
		applySize({ width: next, compact: next === SIDEBAR_WIDTHS.compact });
	};

	return {
		beginSidebarResize: resize.beginResize,
		prepareSidebarResize: resize.prepareResize,
		resetSidebarWidth,
		resizeSidebarByKeyboard,
		isSidebarResizing: resize.isResizing,
		sidebarMaxWidth
	};
};
