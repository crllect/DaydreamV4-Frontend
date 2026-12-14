import { createCustomizationResize } from "@browser/appearance/createCustomizationResize";
import { createBookmarksBar } from "@browser/bookmarks/createBookmarksBar";
import type { BrowserStore } from "@browser/createBrowserStore";
import { createDevtools } from "@browser/devtools/createDevtools";
import { createInternalPages } from "@browser/internalPages/createInternalPages";
import type { NavigationService } from "@browser/navigation/createNavigation";
import { createCornerResize } from "@browser/shared/createCornerResize";
import { createSidebarResize } from "@browser/tabs/createSidebarResize";
import { createTabActions } from "@browser/tabs/createTabActions";
import { createTabAnimation } from "@browser/tabs/createTabAnimation";
import { createTabClosing } from "@browser/tabs/createTabClosing";
import { createTabDragging } from "@browser/tabs/createTabDragging";
import { createTabGroups } from "@browser/tabs/createTabGroups";
import { createTabMenus } from "@browser/tabs/createTabMenus";
import { createTabScrolling } from "@browser/tabs/createTabScrolling";
import { createTabSelection } from "@browser/tabs/createTabSelection";
import { createTabSplit } from "@browser/tabs/createTabSplit";

export const createBrowserController = (
	store: BrowserStore,
	navigation: NavigationService,
	onNewTab?: ( id: string ) => void
) => {
	const animateLayout = createTabAnimation( store );
	const closing = createTabClosing( store, animateLayout, navigation.close );
	const selection = createTabSelection(
		store,
		closing.releaseCloseAnchor,
		onNewTab
	);
	const splitting = createTabSplit( store, closing.releaseCloseAnchor );
	const dragging = createTabDragging(
		store,
		animateLayout,
		closing.releaseCloseAnchor
	);

	const browser = {
		...store,
		devtools: createDevtools( store ),
		...createBookmarksBar( store ),
		...createInternalPages( store, navigation ),
		...closing,
		...selection,
		...createTabActions( store ),
		...createTabGroups( store, selection ),
		...splitting,
		...dragging,
		...createSidebarResize( store, closing.releaseCloseAnchor ),
		customizationResize: createCustomizationResize( store ),
		...createTabMenus( store, splitting.startSplit ),
		updateScrollEdges: createTabScrolling( store )
	};
	return {
		...browser,
		...createCornerResize( store, {
			sidebar: browser.prepareSidebarResize,
			customization: browser.customizationResize.prepareResize,
			split: browser.prepareSplitResize,
			bookmarks: browser.prepareBookmarksBarDrag,
			devtools: browser.devtools.prepareResize
		})
	};
};
