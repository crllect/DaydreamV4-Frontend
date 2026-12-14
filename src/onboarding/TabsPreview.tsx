import { getTabPresentation } from "@browser/tabs/model/tabPresentation";
import { BrowserShell } from "@components/BrowserShell";
import { DevtoolsDock } from "@components/devtools/DevtoolsDock";
import { InternalPage } from "@components/frame/InternalPage";
import { type NewTabController, NewTabPage } from "@components/frame/NewTabPage";
import BrowserMenus from "@components/menus/BrowserMenus";
import { TabDragPreview } from "@components/tabs/TabDragPreview";
import { VerticalTabs } from "@components/tabs/VerticalTabs";
import { BookmarksBar } from "@components/toolbar/BookmarksBar";
import ToolbarCustomization from "@components/toolbar/ToolbarCustomization";
import { For, Show } from "solid-js";
import { createTabsPreview } from "./createTabsPreview";

export const TabsPreview = ( props: { pageController: NewTabController }) => {
	const preview = createTabsPreview( props.pageController );
	const browser = preview.browser;
	return (
		<BrowserShell
			browser={ browser }
			class="onboarding-browser"
			style={ preview.variables() }
		>
			<div class="workspace">
				<VerticalTabs browser={ browser } />
				<div class="page-area" ref={ browser.refs.content }>
					<Show when={ browser.toolbar().bookmarksBar }>
						<BookmarksBar
							browser={ browser }
							bookmarks={ preview.bookmarks }
						/>
					</Show>
					<div
						class="page-panes"
						classList={{ "split-view": browser.splitVisible() }}
					>
						<For each={ browser.displayedIds() }>
							{
								( id ) => {
									const tab = () => browser.tabIndex().byId.get( id )!;
									return (
										<div
											class="page-pane"
											classList={
												{
													"focused-pane": browser.activeId() === id
												}
											}
											onPointerDown={() => browser.selectTab( id ) }
										>
											<div class="pane-surface onboarding-browser-page">
												<Show
													when={
														getTabPresentation(
															tab()
														)
															.page === "newtab"
													}
													fallback={
														<InternalPage
															page={
																getTabPresentation(
																	tab()
																)
																	.page ?? "newtab"
															}
															query={
																new URL(
																	getTabPresentation(
																		tab()
																	)
																		.url
																)
																	.searchParams
																	.get( "q" ) ?? ""
															}
															browser={
																preview
																	.pageController
															}
															onOpenPage={
																browser
																	.openPage
															}
															onShowHelp={() => {}}
															bookmarks={
																preview
																	.bookmarks
															}
														/>
													}
												>
													<NewTabPage
														browser={
															preview
																.pageController
														}
														onNavigate={
															browser
																.openPageInput
														}
													/>
												</Show>
											</div>
										</div>
									);
								}
							}
						</For>
					</div>
					<DevtoolsDock browser={ browser } />
				</div>
				<Show when={ browser.customizing() }>
					<ToolbarCustomization browser={ browser } />
				</Show>
			</div>
			<TabDragPreview browser={ browser } />
			<BrowserMenus browser={ browser } />
		</BrowserShell>
	);
};
