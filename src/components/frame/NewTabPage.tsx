import type { ThemeController } from "@browser/appearance/createThemeActions";
import { activeThemeName } from "@browser/appearance/themes";
import type { Browser } from "@browser/createBrowser";
import { type NewTabPreferences, type Shortcut, searchEngines } from "@browser/internalPages/newTabPreferences";
import type { BrowserPreferences } from "@browser/settings/browserPreferences";
import { Wordmark } from "@components/Wordmark";
import { SearchEngineSelect } from "@components/frame/SearchEngineSelect";
import { ShortcutEditor } from "@components/frame/ShortcutEditor";
import type { LayoutController } from "@components/toolbar/LayoutCustomization";
import Pen from "lucide-solid/icons/pen";
import Pencil from "lucide-solid/icons/pencil";
import Plus from "lucide-solid/icons/plus";
import RefreshCw from "lucide-solid/icons/refresh-cw";
import Search from "lucide-solid/icons/search";
import { For, Show, createEffect, createSignal } from "solid-js";

export type NewTabController =
	& Pick<
		Browser,
		| "newTabPreferences"
		| "browserPreferences"
		| "newTabTime"
		| "newTabDate"
		| "newTabPeriod"
		| "customizing"
		| "personalizeBrowser"
		| "isMeasuringLatency"
		| "serverLatency"
		| "refreshServerLatency"
		| "sessionSaveError"
		| "dataReset"
		| "resetAllData"
	>
	& {
		appearance: ThemeController & LayoutController;
		setNewTabPreferences: (
			update: ( current: NewTabPreferences ) => NewTabPreferences
		) => void;
		setCustomizing: ( value: boolean ) => void;
		setBrowserPreferences: (
			update: ( current: BrowserPreferences ) => BrowserPreferences
		) => void;
	};

