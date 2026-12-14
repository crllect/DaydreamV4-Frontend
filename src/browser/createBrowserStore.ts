import type { Drag, Menu } from "@browser/browserTypes";
import { createMemo, createSelector, createSignal } from "solid-js";
import { createLayoutAnimation } from "./shared/createLayoutAnimation";
import type { BrowserSession } from "./shared/data/browserSession";
import { type TabDropTarget, getDragBlocks, getDragSection } from "./tabs/model/tabDragging";
import { type RetainedTabGroup, getEmptyTabGroups, getRetainedTabGroups } from "./tabs/model/tabGroupPreview";
import { moveTabsToGroup } from "./tabs/model/tabGroups";
import { getTabIndex } from "./tabs/model/tabIndex";
import { getRailTabs, getSplitCandidates } from "./tabs/model/tabSplit";
import { type BrowserTab, type GroupColor, type SplitPair, type SplitView, type TabGroup } from "./tabs/model/tabTypes";

const EMPTY_GROUPS: TabGroup[] = [];
const EMPTY_RETAINED_GROUPS: RetainedTabGroup[] = [];

type CloseAnchor = {
	id: string;
	width: number;
	x: number;
	terminalWidth?: number;
};

export const createBrowserStore = (
	saved: BrowserSession
) => {
	const refs = {
		tabList: undefined as HTMLDivElement | undefined,
		content: undefined as HTMLDivElement | undefined,
		suppressClickUntil: 0
	};
	const [ tabs, setTabs ] = createSignal( saved.tabs );
	const [ groups, setGroups ] = createSignal( saved.groups );
	const [ activeId, updateActiveId ] = createSignal( saved.activeId );

	const [ vertical, updateVertical ] = createSignal( saved.vertical );
	const [ compactSidebar, updateCompactSidebar ] = createSignal(
		saved.compactSidebar
	);
	const [ sidebarWidth, setSidebarWidth ] = createSignal(
		saved.sidebarWidth
	);
	const [ isResizing, setIsResizing ] = createSignal( false );
	const [ splits, updateSplits ] = createSignal( saved.splits );
	const splitsById = createMemo(() =>
		new Map(
			splits().flatMap(( pair ) =>
				[
					[ pair.left, pair ],
					[ pair.right, pair ]
				] as const
			)
		)
	);
	const splitForTab = ( id: string ) => splitsById().get( id );
	const split = createMemo(() => splitForTab( activeId() ) );

	const [ closeAnchor, setCloseAnchor ] = createSignal<CloseAnchor>();
	const [ closeOffset, setCloseOffset ] = createSignal( 0 );
	const [ closeScrollEnd, setCloseScrollEnd ] = createSignal( 0 );
	const [ scrollEdges, setScrollEdges ] = createSignal({
		start: false,
		end: false
	});

	const [ drag, setDrag ] = createSignal<Drag>();
	const [ hoveredGroupId, setHoveredGroupId ] = createSignal<string>();
	const [ dragOverGroupIds, setDragOverGroupIds ] = createSignal(
		new Set<string>(),
		{
			equals: ( previous, next ) =>
				previous.size === next.size
				&& [ ...previous ].every(( id ) => next.has( id ) )
		}
	);
	const [ dragExpandedGroupIds, setDragExpandedGroupIds ] = createSignal(
		new Set<string>()
	);
	const [ menu, setMenu ] = createSignal<Menu>();
	const [ toolbar, updateToolbar ] = createSignal( saved.toolbar );
	const [ browserPreferences, setBrowserPreferences ] = createSignal(
		saved.preferences
	);
	const [ theme, setTheme ] = createSignal( saved.theme );
	const [ newTabPreferences, setNewTabPreferences ] = createSignal(
		saved.newTab
	);
	const [ customization, setCustomization ] = createSignal(
		saved.customization
	);
	const [ customizing, updateCustomizing ] = createSignal( false );
	const [ customizationWidth, setCustomizationWidth ] = createSignal( 300 );

	const [ selectedIds, setSelectedIds ] = createSignal(
		new Set([ saved.activeId ])
	);
	const [ dropTarget, setDropTarget ] = createSignal<TabDropTarget | undefined>(
		undefined,
		{
			equals: ( previous, next ) =>
				Boolean( previous ) === Boolean( next )
				&& previous?.groupId === next?.groupId
				&& previous?.afterId === next?.afterId
				&& previous?.beforeId === next?.beforeId
				&& previous?.beforeGroupId === next?.beforeGroupId
				&& previous?.afterGroupId === next?.afterGroupId
		}
	);

	const [ groupName, setGroupName ] = createSignal( "" );
	const [ groupColor, setGroupColor ] = createSignal<GroupColor>( "blue" );

	const motion = createLayoutAnimation(
		() => refs.content?.closest<HTMLElement>( ".browser-shell" ) ?? undefined,
		() => Boolean( drag() ),
		() =>
			!customizing() || Boolean(
				refs.content?.parentElement?.querySelector(
					".toolbar-customization"
				)
			)
	);
	const setToolbar = motion.wrapSetter(
		toolbar,
		updateToolbar,
		( previous, next ) => previous.bookmarksBar !== next.bookmarksBar
	);
	const setBookmarksBarVisible = (
		visible: boolean,
		direction?: "up" | "down"
	) => {
		if ( toolbar().bookmarksBar === visible ) return;
		motion.prepareBookmarksBar( direction );
		setToolbar(( current ) => ({ ...current, bookmarksBar: visible }));
	};
	const setVertical = motion.wrapSetter( vertical, updateVertical );
	const setCompactSidebar = motion.wrapSetter(
		compactSidebar,
		updateCompactSidebar
	);
	const setCustomizing = motion.wrapSetter( customizing, updateCustomizing );
	const setSplits = motion.wrapSetter(
		splits,
		updateSplits,
		( previous, next ) =>
			previous.length !== next.length || previous.some(
				( pair, index ) =>
					pair.left !== next[index]?.left
					|| pair.right !== next[index]?.right
			),
		{ panes: false }
	);
	const setSplit = (
		update: ( current: SplitView | undefined ) => SplitView | undefined
	) => {
		const current = split();
		const next = update( current );
		if ( current === next ) return next;
		setSplits(( pairs ) =>
			pairs.flatMap(( pair ) => pair === current ? ( next ? [ next ] : [] ) : [ pair ])
		);
		return next;
	};

	const setActiveId = motion.wrapSetter(
		activeId,
		updateActiveId,
		( previous, next ) => splitForTab( previous ) !== splitForTab( next ),
		{ panes: false }
	);

	const tabElements = new Map<string, HTMLElement>();
	const groupElements = new Map<string, HTMLElement>();

	const splitPair = createMemo<SplitPair | undefined>(
		() => {
			const current = split();

			return current ? { left: current.left, right: current.right } : undefined;
		},
		undefined,
		{
			equals: ( previous, next ) =>
				previous?.left === next?.left && previous?.right === next?.right
		}
	);

	const splitPairs = createMemo<SplitPair[]>(
		() => splits().map(({ left, right }) => ({ left, right })),
		[],
		{
			equals: ( previous, next ) =>
				previous.length === next.length && previous.every(
					( pair, index ) =>
						pair.left === next[index].left && pair
								.right === next[index].right
				)
		}
	);

	const railTabs = createMemo(() => getRailTabs( tabs(), splitPairs() ) );
	const splitCandidates = ( id: string ) => getSplitCandidates( railTabs(), id, splitPairs() );
	const splitTabNumbers = createMemo(() =>
		menu()?.kind === "split"
			? new Map(
				splitCandidates( menu()!.id ).map(( tab, index ) => [
					tab.id,
					index + 1
				])
			)
			: undefined
	);
	const tabIndex = createMemo(() => getTabIndex( tabs(), groups(), railTabs(), splitPairs() ) );
	const draggedIds = createMemo(() => drag()?.ids );
	const retainGroups = createMemo(() =>
		Boolean( drag() && !drag()!.groupId && !drag()!.dropping )
	);
	const retainedGroups = createMemo(() =>
		retainGroups()
			? getRetainedTabGroups( railTabs(), groups(), draggedIds() ?? [] )
			: EMPTY_RETAINED_GROUPS
	);
	const tabStripLayout = createMemo(() => {
		const destination = dropTarget();
		const ids = draggedIds();
		const expanded = dragExpandedGroupIds();
		const retained = retainedGroups();

		if (( !destination || !ids?.length ) && !expanded.size ) {
			return {
				tabs: railTabs(),
				index: tabIndex(),
				movingIds: ids,
				retainedGroups: retained,
				emptyGroups: EMPTY_RETAINED_GROUPS
			};
		}

		const preview = destination && ids?.length
			? moveTabsToGroup(
				tabs(),
				groups(),
				ids,
				destination.groupId,
				destination.afterId,
				destination.beforeId,
				splitPairs(),
				destination
			)
			: tabs();
		const rail = getRailTabs( preview, splitPairs() );
		const previewGroups = groups().map(( group ) =>
			expanded.has( group.id ) && group.collapsed ? { ...group, collapsed: false } : group
		);

		return {
			tabs: rail.map(( tab ) => tabIndex().byId.get( tab.id )! ),
			index: getTabIndex( preview, previewGroups, rail, splitPairs() ),
			movingIds: ids,
			retainedGroups: retained,
			emptyGroups: getEmptyTabGroups( retained, preview )
		};
	});

	const isPairMember = ( id: string ) => Boolean( splitForTab( id ) );

	const splitVisible = createMemo(() => Boolean( split() ) );

	const splitSelected = ( id: string ) => {
		const pair = splitForTab( id );
		return Boolean(
			pair && (
				pair.left === activeId()
				|| pair.right === activeId()
				|| selectedIds().has( pair.left )
				|| selectedIds().has( pair.right )
			)
		);
	};

	const canStartSplit = ( id: string ) => splitCandidates( id ).length > 0;

	const isTabHidden = ( tab: BrowserTab ) => tabStripLayout().index.hiddenIds.has( tab.id );

	const visibleTabs = createMemo(() => railTabs().filter(( tab ) => !isTabHidden( tab ) ) );

	const groupLabel = ( group: TabGroup ) => tabIndex().groupLabels.get( group.id ) ?? "Group";

	const groupFor = ( tab: BrowserTab ) =>
		tabStripLayout().index.groupsById.get(
			tabStripLayout().index.byId.get( tab.id )?.groupId ?? ""
		);

	const headersFor = ( tab: BrowserTab ) =>
		tabStripLayout().index.headersById.get( tab.id ) ?? EMPTY_GROUPS;

	const displayedIds = createMemo(() =>
		splitVisible() ? [ splitPair()!.left, splitPair()!.right ] : [ activeId() ]
	);
	const isDisplayed = createSelector(
		displayedIds,
		( id: string, ids ) => ids.includes( id )
	);
	const isDragging = createMemo(() => Boolean( drag() ) );
	const isTabMoving = createMemo(() => Boolean( drag() && !drag()!.dropping ) );
	const isCloseAnchor = createSelector(() => closeAnchor()?.id );
	const isActiveTab = createSelector( activeId );
	const isSelectedTab = createSelector(
		selectedIds,
		( id: string, ids ) => ids.has( id )
	);
	const draggedGroupId = createMemo(() => drag()?.groupId );
	const isDraggedGroup = createSelector( draggedGroupId );
	const isGroupHoverPending = createSelector( hoveredGroupId );
	const isDragOverGroup = createSelector<Set<string>, string>(
		dragOverGroupIds,
		( id, ids ) => ids.has( id )
	);
	const draggingBlocks = createMemo(() =>
		draggedGroupId() ? getDragBlocks( railTabs(), splitPairs() ) : []
	);

	const draggedBlockIds = createMemo(() => {
		const block = draggingBlocks().find(( block ) =>
			block.some(( tab ) => tab.groupId === draggedGroupId() )
		);

		return new Set( block?.map(( tab ) => tab.id ) );
	});

	const isGroupTabDragged = createSelector(
		draggedBlockIds,
		( id: string, ids ) => ids.has( id )
	);
	const draggedTab = createMemo(() => drag()?.tab );
	const movingIds = createMemo(() => new Set( draggedIds() ) );
	const isDraggedTab = createSelector(
		movingIds,
		( id: string, ids ) => ids.has( id )
	);

	const draggingSection = createMemo(() => {
		const tab = draggedTab();
		const pinned = draggedIds()?.some(( id ) => tabIndex().byId.get( id )?.pinned );

		return tab && pinned
			? getDragSection(
				tab.groupId || tab.pinned ? visibleTabs() : railTabs(),
				tab,
				splitPairs(),
				movingIds()
			)
			: [];
	});

	const personalizeBrowser = () => {
		if ( isDragging() ) return;

		setMenu( undefined );
		setCustomizing( true );
	};

	const actionIds = ( id: string ) => selectedIds().has( id ) ? [ ...selectedIds() ] : [ id ];

	const expandGroups = ( ids: Set<string | undefined> ) =>
		setGroups(( current ) =>
			current.map(( group ) =>
				ids.has( group.id ) && group.collapsed ? { ...group, collapsed: false } : group
			)
		);

	const pruneGroups = ( currentTabs = tabs() ) => {
		const used = new Set( currentTabs.map(( tab ) => tab.groupId ) );
		setGroups(( current ) => {
			const next = current.filter(( group ) => used.has( group.id ) );

			return next.length === current.length ? current : next;
		});
	};

	return {
		refs,
		tabs,
		setTabs,
		groups,
		setGroups,
		activeId,
		setActiveId,
		vertical,
		setVertical,
		compactSidebar,
		setCompactSidebar,
		sidebarWidth,
		setSidebarWidth,
		isResizing,
		setIsResizing,
		split,
		setSplit,
		splits,
		setSplits,
		splitForTab,
		closeAnchor,
		setCloseAnchor,
		closeOffset,
		setCloseOffset,
		closeScrollEnd,
		setCloseScrollEnd,
		scrollEdges,
		setScrollEdges,
		drag,
		setDrag,
		hoveredGroupId,
		setHoveredGroupId,
		setDragOverGroupIds,
		dragExpandedGroupIds,
		setDragExpandedGroupIds,
		menu,
		setMenu,
		toolbar,
		setToolbar,
		setBookmarksBarVisible,
		browserPreferences,
		setBrowserPreferences,
		theme,
		setTheme,
		newTabPreferences,
		setNewTabPreferences,
		customization,
		setCustomization,
		customizing,
		setCustomizing,
		customizationWidth,
		setCustomizationWidth,
		personalizeBrowser,
		selectedIds,
		setSelectedIds,
		dropTarget,
		setDropTarget,
		groupName,
		setGroupName,
		groupColor,
		setGroupColor,
		tabElements,
		groupElements,
		splitPair,
		railTabs,
		tabStripLayout,
		splitTabNumbers,
		splitCandidates,
		tabIndex,
		isPairMember,
		splitVisible,
		splitSelected,
		canStartSplit,
		isTabHidden,
		visibleTabs,
		groupLabel,
		groupFor,
		headersFor,
		displayedIds,
		isDisplayed,
		isDragging,
		isTabMoving,
		isCloseAnchor,
		isActiveTab,
		isSelectedTab,
		isDraggedGroup,
		isGroupHoverPending,
		isDragOverGroup,
		draggingBlocks,
		isGroupTabDragged,
		isDraggedTab,
		draggingSection,
		actionIds,
		expandGroups,
		pruneGroups
	};
};

export type BrowserStore = ReturnType<typeof createBrowserStore>;
