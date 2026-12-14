import { focusListByKey } from "@browser/shared/ui/listNavigation";
import { observePopupPosition } from "@browser/shared/ui/observePopupPosition";
import { placeSubmenu, popupSize, popupViewport } from "@browser/shared/ui/popupPosition";
import { readUiMetric } from "@browser/shared/ui/uiMetrics";
import { uiBody } from "@browser/shared/ui/uiRoot";
import ChevronRight from "lucide-solid/icons/chevron-right";
import { type JSX, Show, createEffect, createSignal, onCleanup } from "solid-js";
import { Portal } from "solid-js/web";

export const MenuSubmenu = ( props: {
	label: string;
	icon: JSX.Element;
	disabled?: boolean;
	children: JSX.Element;
}) => {
	let trigger: HTMLButtonElement | undefined;
	let popup: HTMLDivElement | undefined;
	let closeTimer: ReturnType<typeof setTimeout> | undefined;
	const [ open, setOpen ] = createSignal( false );
	const [ position, setPosition ] = createSignal({ x: 0, y: 0 });

	const keepOpen = () => clearTimeout( closeTimer );
	const closeSoon = () => {
		keepOpen();
		closeTimer = setTimeout(
			() => setOpen( false ),
			readUiMetric( "submenuCloseDelay" )
		);
	};

	const place = () => {
		if ( !trigger || !popup ) return;
		setPosition(
			placeSubmenu(
				trigger.getBoundingClientRect(),
				popupSize( popup ),
				popupViewport( popup ),
				{
					edge: readUiMetric( "popoverEdge", popup ),
					gap: readUiMetric( "popoverGap", popup )
				}
			)
		);
	};

	const show = ( focus = false ) => {
		if ( props.disabled ) return;
		keepOpen();
		setOpen( true );
		if ( focus ) {
			queueMicrotask(() =>
				popup
					?.querySelector<HTMLButtonElement>(
						"button:not(:disabled)"
					)
					?.focus()
			);
		}
	};

	const hide = () => {
		keepOpen();
		setOpen( false );
		trigger?.focus();
	};

	const keyDown = ( event: KeyboardEvent ) => {
		if ( event.key === "ArrowLeft" || event.key === "Escape" ) {
			event.preventDefault();
			event.stopPropagation();
			hide();
			return;
		}
		focusListByKey(
			event,
			Array.from(
				popup?.querySelectorAll<HTMLButtonElement>(
					"button:not(:disabled)"
				) ?? []
			)
		);
	};

	createEffect(() => {
		if ( !open() || !trigger || !popup ) return;
		onCleanup( observePopupPosition( place, [ trigger, popup ]) );
	});
	onCleanup( keepOpen );

	return (
		<>
			<button
				ref={ trigger }
				class="menu-item submenu-trigger"
				disabled={ props.disabled }
				aria-haspopup="menu"
				aria-expanded={ open() }
				onPointerEnter={() => show() }
				onPointerLeave={ closeSoon }
				onClick={() => show( true ) }
				onKeyDown={
					( event ) => {
						if ( event.key !== "ArrowRight" ) return;
						event.preventDefault();
						show( true );
					}
				}
			>
				{ props.icon }
				<span>
					{ props.label }
				</span>
				<ChevronRight class="submenu-chevron" size={ 14 } />
			</button>
			<Show when={ open() }>
				<Portal mount={ trigger?.closest( "dialog" ) ?? uiBody() }>
					<div
						ref={
							( element ) => {
								popup = element;
								queueMicrotask( place );
								onCleanup(() => {
									popup = undefined;
								});
							}
						}
						class="popover menu-submenu"
						role="menu"
						aria-label={ props.label }
						style={
							{
								left: `${position().x}px`,
								top: `${position().y}px`
							}
						}
						onPointerEnter={ keepOpen }
						onPointerLeave={ closeSoon }
						onKeyDown={ keyDown }
					>
						{ props.children }
					</div>
				</Portal>
			</Show>
		</>
	);
};
