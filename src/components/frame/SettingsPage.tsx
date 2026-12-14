import type { ThemeController } from "@browser/appearance/createThemeActions";
import { type NewTabPreferences, type SearchEngineId } from "@browser/internalPages/newTabPreferences";
import type { BrowserPreferences } from "@browser/settings/browserPreferences";
import type { SiteDataResetState } from "@browser/shared/data/createSiteDataReset";
import { NavigationIndicator } from "@components/NavigationIndicator";
import { Wordmark } from "@components/Wordmark";
import { InternalBrand } from "@components/frame/InternalBrand";
import { KeyboardShortcutsSettings } from "@components/frame/KeyboardShortcutsSettings";
import { PageSelect } from "@components/frame/PageSelect";
import { ResetDataDialog } from "@components/frame/ResetDataDialog";
import { SearchEngineSelect } from "@components/frame/SearchEngineSelect";
import { type LayoutController, LayoutCustomization } from "@components/toolbar/LayoutCustomization";
import { ThemeCustomization } from "@components/toolbar/ThemeCustomization";
import { ToolbarControls } from "@components/toolbar/ToolbarControls";
import Accessibility from "lucide-solid/icons/accessibility";
import Check from "lucide-solid/icons/check";
import CircleQuestionMark from "lucide-solid/icons/circle-question-mark";
import Download from "lucide-solid/icons/download";
import Globe from "lucide-solid/icons/globe";
import Info from "lucide-solid/icons/info";
import Keyboard from "lucide-solid/icons/keyboard";
import Monitor from "lucide-solid/icons/monitor";
import Palette from "lucide-solid/icons/palette";
import Search from "lucide-solid/icons/search";
import Shield from "lucide-solid/icons/shield";
import Trash from "lucide-solid/icons/trash";
import UserRound from "lucide-solid/icons/user-round";
import { For, Match, Show, Switch, createSignal } from "solid-js";

const sections = [
	{ id: "appearance", title: "Appearance", icon: Palette },
	{ id: "profiles", title: "Profiles", icon: UserRound },
	{ id: "search", title: "Search engine", icon: Search },
	{ id: "privacy", title: "Privacy & security", icon: Shield },
	{ id: "tabs", title: "Tabs & windows", icon: Monitor },
	{ id: "downloads", title: "Downloads", icon: Download },
	{ id: "accessibility", title: "Accessibility", icon: Accessibility },
	{ id: "keyboard", title: "Keyboard shortcuts", icon: Keyboard },
	{ id: "help", title: "Help", icon: CircleQuestionMark },
	{ id: "about", title: "About Daydream", icon: Info }
] as const;

export type SettingsSection = (typeof sections)[number]["id"];

const Toggle = (
	props: {
		label: string;
		initial?: boolean;
		checked?: boolean;
		disabled?: boolean;
		onChange?: ( value: boolean ) => void;
		description?: string;
	}
) => {
	const [ checked, setChecked ] = createSignal( props.initial ?? false );
	return (
		<div class="settings-row">
			<span>
				{ props.label }
				{
					props.description && (
						<small>
							{ props.description }
						</small>
					)
				}
			</span>
			<button
				type="button"
				class="settings-switch toggle-switch"
				role="switch"
				aria-label={ props.label }
				aria-checked={ props.checked ?? checked() }
				disabled={ props.disabled }
				onClick={
					() => {
						const value = !( props.checked ?? checked() );
						if ( props.onChange ) props.onChange( value );
						else setChecked( value );
					}
				}
			>
				<span class="switch-thumb" />
			</button>
		</div>
	);
};

