import "@/styles/internalViews.scss";
import type { createBookmarkLibrary } from "@browser/bookmarks/bookmarkLibrary";
import { type InternalPageId, internalPages, pageDetails, pagePath } from "@browser/internalPages/internalPages";
import ArrowUpRight from "lucide-solid/icons/arrow-up-right";
import Search from "lucide-solid/icons/search";
import { For, Match, Switch, createEffect, createSignal, on } from "solid-js";
import { Dynamic } from "solid-js/web";
import { BookmarksPage } from "./BookmarksPage";
import { InternalBrand } from "./InternalBrand";
import type { NewTabController } from "./NewTabPage";
import { type SettingsSection, SettingsPage } from "./SettingsPage";

type InternalPageProps = {
	section?: SettingsSection;
	onSectionChange?: ( section: SettingsSection ) => void;
	bookmarks?: ReturnType<typeof createBookmarkLibrary>;
	page: InternalPageId;
	query: string;
	browser: NewTabController;
	onOpenPage: ( page: InternalPageId, query?: string ) => void;
	onShowHelp: () => void;
};

const DirectoryPages = ( props: InternalPageProps ) => {
	const [ query, setQuery ] = createSignal( props.query );
	createEffect( on(() => [ props.page, props.query ], () => setQuery( props.query ) ) );
	const page = () => pageDetails( props.page );
	const pages = () => internalPages.filter(( page ) => page.id !== "directory" );
	return (
		<main class="internal-page">
			<header class="internal-page-header">
				<InternalBrand
					onOpenDirectory={() => props.onOpenPage( "directory" ) }
				/>
			</header>
			<div class="internal-page-content">
				<div class="internal-page-heading">
					<Dynamic
						component={ page().icon }
						size={ 26 }
						aria-hidden="true"
					/>
					<h1>
						{ page().title }
					</h1>
				</div>
				<Switch>
					<Match when={ props.page === "directory" }>
						<div class="internal-page-grid">
							<For
								each={ pages() }
							>
								{
									( page ) => (
										<a
											class="internal-page-card"
											href={ pagePath( page.id ) }
											onClick={
												( event ) => {
													event.preventDefault();
													props.onOpenPage( page.id );
												}
											}
										>
											<div class="internal-page-card-icon">
												<Dynamic
													component={ page.icon }
													size={ 21 }
												/>
											</div>
											<span>
												<strong>
													{ page.title }
												</strong>
												<span>
													{ page.description }
												</span>
											</span>
											<ArrowUpRight size={ 16 } />
										</a>
									)
								}
							</For>
						</div>
					</Match>
					<Match
						when={
							props.page === "history" || props
										.page === "downloads"
						}
					>
						<label class="page-search collection-search">
							<Search size={ 18 } />
							<input
								aria-label={ `Search ${page().title.toLowerCase()}` }
								placeholder={ `Search ${page().title.toLowerCase()}` }
								value={ query() }
								onInput={( event ) => setQuery( event.currentTarget.value ) }
							/>
						</label>
						<div class="page-empty">
							<Dynamic
								component={ page().icon }
								size={ 32 }
								aria-hidden="true"
							/>
							<h2>
								{
									query().trim()
										? "No matching items"
										: `No ${page().title.toLowerCase()} yet`
								}
							</h2>
						</div>
					</Match>
				</Switch>
			</div>
		</main>
	);
};

export const InternalPage = ( props: InternalPageProps ) => (
	<Switch fallback={ <DirectoryPages { ...props } /> }>
		<Match
			when={
				props
					.page === "bookmarks"
			}
		>
			<BookmarksPage
				bookmarks={
					props
						.bookmarks
				}
				onShortcutsChange={
					( shortcuts ) =>
						props
							.browser
							.setNewTabPreferences(( current ) => ({
								...current,
								shortcuts
							}))
				}
				initialFolder={
					props
						.query
				}
				shortcuts={
					props
						.browser
						.newTabPreferences()
						.shortcuts
				}
				onOpenDirectory={
					() =>
						props.onOpenPage( "directory" )
				}
				onUpdateShortcut={
					( shortcut ) =>
						props.browser.setNewTabPreferences(( current ) => ({
							...current,
							shortcuts: [
								...current
									.shortcuts
									.filter(( item ) => item.id !== shortcut.id ),
								shortcut
							]
						}))
				}
				onRemoveShortcut={
					( id ) =>
						props.browser.setNewTabPreferences(( current ) => ({
							...current,
							shortcuts: current.shortcuts.filter(( item ) => item.id !== id )
						}))
				}
			/>
		</Match>
		<Match when={ props.page === "settings" }>
			<SettingsPage
				section={ props.section }
				onSectionChange={ props.onSectionChange }
				onShowHelp={ props.onShowHelp }
				appearance={ props.browser.appearance }
				preferences={ props.browser.newTabPreferences() }
				browserPreferences={ props.browser.browserPreferences() }
				dataReset={ props.browser.dataReset() }
				onResetAllData={ props.browser.resetAllData }
				onPreferencesChange={
					( value ) =>
						props.browser.setBrowserPreferences(() => value )
				}
				onOpenDirectory={() => props.onOpenPage( "directory" ) }
				onEngineChange={
					( engine ) =>
						props.browser.setNewTabPreferences(( current ) => ({
							...current,
							engine
						}))
				}
			/>
		</Match>
	</Switch>
);
