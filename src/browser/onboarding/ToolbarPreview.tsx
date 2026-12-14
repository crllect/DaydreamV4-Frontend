import type { Browser } from "@browser/createBrowser";
import { createBrowserPreview } from "@browser/shared/createBrowserPreview";
import { BrowserShell } from "@components/BrowserShell";
import { BookmarksBar } from "@components/toolbar/BookmarksBar";
import { Show, batch, createEffect } from "solid-js";

export const ToolbarPreview = ( props: { browser: Browser }) => {
	const preview = createBrowserPreview({
		...props.browser,
		appearance: props.browser
	});
	const browser = preview.browser;

	createEffect(() => {
		const toolbar = props.browser.toolbar();
		const vertical = props.browser.vertical();
		const compact = props.browser.compactSidebar();
		batch(() => {
			browser.setToolbar( toolbar );
			browser.setVertical( vertical );
			browser.setCompactSidebar( compact );
		});
	});

	return (
		<div
			class="onboarding-toolbar-preview"
			role="img"
			aria-label="Browser toolbar preview"
		>
			<div inert aria-hidden="true">
				<BrowserShell browser={ browser } class="onboarding-browser">
					<Show when={ browser.toolbar().bookmarksBar }>
						<div class="workspace">
							<div class="page-area">
								<BookmarksBar
									browser={ browser }
									bookmarks={ preview.bookmarks }
								/>
							</div>
						</div>
					</Show>
				</BrowserShell>
			</div>
		</div>
	);
};
