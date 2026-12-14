import { clampPopup, popupViewport } from "@browser/shared/ui/popupPosition";
import { readUiMetric } from "@browser/shared/ui/uiMetrics";
import { uiBody, uiRoot } from "@browser/shared/ui/uiRoot";
import { Show, createSignal, onCleanup } from "solid-js";
import { Portal } from "solid-js/web";

const BUSY_SELECTOR =
	".is-dragging, .is-resizing, .is-sidebar-resizing, .is-customization-resizing, .customization-drag-ghost, .is-bookmark-dragging, .bookmark-drag-ghost, .is-bookmarks-bar-dragging";
const TOOLTIP_SELECTOR = "[aria-description], button[aria-label], [role=img][aria-label]";

type Tip = { text: string; x: number; y: number };
type HoverTip = Tip & { owner: Element };

const tooltipText = ( element: Element ) =>
	element.getAttribute( "aria-description" )
		?? element.getAttribute( "aria-label" );

export const Tooltip = () => {
	const [ tip, setTip ] = createSignal<Tip>();
	let timer: ReturnType<typeof setTimeout> | undefined;
	let hover: HoverTip | undefined;

	const hide = () => {
		clearTimeout( timer );
		observer.disconnect();
		hover?.owner.removeEventListener( "pointerleave", hide );
		hover = undefined;
		setTip( undefined );
	};

	const isCurrent = ( current: HoverTip ) => {
		if (
			!current.owner.isConnected
			|| document.hidden
			|| tooltipText( current.owner ) !== current.text
			|| uiRoot().querySelector( BUSY_SELECTOR )
		) return false;

		const { left, right, top, bottom } = current
			.owner
			.getBoundingClientRect();
		return current.x >= left
			&& current.x < right
			&& current.y >= top
			&& current.y < bottom
			&& uiRoot()
					.elementFromPoint( current.x, current.y )
					?.closest( TOOLTIP_SELECTOR ) === current.owner;
	};

	const observer = new MutationObserver(() => {
		if ( hover && !isCurrent( hover ) ) hide();
	});

	const pointerMove = ( event: PointerEvent ) => {
		hide();

		if (
			event.pointerType !== "mouse"
			|| event.buttons
			|| uiRoot().querySelector( BUSY_SELECTOR )
		) return;

		const owner = uiRoot()
			.elementFromPoint( event.clientX, event.clientY )
			?.closest(
				TOOLTIP_SELECTOR
			);
		if ( !owner ) return;

		const text = tooltipText( owner );

		if ( !text ) return;

		const { clientX: x, clientY: y } = event;
		const current = { owner, text, x, y };
		if ( !isCurrent( current ) ) return;

		hover = current;
		owner.addEventListener( "pointerleave", hide );
		observer.observe( uiRoot(), {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: [
				"aria-description",
				"aria-label",
				"class",
				"hidden"
			]
		});
		timer = setTimeout(() => {
			if ( hover === current && isCurrent( current ) ) setTip( current );
			else hide();
		}, readUiMetric( "tooltipDelay" ) );
	};

	const place = ( element: HTMLElement, current: Tip ) => {
		requestAnimationFrame(() => {
			if ( !element.isConnected || tip() !== current ) return;

			const { width, height } = element.getBoundingClientRect();
			const viewport = popupViewport( element );
			const edge = readUiMetric( "popoverEdge", element );
			const below = current.y + readUiMetric( "tooltipOffset", element );
			const top = below + height + edge > viewport.height ? current.y - height - edge : below;
			const { x, y } = clampPopup(
				{ x: current.x, y: top },
				{ width, height },
				viewport,
				edge
			);
			element.style.transform = `translate(${x}px, ${y}px)`;
			element.style.visibility = "visible";
		});
	};

	window.addEventListener( "pointermove", pointerMove, { passive: true });
	window.addEventListener( "pointerdown", hide, true );
	window.addEventListener( "keydown", hide, true );
	window.addEventListener( "wheel", hide, { capture: true, passive: true });
	window.addEventListener( "blur", hide );
	window.addEventListener( "resize", hide );
	window.addEventListener( "scroll", hide, true );

	document.addEventListener( "visibilitychange", hide );
	document.documentElement.addEventListener( "pointerleave", hide );
	onCleanup(() => {
		hide();
		window.removeEventListener( "pointermove", pointerMove );
		window.removeEventListener( "pointerdown", hide, true );
		window.removeEventListener( "keydown", hide, true );
		window.removeEventListener( "wheel", hide, { capture: true });
		window.removeEventListener( "blur", hide );
		window.removeEventListener( "resize", hide );
		window.removeEventListener( "scroll", hide, true );
		document.removeEventListener( "visibilitychange", hide );
		document.documentElement.removeEventListener( "pointerleave", hide );
	});

	return (
		<Show when={ tip() } keyed>
			{
				( current ) => (
					<Portal mount={ hover?.owner.closest( "dialog" ) ?? uiBody() }>
						<div
							class="tooltip"
							aria-hidden="true"
							ref={( element ) => place( element, current ) }
						>
							{ current.text }
						</div>
					</Portal>
				)
			}
		</Show>
	);
};