export const SettingsPage = ( props: {
	section?: SettingsSection;
	onSectionChange?: ( section: SettingsSection ) => void;
	appearance: ThemeController & LayoutController;
	preferences: NewTabPreferences;
	browserPreferences: BrowserPreferences;
	dataReset: SiteDataResetState;
	onResetAllData: () => void;
	onPreferencesChange: ( value: BrowserPreferences ) => void;
	onEngineChange: ( engine: SearchEngineId ) => void;
	onOpenDirectory: () => void;
	onShowHelp: () => void;
}) => {
	let navigation!: HTMLElement;
	const [ resetOpen, setResetOpen ] = createSignal( false );
	const [ localSection, setLocalSection ] = createSignal<SettingsSection>(
		"appearance"
	);
	const active = () => props.section ?? localSection();
	const setActive = ( section: SettingsSection ) => {
		if ( props.onSectionChange ) props.onSectionChange( section );
		else setLocalSection( section );
	};
	const [ query, setQuery ] = createSignal( "" );
	const [ startup, setStartup ] = createSignal( "newtab" );
	const [ zoom, setZoom ] = createSignal( "100%" );
	const matchingSections = () =>
		sections.filter(( section ) =>
			query().trim()
				? section.title.toLowerCase().includes(
					query().trim().toLowerCase()
				)
				: section.id === active()
		);

	return (
		<main class="settings-page">
			<aside class="settings-sidebar">
				<InternalBrand onOpenDirectory={ props.onOpenDirectory } />
				<h1>
					Settings
				</h1>
				<nav
					ref={ navigation }
					class="navigation-list"
					aria-label="Settings categories"
				>
					<NavigationIndicator container={() => navigation } />
					<For each={ sections }>
						{
							( section ) => (
								<button
									type="button"
									classList={
										{
											selected: active() === section.id
												&& !query()
										}
									}
									aria-current={ active() === section.id ? "page" : undefined }
									onClick={
										() => {
											setActive( section.id );
											setQuery( "" );
										}
									}
								>
									<section.icon size={ 17 } />
									<span>
										{ section.title }
									</span>
								</button>
							)
						}
					</For>
				</nav>
				<button
					type="button"
					class="settings-reset-data"
					onClick={() => setResetOpen( true ) }
				>
					<Trash size={ 17 } />
					<span>
						Reset all data
					</span>
				</button>
			</aside>
			<div class="settings-main" data-customization-scroll>
				<header class="settings-search-header">
					<label class="page-search">
						<Search size={ 17 } />
						<input
							aria-label="Search settings"
							placeholder="Search settings"
							value={ query() }
							onInput={( event ) => setQuery( event.currentTarget.value ) }
						/>
					</label>
				</header>
				<div class="settings-sections">
					<For
						each={ matchingSections() }
						fallback={
							<div class="page-empty">
								<Search size={ 28 } />
								<h2>
									No matching settings
								</h2>
							</div>
						}
					>
						{
							( section ) => (
								<section
									class="settings-section"
									aria-label={ section.title }
								>
									<h2>
										{ section.title }
									</h2>
									<Switch>
										<Match when={ section.id === "appearance" }>
											<div class="settings-appearance-card">
												<div
													class="settings-window-preview"
													aria-hidden="true"
												>
													<div class="settings-preview-chrome">
														<i />
														<i />
														<i />
														<span />
													</div>
													<div class="settings-preview-content">
														<Wordmark />
														<div />
														<span />
														<span />
														<span />
													</div>
												</div>
											</div>
											<div class="settings-card settings-customization">
												<h3>
													Themes
												</h3>
												<ThemeCustomization
													browser={ props.appearance }
												/>
											</div>
											<div class="settings-card settings-customization">
												<h3>
													Toolbar
												</h3>
												<ToolbarControls
													browser={ props.appearance }
												/>
											</div>
											<div class="settings-card">
												<div class="settings-row">
													<label for="settings-zoom">
														Page zoom
													</label>
													<PageSelect
														id="settings-zoom"
														value={ zoom() }
														onChange={
															( event ) =>
																setZoom(
																	event
																		.currentTarget
																		.value
																)
														}
													>
														<For
															each={
																[
																	"80%",
																	"90%",
																	"100%",
																	"110%",
																	"125%",
																	"150%"
																]
															}
														>
															{
																( value ) => (
																	<option>
																		{ value }
																	</option>
																)
															}
														</For>
													</PageSelect>
												</div>
											</div>
										</Match>
										<Match when={ section.id === "profiles" }>
											<div class="settings-card">
												<div class="settings-profile">
													<span class="settings-avatar">
														<UserRound size={ 26 } />
													</span>
													<span>
														<strong>
															Personal
														</strong>
														<small>
															Your space in Daydream
														</small>
													</span>
												</div>
												<Toggle
													label="Keep preferences across sessions"
													initial
												/>
												<Toggle label="Ask which profile to use on startup" />
											</div>
										</Match>
										<Match when={ section.id === "search" }>
											<div class="settings-card">
												<div class="settings-row">
													<label for="settings-search-engine">
														Default search engine
													</label>
													<SearchEngineSelect
														id="settings-search-engine"
														value={
															props
																.preferences
																.engine
														}
														onChange={
															props
																.onEngineChange
														}
													/>
												</div>
												<Toggle
													label="Show search suggestions"
													initial
												/>
												<Toggle
													label="Include bookmarks in suggestions"
													initial
												/>
											</div>
										</Match>
										<Match when={ section.id === "privacy" }>
											<div class="settings-card">
												<Toggle
													label="Block third-party cookies"
													initial
												/>
												<Toggle label="Send a Do Not Track request" />
												<Toggle
													label="Always use secure connections"
													initial
												/>
											</div>
											<div class="settings-card">
												<div class="settings-row">
													<span>
														Site permissions
													</span>
													<Shield size={ 17 } />
												</div>
												<div class="settings-row">
													<span>
														Cookies & site data
													</span>
													<Globe size={ 17 } />
												</div>
											</div>
										</Match>
										<Match when={ section.id === "tabs" }>
											<div class="settings-card">
												<div class="settings-row">
													<label for="settings-startup">
														On startup
													</label>
													<PageSelect
														id="settings-startup"
														value={ startup() }
														onChange={
															( event ) =>
																setStartup(
																	event
																		.currentTarget
																		.value
																)
														}
													>
														<option value="newtab">
															Open a new tab
														</option>
														<option value="restore">
															Continue where you left off
														</option>
													</PageSelect>
												</div>
												<Toggle label="Switch to newly opened tabs" />
												<Toggle
													label="Confirm before closing multiple tabs"
													initial
												/>
												<div class="settings-customization">
													<h3>
														Tab layout & sidebar
													</h3>
													<LayoutCustomization
														browser={ props.appearance }
													/>
												</div>
											</div>
										</Match>
										<Match when={ section.id === "downloads" }>
											<div class="settings-card">
												<div class="settings-row">
													<span>
														Download location
													</span>
													<span class="settings-value">
														Downloads
													</span>
												</div>
												<Toggle label="Ask where to save each file" />
												<Toggle
													label="Show downloads when complete"
													initial
												/>
											</div>
										</Match>
										<Match
											when={ section.id === "accessibility" }
										>
											<div class="settings-card">
												<Toggle
													label="Reduce motion"
													checked={
														props
															.browserPreferences
															.reducedMotion
													}
													description="Minimize animations throughout Daydream. Your system's reduced-motion preference is always respected."
													onChange={
														( reducedMotion ) =>
															props.onPreferencesChange({
																...props
																	.browserPreferences,
																reducedMotion
															})
													}
												/>
												<Toggle
													label="Always show keyboard focus"
													initial
												/>
												<Toggle label="Use high-contrast controls" />
												<div class="settings-row">
													<label for="settings-text-size">
														Text size
													</label>
													<PageSelect id="settings-text-size">
														<option>
															Small
														</option>
														<option selected>
															Medium
														</option>
														<option>
															Large
														</option>
													</PageSelect>
												</div>
											</div>
										</Match>
										<Match when={ section.id === "keyboard" }>
											<KeyboardShortcutsSettings
												preferences={
													props
														.browserPreferences
														.keyboard
												}
												onChange={
													( keyboard ) =>
														props.onPreferencesChange({
															...props.browserPreferences,
															keyboard
														})
												}
											/>
										</Match>
										<Match when={ section.id === "help" }>
											<p class="settings-section-description">
												A quick look at what makes Daydream yours.
											</p>
											<div class="settings-card">
												<div class="settings-row">
													<span>
														Meet Daydream
														<small>
															A few highlights, at your pace.
														</small>
													</span>
													<button
														type="button"
														class="page-button primary"
														onClick={ props.onShowHelp }
													>
														Take a quick tour
													</button>
												</div>
											</div>
										</Match>
										<Match when={ section.id === "about" }>
											<div class="settings-about">
												<Wordmark />
												<span>
													A little space to daydream.
												</span>
											</div>
											<div class="settings-card">
												<div class="settings-row">
													<span>
														Daydream
													</span>
													<span class="settings-value">
														4.0.0
													</span>
												</div>
												<div class="settings-row">
													<span>
														Made for the open web
													</span>
													<Check size={ 17 } />
												</div>
											</div>
										</Match>
									</Switch>
								</section>
							)
						}
					</For>
				</div>
			</div>
			<Show when={ resetOpen() }>
				<ResetDataDialog
					state={ props.dataReset }
					onReset={ props.onResetAllData }
					onClose={() => setResetOpen( false ) }
				/>
			</Show>
		</main>
	);
};
