import type { ToolbarPreferences } from "@browser/appearance/toolbarPreferences";
import type { Browser } from "@browser/createBrowser";
import { getAddressParts } from "@browser/omnibox/addressParts";
import { type OmniboxProvider, type OmniboxSuggestion, placeholderOmniboxProvider } from "@browser/omnibox/omniboxSuggestions";
import { getListNavigationIndex } from "@browser/shared/ui/listNavigation";
import { observePopupPosition } from "@browser/shared/ui/observePopupPosition";
import { placeDropdown, popupViewport } from "@browser/shared/ui/popupPosition";
import { readUiMetric } from "@browser/shared/ui/uiMetrics";
import { uiBody } from "@browser/shared/ui/uiRoot";
import { IconButton } from "@components/IconButton";
import Bookmark from "lucide-solid/icons/bookmark";
import Globe from "lucide-solid/icons/globe";
import Lock from "lucide-solid/icons/lock";
import Search from "lucide-solid/icons/search";
import { For, Show, createEffect, createMemo, createSignal, createUniqueId, on, onCleanup } from "solid-js";
import { Portal } from "solid-js/web";

export const AddressBar = ( props: {
	bookmark: ToolbarPreferences["bookmark"];
	browser: Browser;
	suggestionProvider?: OmniboxProvider;
}) => {
	const siteInfoOpen = () => props.browser.menu()?.kind === "site-info";
	const openSiteInfo = ( event: MouseEvent ) => {
		setExpanded( false );
		props.browser.openMenu( "site-info", props.browser.activeId(), event, "site-info" );
	};
	const [ query, setQuery ] = createSignal( "" );
	const [ edited, setEdited ] = createSignal( false );
	const snapshot = createMemo(() => props.browser.navigationSnapshot() );
	const currentURL = createMemo(() =>
		snapshot().pending?.target.url ?? snapshot().committed.target.url
	);
	createEffect( on(() => [ props.browser.activeId(), currentURL() ], () => {
		if ( siteInfoOpen() ) props.browser.setMenu( undefined );
	}, { defer: true }) );
	const addressValue = () => edited() ? query() : currentURL();
	const [ focused, setFocused ] = createSignal( false );
	const addressParts = createMemo(() => getAddressParts( currentURL() ) );
	const showAddressDisplay = () => !focused() && !edited();
	const [ expanded, setExpanded ] = createSignal( false );
	const [ selected, setSelected ] = createSignal( -1 );
	const [ suggestions, setSuggestions ] = createSignal<OmniboxSuggestion[]>(
		[]
	);
	const listId = createUniqueId();
	const [ popupPosition, setPopupPosition ] = createSignal({
		x: 0,
		y: 0,
		width: 0,
		maxHeight: 0
	});
	let anchor!: HTMLDivElement;
	let popup: HTMLDivElement | undefined;
	let input!: HTMLInputElement;
	const tab = () => props.browser.tabIndex().byId.get( props.browser.activeId() );

	const open = () => focused() && expanded() && suggestions().length > 0;

	createEffect(() => {
		if ( !open() ) return;
		const place = () => {
			const rect = anchor.getBoundingClientRect();
			const viewport = popupViewport( anchor );
			const edge = readUiMetric( "popoverEdge", anchor );
			const gap = readUiMetric( "popoverGap", anchor );
			const maxHeight = Math.max(
				0,
				Math.min(
					readUiMetric( "suggestionsHeight", anchor ),
					viewport.height - rect.bottom - gap - edge
				)
			);
			const width = Math.min( rect.width, viewport.width - edge * 2 );
			const placed = placeDropdown(
				rect,
				{
					width,
					height: Math.min( popup?.scrollHeight ?? 0, maxHeight )
				},
				viewport,
				{ edge, gap }
			);
			setPopupPosition({ x: placed.x, y: placed.y, width, maxHeight });
		};
		onCleanup(
			observePopupPosition( place, [
				anchor,
				...( popup ? [ popup ] : [] )
			])
		);
	});

	createEffect(() => {
		props.browser.activeId();
		setQuery( "" );
		setEdited( false );
		setExpanded( false );
		setSelected( -1 );
	});

	createEffect(() => {
		const value = query();
		if ( !focused() || !expanded() ) return;
		const controller = new AbortController();
		setSuggestions([] );
		setSelected( -1 );
		const provider = props.suggestionProvider ?? placeholderOmniboxProvider;
		void provider( value, controller.signal )
			.then(( items ) => {
				if ( !controller.signal.aborted ) setSuggestions( items );
			})
			.catch(() => {
				if ( !controller.signal.aborted ) setSuggestions([] );
			});
		onCleanup(() => controller.abort() );
	});

	const navigate = ( value: string ) => {
		if ( !props.browser.openPageInput( value ) ) return;
		setQuery( "" );
		setEdited( false );
		setExpanded( false );
		input.blur();
	};

	const keyDown = ( event: KeyboardEvent ) => {
		if ( event.isComposing ) return;
		switch ( event.key ) {
			case "ArrowDown":
			case "ArrowUp":
				event.preventDefault();
				setExpanded( true );
				setSelected(( value ) =>
					getListNavigationIndex(
						event.key,
						value,
						suggestions().length
					) ?? value
				);
				break;
			case "Enter": {
				event.preventDefault();
				const suggestion = open() ? suggestions()[selected()] : undefined;
				navigate( suggestion?.destination ?? addressValue() );
				break;
			}
			case "Escape":
				event.preventDefault();
				setQuery( "" );
				setEdited( false );
				setExpanded( false );
				break;
		}
	};

	return (
		<div
			ref={ anchor }
			class="address-bar"
			onFocusOut={
				( event ) => {
					if (
						!( event.relatedTarget instanceof Node ) || !event
								.currentTarget
								.contains( event.relatedTarget )
							&& !popup?.contains( event.relatedTarget )
					) {
						setFocused( false );
						setExpanded( false );
					}
				}
			}
		>
			<IconButton
				class="icon-fill-button lock-button"
				title="Site information"
				ref={( element ) => props.browser.registerMenuAnchor( "site-info", element ) }
				menuTrigger="site-info"
				pressed={ siteInfoOpen() }
				expanded={ siteInfoOpen() }
				hasPopup="dialog"
				onClick={ openSiteInfo }
				onContextMenu={ openSiteInfo }
			>
				<Lock size={ 13 } />
			</IconButton>
			<div
				class="address-field"
				classList={{ "has-address-display": showAddressDisplay() }}
			>
				<Show when={ showAddressDisplay() }>
					<span class="address-display" aria-hidden="true">
						{ addressParts().prefix }
						<span class="address-host">
							{ addressParts().host }
						</span>
						{ addressParts().suffix }
					</span>
				</Show>
				<input
					ref={ input }
					role="combobox"
					aria-label="Search or enter a URL"
					aria-autocomplete="list"
					aria-expanded={ open() }
					aria-controls={ open() ? listId : undefined }
					aria-activedescendant={
						open() && selected() >= 0
							? `${listId}-${selected()}`
							: undefined
					}
					placeholder="Search or enter a URL"
					autocomplete="off"
					spellcheck={ false }
					value={ addressValue() }
					onFocus={
						() => {
							setFocused( true );
							setExpanded( true );
							input.select();
						}
					}
					onClick={() => setExpanded( true ) }
					onBlur={() => setFocused( false ) }
					onInput={
						( event ) => {
							setQuery( event.currentTarget.value );
							setEdited( true );
							setExpanded( true );
						}
					}
					onKeyDown={ keyDown }
				/>
			</div>
			<Show when={ props.bookmark }>
				<IconButton
					class="icon-fill-button bookmark-button"
					title={ tab()?.bookmarked ? "Remove bookmark" : "Bookmark this tab" }
					pressed={ tab()?.bookmarked ?? false }
					onClick={
						() =>
							props.browser.toggleBookmark(
								props.browser.activeId()
							)
					}
				>
					<Bookmark size={ 15 } />
				</IconButton>
			</Show>
			<Show when={ open() }>
				<Portal mount={ anchor.closest( "dialog" ) ?? uiBody() }>
					<div
						ref={
							( element ) => {
								popup = element;
								onCleanup(() => {
									popup = undefined;
								});
							}
						}
						class="omnibox-suggestions"
						id={ listId }
						role="listbox"
						aria-label="Address suggestions"
						style={
							{
								left: `${popupPosition().x}px`,
								top: `${popupPosition().y}px`,
								width: `${popupPosition().width}px`,
								"max-height": `${popupPosition().maxHeight}px`
							}
						}
					>
						<For each={ suggestions() }>
							{
								( suggestion, index ) => (
									<button
										type="button"
										role="option"
										id={ `${listId}-${index()}` }
										aria-selected={ selected() === index() }
										class="omnibox-suggestion"
										classList={
											{
												selected: selected() === index()
											}
										}
										tabIndex={ -1 }
										onPointerDown={( event ) => event.preventDefault() }
										onPointerMove={() => setSelected( index() ) }
										onClick={() => navigate( suggestion.destination ) }
									>
										<Show
											when={ suggestion.kind === "search" }
											fallback={ <Globe size={ 16 } /> }
										>
											<Search size={ 16 } />
										</Show>
										<span>
											<strong>
												{ suggestion.title }
											</strong>
											<small>
												{ suggestion.detail }
											</small>
										</span>
									</button>
								)
							}
						</For>
					</div>
				</Portal>
			</Show>
		</div>
	);
};