export const NewTabPage = ( props: {
	browser: NewTabController;
	onNavigate: ( value: string ) => void;
}) => {
	const browser = props.browser;
	const preferences = browser.newTabPreferences;
	const [ query, setQuery ] = createSignal( "" );
	const [ editor, setEditor ] = createSignal<{ shortcut?: Shortcut }>();
	const engine = () => searchEngines.find(( option ) => option.id === preferences().engine )!;
	let page!: HTMLDivElement;
	let latencyRefresh!: HTMLButtonElement;

	createEffect(() => {
		if ( !browser.isMeasuringLatency() ) return;

		void import( "@browser/navigation/navigationActions" ).then((
			module
		) => module.animateNavigation( latencyRefresh ) );
	});

	const latencyLabel = () => {
		const latency = browser.serverLatency();

		switch ( latency.status ) {
			case "checking":
				return "Measuring latency…";
			case "available":
				return `Server latency: ${latency.milliseconds}ms`;
			case "unavailable":
				return "Server unreachable";
		}
	};

	const closeEditor = ( shortcutId?: string ) => {
		setEditor( undefined );
		const trigger = shortcutId
			? page.querySelector<HTMLButtonElement>(
				`[data-shortcut-id="${CSS.escape( shortcutId )}"] .new-tab-edit`
			)
			: undefined;
		( trigger ?? page.querySelector<HTMLButtonElement>( ".new-tab-add" ) )
			?.focus();
	};

	const saveShortcut = ( shortcut: Shortcut ) => {
		browser.setNewTabPreferences(( current ) => ({
			...current,
			shortcuts: current.shortcuts.some(( entry ) => entry.id === shortcut.id )
				? current.shortcuts.map(( entry ) => entry.id === shortcut.id ? shortcut : entry )
				: [ ...current.shortcuts, shortcut ]
		}));
	};

	return (
		<div class="new-tab-page" ref={ page }>
			<header class="new-tab-header">
				<div class="new-tab-clock">
					<div class="new-tab-time">
						<time>
							{ browser.newTabTime() }
						</time>
						<span>
							{ browser.newTabPeriod() }
						</span>
					</div>
					<p>
						{ browser.newTabDate() }
					</p>
				</div>
				<button
					type="button"
					class="new-tab-personalize"
					aria-pressed={ browser.customizing() }
					onClick={
						() =>
							browser.customizing()
								? browser.setCustomizing( false )
								: browser.personalizeBrowser()
					}
				>
					<Pen size={ 13 } /> Personalize
				</button>
			</header>
			<div class="new-tab-content">
				<div class="new-tab-brand">
					<h1 aria-label={ activeThemeName() }>
						<Wordmark custom />
					</h1>
				</div>
				<form
					class="new-tab-search"
					role="search"
					onSubmit={
						( event ) => {
							event.preventDefault();
							if ( query().trim() ) props.onNavigate( query() );
						}
					}
				>
					<SearchEngineSelect
						value={ preferences().engine }
						onChange={
							( engine ) =>
								browser.setNewTabPreferences(( current ) => ({
									...current,
									engine
								}))
						}
					/>
					<input
						type="text"
						aria-label="Search or enter a URL"
						placeholder={ `Search ${engine().name} or enter a URL` }
						value={ query() }
						onInput={( event ) => setQuery( event.currentTarget.value ) }
						autocomplete="off"
						spellcheck={ false }
					/>
					<button
						type="submit"
						class="new-tab-search-submit"
						aria-label="Search"
					>
						<Search size={ 17 } aria-hidden="true" />
					</button>
				</form>
				<div class="new-tab-shortcuts" aria-label="Shortcuts">
					<For each={ preferences().shortcuts }>
						{
							( shortcut ) => (
								<div
									class="new-tab-shortcut"
									data-shortcut-id={ shortcut.id }
								>
									<a
										href={ shortcut.url }
										onClick={
											( event ) => {
												event.preventDefault();
												props.onNavigate( shortcut.url );
											}
										}
										aria-description={ shortcut.url }
									>
										<span class="new-tab-shortcut-icon">
											{
												shortcut
													.name
													.charAt( 0 )
													.toUpperCase()
											}
										</span>
										<span class="new-tab-shortcut-name">
											{ shortcut.name }
										</span>
									</a>
									<button
										type="button"
										class="new-tab-edit"
										aria-label={ `Edit ${shortcut.name}` }
										onClick={() => setEditor({ shortcut }) }
									>
										<Pencil size={ 12 } />
									</button>
								</div>
							)
						}
					</For>
					<button
						type="button"
						class="new-tab-add"
						onClick={() => setEditor({}) }
					>
						<span>
							<Plus size={ 21 } />
						</span>
						Add shortcut
					</button>
				</div>
			</div>
			<footer class="new-tab-footer">
				<span
					class="new-tab-status"
					aria-description="Round-trip response time to the server hosting this page"
				>
					<span
						class="new-tab-status-dot"
						classList={
							{
								"has-save-error": Boolean(
									browser.sessionSaveError()
								)
									|| browser.serverLatency().status
										=== "unavailable",
								"is-checking": browser.serverLatency().status === "checking"
							}
						}
					/>
					<Show when={ browser.sessionSaveError() }>
						<span>
							Changes not saved -
						</span>
					</Show>
					<span aria-live="polite">
						{ latencyLabel() }
					</span>
					<button
						ref={ latencyRefresh }
						type="button"
						class="new-tab-latency-refresh"
						aria-label="Refresh server latency"
						disabled={ browser.isMeasuringLatency() }
						onClick={() => void browser.refreshServerLatency() }
					>
						<RefreshCw size={ 12 } />
					</button>
				</span>
				<nav class="new-tab-community" aria-label="Community">
					<a
						href="https://discord.gg/algebra"
						target="_blank"
						rel="noopener noreferrer"
					>
						Discord
					</a>
					<span aria-hidden="true" aria-disabled="true">
						/
					</span>
					<a
						href="https://github.com/Night-N3twork/ddx-frontend"
						target="_blank"
						rel="noopener noreferrer"
					>
						GitHub
					</a>
				</nav>
			</footer>
			<Show when={ editor() } keyed>
				{
					( editing ) => (
						<ShortcutEditor
							shortcut={ editing.shortcut }
							onSave={ saveShortcut }
							onRemove={
								( id ) =>
									browser.setNewTabPreferences(( current ) => ({
										...current,
										shortcuts: current.shortcuts.filter((
											shortcut
										) => shortcut.id !== id )
									}))
							}
							onClose={() => closeEditor( editing.shortcut?.id ) }
						/>
					)
				}
			</Show>
		</div>
	);
};
