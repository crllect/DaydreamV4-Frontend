import type { Browser } from "@browser/createBrowser";
import { pageDetails } from "@browser/internalPages/internalPages";
import { getListNavigationIndex } from "@browser/shared/ui/listNavigation";
import { getTabPresentation } from "@browser/tabs/model/tabPresentation";
import Globe from "lucide-solid/icons/globe";
import Search from "lucide-solid/icons/search";
import { For, Show, createEffect, createMemo, createSignal, createUniqueId, onMount } from "solid-js";
import { Dynamic } from "solid-js/web";

export const TabSearchMenu = ( props: { browser: Browser }) => {
	const [ query, setQuery ] = createSignal( "" );
	const [ selected, setSelected ] = createSignal( 0 );
	const listId = createUniqueId();
	let input!: HTMLInputElement;
	let resultsElement!: HTMLDivElement;
	const tabs = createMemo(() =>
		props.browser.tabs().filter(( tab ) =>
			getTabPresentation( tab ).title.toLowerCase().includes(
				query().trim().toLowerCase()
			)
		)
	);
	const select = ( id: string ) => {
		props.browser.selectTab( id );
		props.browser.setMenu( undefined );
		props
			.browser
			.tabElements
			.get( id )
			?.querySelector<HTMLButtonElement>( ".tab-menu-button" )
			?.focus();
	};
	onMount(() => input.focus() );
	createEffect(() => {
		tabs();
		setSelected( 0 );
	});
	createEffect(() => {
		resultsElement
			?.querySelector( `#${CSS.escape( `${listId}-${selected()}` )}` )
			?.scrollIntoView({ block: "nearest" });
	});

	return (
		<div class="tab-search-menu">
			<div class="popover-heading">
				Search tabs{" "}
				<span>
					{ props.browser.tabs().length }
				</span>
			</div>
			<div class="tab-search-input">
				<Search size={ 16 } />
				<input
					ref={ input }
					placeholder="Search open tabs"
					aria-label="Search open tabs"
					role="combobox"
					aria-expanded={ true }
					aria-controls={ listId }
					aria-autocomplete="list"
					aria-activedescendant={ tabs().length ? `${listId}-${selected()}` : undefined }
					autocomplete="off"
					value={ query() }
					onInput={( event ) => setQuery( event.currentTarget.value ) }
					onKeyDown={
						( event ) => {
							if ( event.isComposing ) return;
							const next = getListNavigationIndex(
								event.key,
								selected(),
								tabs().length
							);
							if ( next !== undefined ) {
								event.preventDefault();
								setSelected( next );
							} else if (
								event.key === "Enter" && tabs()[selected()]
							) {
								event.preventDefault();
								select( tabs()[selected()].id );
							}
						}
					}
				/>
			</div>
			<div
				class="tab-search-results"
				ref={ resultsElement }
				role="listbox"
				id={ listId }
				aria-label="Open tabs"
			>
				<For
					each={ tabs() }
					fallback={
						<p class="search-empty">
							No matching tabs
						</p>
					}
				>
					{
						( tab, index ) => {
							const presentation = getTabPresentation( tab );
							const page = {
								title: presentation.title,
								icon: presentation.page ? pageDetails( presentation.page ).icon : Globe
							};
							return (
								<button
									type="button"
									role="option"
									id={ `${listId}-${index()}` }
									aria-selected={ selected() === index() }
									class="tab-search-result"
									classList={
										{
											selected: selected() === index()
										}
									}
									onClick={() => select( tab.id ) }
								>
									<Dynamic
										component={ page.icon }
										size={ 16 }
										aria-hidden="true"
									/>
									<span>
										<strong>
											{ page.title }
										</strong>
										<small>
											{ tab.pinned ? "Pinned tab" : "Open tab" }
										</small>
									</span>
									<Show
										when={ tab.id === props.browser.activeId() }
									>
										<small>
											Active
										</small>
									</Show>
								</button>
							);
						}
					}
				</For>
			</div>
		</div>
	);
};
