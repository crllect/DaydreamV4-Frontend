export type PopupPoint = { x: number; y: number };
export type PopupSize = { width: number; height: number };
type PopupAnchor = { left: number; right: number; top: number; bottom: number };
export type PopupSpacing = { edge: number; gap: number };

export const popupSize = ( element: HTMLElement ): PopupSize => ({
	width: element.offsetWidth,
	height: element.scrollHeight
});

export const popupViewport = ( element: Element ): PopupSize => {
	const view = element.ownerDocument.defaultView!;
	return { width: view.innerWidth, height: view.innerHeight };
};

export const clampPopup = (
	point: PopupPoint,
	size: PopupSize,
	viewport: PopupSize,
	edge: number
) => {
	const maxHeight = Math.max( 0, viewport.height - edge * 2 );
	return {
		x: Math.max(
			edge,
			Math.min( point.x, viewport.width - size.width - edge )
		),
		y: Math.max(
			edge,
			Math.min(
				point.y,
				viewport.height - Math.min( size.height, maxHeight ) - edge
			)
		),
		maxHeight
	};
};

export const placeDropdown = (
	anchor: PopupAnchor,
	size: PopupSize,
	viewport: PopupSize,
	spacing: PopupSpacing,
	options: { align?: "start" | "end"; flip?: boolean } = {}
) => {
	const { edge, gap } = spacing;
	const below = Math.max( 0, viewport.height - anchor.bottom - gap - edge );
	const above = Math.max( 0, anchor.top - gap - edge );
	const flip = options.flip && below < size.height && above > below;
	const height = options.flip ? Math.min( size.height, flip ? above : below ) : size.height;
	const position = clampPopup(
		{
			x: options.align === "end" ? anchor.right - size.width : anchor.left,
			y: flip ? anchor.top - height - gap : anchor.bottom + gap
		},
		{ ...size, height },
		viewport,
		edge
	);
	return {
		...position,
		maxHeight: options.flip ? ( flip ? above : below ) : position.maxHeight
	};
};

export const placeSubmenu = (
	anchor: PopupAnchor,
	size: PopupSize,
	viewport: PopupSize,
	{ edge, gap }: PopupSpacing
) => clampPopup(
	{
		x: anchor.right + gap + size.width <= viewport.width - edge
			? anchor.right + gap
			: anchor.left - size.width - gap,
		y: anchor.top
	},
	size,
	viewport,
	edge
);
