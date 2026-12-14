import type { BrowserStore } from "../createBrowserStore";
import { prefersReducedMotion } from "../shared/reducedMotion";

const REORDER_DURATION = 180;
const EASING = "cubic-bezier(.2,.8,.2,1)";

const outsideViewport = (
	viewport: DOMRect,
	before: DOMRect,
	after: DOMRect
) => ( before.right < viewport.left && after.right < viewport.left )
	|| ( before.left > viewport.right && after.left > viewport.right )
	|| ( before.bottom < viewport.top && after.bottom < viewport.top )
	|| ( before.top > viewport.bottom && after.top > viewport.bottom );

const sameRect = ( a: DOMRect, b: DOMRect ) =>
	a.left === b.left && a.top === b.top && a.width === b.width;

export const createTabAnimation = ({ refs, groupElements }: BrowserStore ) => {
	const layoutAnimations = new WeakMap<HTMLElement, Animation>();

	const animateLayout = (
		elements: HTMLElement[],
		change: () => void,
		resize = false
	): Animation[] => {
		if ( prefersReducedMotion() ) {
			change();

			return [];
		}

		const before = elements.map(( element ) => element.getBoundingClientRect() );
		change();
		const viewport = (
			refs.tabList!.closest( resize ? ".tabbar" : ".tab-rail" )
				?? refs.tabList!
		)
			.getBoundingClientRect();
		const animations: Animation[] = [];
		const moved: { element: HTMLElement; from: DOMRect }[] = [];
		const resolved = elements.map(( previous ) => {
			const groupId = previous.dataset.groupId;

			return groupId ? groupElements.get( groupId ) : previous;
		});
		const current = resolved.map(( element, index ) =>
			element === elements[index] && element.isConnected
				? element.getBoundingClientRect()
				: undefined
		);
		elements.forEach(( previous, index ) => {
			const element = resolved[index];
			const from = before[index];
			const running = layoutAnimations.get( previous );

			if ( current[index] && sameRect( from, current[index]) ) {
				if ( running?.playState === "running" ) {
					animations.push( running );
				}

				return;
			}

			running?.cancel();

			if ( !element?.isConnected ) return;

			if ( element !== previous ) {
				layoutAnimations.get( element )?.cancel();
			}

			moved.push({ element, from });
		});

		const targets = moved.map(({ element }) => element.getBoundingClientRect() );
		moved.forEach(({ element, from }, index ) => {
			const to = targets[index];

			if (
				element.classList.contains( "drag-placeholder" )
				|| outsideViewport( viewport, from, to )
			) {
				return;
			}

			const deltaX = from.left - to.left;
			const deltaY = from.top - to.top;
			const scaleX = resize && to.width > 0 ? from.width / to.width : 1;

			if ( !deltaX && !deltaY && scaleX === 1 ) return;

			const animation = element.animate(
				[
					{
						transform: `translate(${deltaX}px, ${deltaY}px) scaleX(${scaleX})`,
						transformOrigin: "0 50%"
					},
					{
						transform: "translate(0, 0) scaleX(1)",
						transformOrigin: "0 50%"
					}
				],
				{ duration: REORDER_DURATION, easing: EASING }
			);
			layoutAnimations.set( element, animation );
			animations.push( animation );
		});

		return animations;
	};

	return animateLayout;
};

export type AnimateLayout = ReturnType<typeof createTabAnimation>;
