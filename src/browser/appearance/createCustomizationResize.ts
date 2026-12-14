import type { BrowserStore } from "@browser/createBrowserStore";
import { createPanelResize } from "@browser/shared/createPanelResize";

export const CUSTOMIZATION_WIDTHS = {
	minimum: 260,
	default: 300,
	maximum: 640
};

export const createCustomizationResize = ( store: BrowserStore ) => {
	const resize = createPanelResize( store, {
		side: "right",
		visible: store.customizing,
		setVisible: store.setCustomizing,
		width: store.customizationWidth,
		maximum: ( workspace ) => {
			const sidebar = workspace.querySelector<HTMLElement>( ".sidebar" );
			const sidebarGap = sidebar
				? Math.max(
					0,
					parseFloat(
						getComputedStyle( sidebar ).getPropertyValue(
							"--sidebarGutter"
						)
					) - 7
				)
				: 0;
			const available = workspace.clientWidth
				- 24
				- ( sidebar?.getBoundingClientRect().width ?? 0 )
				+ sidebarGap
				- 320;
			return Math.max(
				CUSTOMIZATION_WIDTHS.minimum,
				Math.min( CUSTOMIZATION_WIDTHS.maximum, available )
			);
		},
		apply: ( value, maximum, snap ) => {
			const next = Math.max(
				CUSTOMIZATION_WIDTHS.minimum,
				Math.min( maximum, value )
			);
			const distance = width() === CUSTOMIZATION_WIDTHS.default ? 18 : 14;
			const snapped = snap
				&& maximum >= CUSTOMIZATION_WIDTHS.default
				&& Math.abs( next - CUSTOMIZATION_WIDTHS.default ) <= distance;
			store.setCustomizationWidth(
				snapped ? CUSTOMIZATION_WIDTHS.default : next
			);
		},
		snapshot: store.customizationWidth,
		restore: store.setCustomizationWidth
	});
	const { width, maximum } = resize;
	const clampWidth = ( value: number ) =>
		Math.max( CUSTOMIZATION_WIDTHS.minimum, Math.min( maximum(), value ) );
	const resetWidth = () => {
		if ( store.isDragging() || store.isResizing() ) return;

		store.setCustomizationWidth(
			clampWidth( CUSTOMIZATION_WIDTHS.default )
		);
	};

	const resizeByKeyboard = ( event: KeyboardEvent ) => {
		if ( store.isDragging() || store.isResizing() ) return;

		const step = event.shiftKey ? 32 : 16;
		let next: number;

		switch ( event.key ) {
			case "ArrowLeft":
				next = width() + step;
				break;
			case "ArrowRight":
				next = width() - step;
				break;
			case "Home":
				next = CUSTOMIZATION_WIDTHS.minimum;
				break;
			case "End":
				next = maximum();
				break;
			case "Enter":
				event.preventDefault();
				resetWidth();
				return;
			default:
				return;
		}

		event.preventDefault();
		store.setCustomizationWidth( clampWidth( next ) );
	};

	return { ...resize, resetWidth, resizeByKeyboard };
};
