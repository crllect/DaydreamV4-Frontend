import type { Browser } from "@browser/createBrowser";
import { ResetDataDialog } from "@components/frame/ResetDataDialog";
import { Logo } from "@components/logo";
import { HorizontalTabs } from "@components/tabs/HorizontalTabs";
import { BrowserToolbar } from "@components/toolbar/BrowserToolbar";
import { LayoutControls } from "@components/toolbar/LayoutControls";
import { type JSX, Show } from "solid-js";

export const BrowserShell = (
	props: {
		browser: Browser;
		class?: string;
		style?: JSX.CSSProperties;
		children: JSX.Element;
	}
) => {
	const browser = props.browser;
	const { vertical, compactSidebar, toolbar } = browser;
	const topLeftLayoutControls = () =>
		toolbar().tabLayoutTopLeft && ( toolbar().tabLayout || vertical() );
	const cornerControlCount = () =>
		( toolbar().logo ? 1 : 0 )
		+ ( topLeftLayoutControls() ? vertical() && toolbar().tabLayout ? 2 : 1 : 0 );
	return (
		<main
			class={ `browser-shell ${props.class ?? ""}` }
			classList={
				{
					"vertical-layout": vertical(),
					"horizontal-layout": !vertical(),
					"compact-sidebar": compactSidebar(),
					"is-sidebar-resizing": browser.isSidebarResizing(),
					"is-customization-resizing": browser
						.customizationResize
						.isResizing(),
					"is-corner-resizing": browser.isCornerResizing(),
					"is-devtools-resizing": browser.devtools.isResizing(),
					"is-bookmarks-bar-dragging": browser.isBookmarksBarDragging(),
					"has-browser-corner": cornerControlCount() > 0
				}
			}
			style={
				{
					...props.style,
					"--browser-corner-control-count": cornerControlCount()
				}
			}
		>
			<div class="tabbar-background" aria-hidden="true" />
			<div class="toolbar-background" aria-hidden="true" />
			<Show when={ cornerControlCount() > 0 }>
				<div class="browser-corner">
					<Show when={ toolbar().logo }>
						<span class="logo" role="img" aria-label="Logo">
							<Logo size={ 24 } />
						</span>
					</Show>
					<Show when={ topLeftLayoutControls() }>
						<LayoutControls browser={ browser } />
					</Show>
				</div>
			</Show>
			<HorizontalTabs browser={ browser } />
			<BrowserToolbar browser={ browser } />
			{ props.children }
			<Show when={ browser.dataReset().phase !== "idle" }>
				<ResetDataDialog
					state={ browser.dataReset() }
					onReset={ browser.resetAllData }
					onClose={() => {}}
				/>
			</Show>
		</main>
	);
};
