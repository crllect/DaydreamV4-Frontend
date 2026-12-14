import type { Browser } from "@browser/createBrowser";
import BookmarkPlus from "lucide-solid/icons/bookmark-plus";
import EyeOff from "lucide-solid/icons/eye-off";
import FolderPlus from "lucide-solid/icons/folder-plus";

export const BookmarksBarContextMenu = ( props: { browser: Browser }) => (
	<>
		<button
			type="button"
			class="menu-item"
			onClick={() => props.browser.openPage( "bookmarks", "new-bookmark" ) }
		>
			<BookmarkPlus size={ 15 } />
			Add bookmark
		</button>
		<button
			type="button"
			class="menu-item"
			onClick={() => props.browser.openPage( "bookmarks", "new-folder" ) }
		>
			<FolderPlus size={ 15 } />
			New bookmark group
		</button>
		<div class="menu-divider" />
		<button
			type="button"
			class="menu-item"
			onClick={ props.browser.toggleBookmarksBar }
		>
			<EyeOff size={ 15 } />
			Hide bookmarks bar
		</button>
	</>
);
