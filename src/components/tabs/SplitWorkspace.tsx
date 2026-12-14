import type { Browser } from "@browser/createBrowser";
import { DevtoolsDock } from "@components/devtools/DevtoolsDock";
import { PagePane } from "@components/frame/PagePane";
import { BookmarksBar } from "@components/toolbar/BookmarksBar";
import { For, Show, createMemo } from "solid-js";

export const SplitWorkspace = ( props: { browser: Browser }) => {
	const { tabs, split, splitVisible, refs, resetRatio, beginResize } = props.browser;
	const paneIds = createMemo(() => tabs().map(( tab ) => tab.id ).toSorted() );

	const bookmarksHandle = ( upper: boolean ) => (
		<button
			type="button"
			class="bookmarks-bar-divider"
			classList={
				{
					"bookmarks-bar-divider-top": upper,
					"bookmarks-bar-divider-collapsed": !props
						.browser
						.toolbar()
						.bookmarksBar
				}
			}
			hidden={
				!upper && !props.browser.toolbar().bookmarksBar && !props
					.browser
					.isBookmarksBarDragging()
			}
			aria-label={ `${props.browser.toolbar().bookmarksBar ? "Hide" : "Show"} bookmarks bar` }
			aria-description={
				`Double click or drag to ${
					props.browser.toolbar().bookmarksBar ? "hide" : "show"
				} the bookmarks bar`
			}
			aria-pressed={ props.browser.toolbar().bookmarksBar }
			onPointerDown={ props.browser.beginBookmarksBarDrag }
			onDblClick={() => props.browser.toggleBookmarksBarFromHandle( upper ) }
			onClick={
				( event ) => {
					if ( event.detail === 0 ) {
						props
							.browser
							.toggleBookmarksBarFromHandle( upper );
					}
				}
			}
			onKeyDown={
				( event ) => {
					if ( event.key !== "Enter" && event.key !== " " ) return;
					event.preventDefault();
					props.browser.toggleBookmarksBarFromHandle( upper );
				}
			}
		>
			<span />
		</button>
	);

	return (
		<div
			class="page-area"
			ref={ refs.content }
			style={{ "--splitRatio": `${( split()?.ratio ?? 0.5 ) * 100}%` }}
		>
			{ bookmarksHandle( true ) }
			<Show when={ props.browser.toolbar().bookmarksBar }>
				<BookmarksBar browser={ props.browser } />
			</Show>
			{ bookmarksHandle( false ) }
			<div
				class="page-panes"
				classList={{ "split-view": splitVisible() }}
			>
				<For each={ paneIds() }>
					{
						( id ) => (
							<PagePane
								browser={ props.browser }
								id={ id }
							/>
						)
					}
				</For>
				<Show when={ splitVisible() }>
					<div
						class="split-divider"
						aria-description="Drag to resize, double click to reset. Hold right click to ignore snapping"
						onDblClick={ resetRatio }
						onPointerDown={ beginResize }
					>
						<span />
					</div>
				</Show>
			</div>
			<DevtoolsDock browser={ props.browser } />
		</div>
	);
};
