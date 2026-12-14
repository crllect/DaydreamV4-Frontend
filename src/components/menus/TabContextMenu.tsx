import type { Menu } from "@browser/browserTypes";
import type { Browser } from "@browser/createBrowser";
import Bookmark from "lucide-solid/icons/bookmark";
import BookmarkCheck from "lucide-solid/icons/bookmark-check";
import Columns2 from "lucide-solid/icons/columns-2";
import Copy from "lucide-solid/icons/copy";
import FolderPlus from "lucide-solid/icons/folder-plus";
import Pin from "lucide-solid/icons/pin";
import PinOff from "lucide-solid/icons/pin-off";
import Plus from "lucide-solid/icons/plus";
import RotateCw from "lucide-solid/icons/rotate-cw";
import SquareSplitHorizontal from "lucide-solid/icons/square-split-horizontal";
import X from "lucide-solid/icons/x";
import { Show } from "solid-js";
import type { Accessor } from "solid-js";
import { MenuSubmenu } from "./MenuSubmenu";
import { TabGroupMenu } from "./TabGroupMenu";

export const TabContextMenu = ( props: {
	browser: Browser;
	current: Accessor<Menu>;
}) => {
	const {
		vertical,
		tabs,
		newTabBeside,
		newTabInSection,
		openSplitMenu,
		startSplit,
		canStartSplit,
		splitCandidates,
		activeId,
		exitSplit,
		tabIndex,
		isPairMember,
		actionIds,
		pinTab,
		duplicateTab,
		toggleBookmark,
		closeSelection,
		otherTabIds,
		followingTabIds,
		closeOtherTabs,
		closeFollowingTabs,
		setMenu
	} = props.browser;
	const id = () => props.current().id;
	const tab = () => tabIndex().byId.get( id() );
	const count = () => actionIds( id() ).length;
	const selectedPartner = () =>
		count() === 2 ? actionIds( id() ).find(( member ) => member !== id() ) : undefined;
	const canSplit = () => {
		const partner = selectedPartner();
		return partner
			? splitCandidates( id() ).some(( tab ) => tab.id === partner )
			: canStartSplit( id() );
	};
	const splitLabel = () => {
		if ( !selectedPartner() && isPairMember( id() ) ) {
			return "Split with different tab";
		}
		return tabs().length === 2 ? "Split with other tab" : "Split";
	};
	const canSplitWithCurrent = () =>
		count() === 1
		&& tabs().length > 2
		&& splitCandidates( activeId() ).some(( tab ) => tab.id === id() );
	const splitTab = () => {
		const partner = selectedPartner();
		if ( partner ) startSplit( id(), partner );
		else if ( tabs().length === 2 && !isPairMember( id() ) ) {
			const other = splitCandidates( activeId() )[0];
			if ( other ) startSplit( activeId(), other.id );
		} else openSplitMenu( id() );
	};

	return (
		<>
			<div class="popover-heading">
				{ count() > 1 ? `${count()} tabs selected` : tab()?.title }
			</div>
			<button
				class="menu-item"
				disabled={ !tab() }
				onClick={() => newTabBeside( id() ) }
			>
				<Plus size={ 15 } />
				{ vertical() ? "New tab below" : "New tab to right" }
			</button>
			<Show when={ tab()?.pinned || tab()?.groupId }>
				<button
					class="menu-item"
					onClick={() => newTabInSection( id() ) }
				>
					<Plus size={ 15 } />
					{ tab()?.pinned ? "New pinned tab" : "New tab in group" }
				</button>
			</Show>
			<button
				class="menu-item"
				disabled={ !canSplit() }
				onClick={ splitTab }
			>
				<Columns2 size={ 15 } />
				{ splitLabel() }
			</button>
			<Show when={ canSplitWithCurrent() }>
				<button
					class="menu-item"
					onClick={() => startSplit( activeId(), id() ) }
				>
					<Columns2 size={ 15 } />
					Split with current tab
				</button>
			</Show>
			<Show when={ isPairMember( id() ) }>
				<button class="menu-item" onClick={() => exitSplit( id() ) }>
					<SquareSplitHorizontal size={ 15 } />
					Unsplit tabs
				</button>
			</Show>
			<MenuSubmenu
				label="Add tab to group"
				icon={ <FolderPlus size={ 15 } /> }
				disabled={ !tab() }
			>
				<TabGroupMenu
					browser={ props.browser }
					current={ props.current }
				/>
			</MenuSubmenu>
			<div class="menu-divider" />
			<button
				class="menu-item"
				disabled={ !tab() }
				onClick={() => setMenu( undefined ) }
			>
				<RotateCw size={ 15 } />
				Reload
			</button>
			<button
				class="menu-item"
				disabled={ !tab() }
				onClick={() => duplicateTab( id() ) }
			>
				<Copy size={ 15 } />
				Duplicate
			</button>
			<button
				class="menu-item"
				disabled={ !tab() }
				onClick={() => pinTab( id() ) }
			>
				<Show when={ tab()?.pinned } fallback={ <Pin size={ 15 } /> }>
					<PinOff size={ 15 } />
				</Show>
				{ tab()?.pinned ? "Unpin" : "Pin" }
			</button>
			<div class="menu-divider" />
			<button
				class="menu-item"
				disabled={ !tab() }
				onClick={() => toggleBookmark( id(), true ) }
			>
				<Show
					when={ tab()?.bookmarked }
					fallback={ <Bookmark size={ 15 } /> }
				>
					<BookmarkCheck size={ 15 } />
				</Show>
				{ tab()?.bookmarked ? "Remove bookmark" : "Bookmark" }
			</button>
			<div class="menu-divider" />
			<button
				class="menu-item"
				disabled={ !tab() }
				onClick={() => closeSelection( id(), false, true ) }
			>
				<X size={ 15 } />
				{ count() > 1 ? "Close selected tabs" : "Close" }
			</button>
			<button
				class="menu-item"
				disabled={ !otherTabIds( id() ).length }
				onClick={() => closeOtherTabs( id() ) }
			>
				<X size={ 15 } />
				Close other tabs
			</button>
			<button
				class="menu-item"
				disabled={ !followingTabIds( id() ).length }
				onClick={() => closeFollowingTabs( id() ) }
			>
				<X size={ 15 } />
				{ vertical() ? "Close tabs below" : "Close tabs to right" }
			</button>
		</>
	);
};
