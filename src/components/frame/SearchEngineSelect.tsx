import { type SearchEngineId, searchEngines } from "@browser/internalPages/newTabPreferences";
import { getListNavigationIndex } from "@browser/shared/ui/listNavigation";
import { observePopupPosition } from "@browser/shared/ui/observePopupPosition";
import { placeDropdown, popupSize, popupViewport } from "@browser/shared/ui/popupPosition";
import { readUiMetric } from "@browser/shared/ui/uiMetrics";
import { uiActiveElement } from "@browser/shared/ui/uiRoot";
import Check from "lucide-solid/icons/check";
import ChevronDown from "lucide-solid/icons/chevron-down";
import { For, createEffect, createSignal, createUniqueId, onCleanup } from "solid-js";

export const SearchEngineSelect = ( props: {
	id?: string;
	value: SearchEngineId;
	onChange: ( value: SearchEngineId ) => void;
}) => {
	const popupId = `search-engines-${createUniqueId()}`;
	const [ open, setOpen ] = createSignal( false );
	const [ position, setPosition ] = createSignal({ x: 0, y: 0, height: 0 });
	let trigger!: HTMLButtonElement;
	let popup!: HTMLDivElement;
	let typed = "";
	let typedAt = 0;
	const selected = () => searchEngines.find(( engine ) => engine.id === props.value )!;
	const items = () => Array.from( popup.querySelectorAll<HTMLButtonElement>( "button" ) );
	const place = () => {
		const placed = placeDropdown(
			trigger.getBoundingClientRect(),
			popupSize( popup ),
			popupViewport( popup ),
			{
				edge: readUiMetric( "popoverEdge", popup ),
				gap: readUiMetric( "popoverGap", popup )
			},
			{ flip: true }
		);
		setPosition({ x: placed.x, y: placed.y, height: placed.maxHeight });
	};
	const close = ( restoreFocus = false ) => {
		popup.hidePopover();
		if ( restoreFocus ) trigger.focus();
	};
	const show = () => {
		popup.showPopover();
		place();
		items()[
			searchEngines.findIndex(( engine ) => engine.id === props.value )
		]
			?.focus();
	};
	const keyDown = ( event: KeyboardEvent ) => {
		if ( event.isComposing || event.defaultPrevented ) return;
		const options = items();
		const index = options.indexOf(
			uiActiveElement() as HTMLButtonElement
		);
		let next = getListNavigationIndex( event.key, index, options.length );
		switch ( event.key ) {
			case "Escape":
				event.preventDefault();
				event.stopPropagation();
				close( true );
				return;
			case "Tab":
				close( true );
				return;
			default:
				if ( next !== undefined ) break;
				if (
					event.key.length !== 1 || event.ctrlKey || event
						.metaKey || event
						.altKey || event
							.key === " "
				) return;
				typed = performance.now() - typedAt
						> readUiMetric( "typeaheadDelay", popup )
					? event.key
					: typed + event.key;
				typedAt = performance.now();
				next = searchEngines.findIndex(( engine ) =>
					engine.name.toLowerCase().startsWith( typed.toLowerCase() )
				);
		}
		event.preventDefault();
		if ( next !== undefined ) options[next]?.focus();
	};
	createEffect(() => {
		if ( !open() ) return;
		onCleanup( observePopupPosition( place, [ trigger, popup ]) );
	});

	return (
		<span class="search-engine-select">
			<button
				ref={ trigger }
				id={ props.id }
				type="button"
				class="search-engine-trigger"
				aria-label={ `Search engine: ${selected().name}` }
				aria-haspopup="listbox"
				aria-controls={ popupId }
				aria-expanded={ open() }
				onClick={() => open() ? close() : show() }
				onKeyDown={
					( event ) => {
						if (
							event.key !== "ArrowDown" && event.key !== "ArrowUp"
						) return;
						event.preventDefault();
						show();
					}
				}
			>
				<span>
					{ selected().name }
				</span>
				<ChevronDown size={ 13 } aria-hidden="true" />
			</button>
			<div
				ref={ popup }
				id={ popupId }
				popover="auto"
				role="listbox"
				aria-label="Search engine"
				class="search-engine-popup"
				style={
					{
						left: `${position().x}px`,
						top: `${position().y}px`,
						"max-height": position().height
							? `${position().height}px`
							: "calc(100dvh - var(--ui-popoverEdge) - var(--ui-popoverEdge))"
					}
				}
				onToggle={
					( event ) => {
						setOpen(( event as ToggleEvent ).newState === "open" );
						typed = "";
					}
				}
				onKeyDown={ keyDown }
			>
				<For each={ searchEngines }>
					{
						( engine ) => (
							<button
								type="button"
								role="option"
								tabIndex={ -1 }
								aria-selected={ props.value === engine.id }
								onClick={
									() => {
										props.onChange( engine.id );
										close( true );
									}
								}
							>
								<span>
									{ engine.name }
								</span>
								<Check
									size={ 14 }
									class="selected-marker"
									aria-hidden="true"
								/>
							</button>
						)
					}
				</For>
			</div>
		</span>
	);
};
