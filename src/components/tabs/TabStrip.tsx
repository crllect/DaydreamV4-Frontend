import type { Browser } from "@browser/createBrowser";
import type { RetainedTabGroup } from "@browser/tabs/model/tabGroupPreview";
import { For, Show, createMemo, onCleanup, onMount } from "solid-js";
import { EmptyGroupPreview } from "./EmptyGroupPreview";
import { TabItem } from "./TabItem";

const WHEEL_LINE_HEIGHT = 16;

export const TabStrip = ( props: { browser: Browser }) => {
	const {
		vertical,
		closeAnchor,
		closeOffset,
		closeScrollEnd,
		scrollEdges,
		tabStripLayout,
		refs,
		updateScrollEdges
	} = props.browser;

	const stripTabIds = createMemo(() => {
		if ( vertical() ) {
			return {
				pinned: [],
				regular: tabStripLayout().tabs.map(( tab ) => tab.id )
			};
		}

		const pinned: string[] = [];
		const regular: string[] = [];

		for ( const tab of tabStripLayout().tabs ) {
			( tab.pinned ? pinned : regular ).push( tab.id );
		}

		return { pinned, regular };
	});

	const emptyGroupsByAnchor = createMemo(() => {
		const layout = tabStripLayout();
		const destination = props.browser.dropTarget();
		const moving = new Set( layout.movingIds );
		const lastStationary = layout.tabs.findLastIndex(( tab ) => !moving.has( tab.id ) );
		const tailAnchor = layout.tabs[lastStationary + 1]?.id;
		const anchors = new Map<string | undefined, RetainedTabGroup[]>();

		for ( const preview of layout.emptyGroups ) {
			const id = destination?.beforeGroupId === preview.group.id
				? preview.beforeId
				: destination?.afterGroupId === preview.group.id
				? layout.tabs.find(( tab ) => moving.has( tab.id ) )?.id
				: preview.beforeId ?? tailAnchor;
			const groups = anchors.get( id ) ?? [];
			groups.push( preview );
			anchors.set( id, groups );
		}

		return anchors;
	});
	const emptyGroupsBefore = ( id?: string ) => emptyGroupsByAnchor().get( id );
	const scrollWithWheel = ( event: WheelEvent ) => {
		const list = event.currentTarget as HTMLElement;

		if (
			vertical()
			|| event.shiftKey
			|| event.ctrlKey
			|| Math.abs( event.deltaX ) >= Math.abs( event.deltaY )
			|| list.scrollWidth <= list.clientWidth
		) return;

		event.preventDefault();
		list.scrollLeft += event.deltaMode === WheelEvent.DOM_DELTA_LINE
			? event.deltaY * WHEEL_LINE_HEIGHT
			: event.deltaY;
	};
	const observer = new ResizeObserver( updateScrollEdges );
	onMount(() => {
		observer.observe( refs.tabList! );
		updateScrollEdges();
	});
	onCleanup(() => observer.disconnect() );

	const TabList = () => (
		<div
			class="tab-list"
			ref={ refs.tabList }
			onScroll={ updateScrollEdges }
			onWheel={ scrollWithWheel }
			classList={
				{
					"can-scroll-start": scrollEdges().start,
					"can-scroll-end": scrollEdges().end
				}
			}
			style={
				{
					"--closeTabOffset": `${closeOffset()}px`,
					"--closeTabFlex": closeAnchor()?.terminalWidth
						? `0 0 ${closeAnchor()!.terminalWidth}px`
						: undefined,
					"--closeTabWidth": closeAnchor()?.terminalWidth
						? `${closeAnchor()!.terminalWidth}px`
						: undefined
				}
			}
		>
			<For each={ stripTabIds().regular }>
				{
					( id ) => (
						<>
							<For each={ emptyGroupsBefore( id ) }>
								{
									( preview ) => (
										<EmptyGroupPreview
											browser={ props.browser }
											preview={ preview }
										/>
									)
								}
							</For>
							<TabItem browser={ props.browser } id={ id } />
						</>
					)
				}
			</For>
			<For each={ emptyGroupsBefore() }>
				{
					( preview ) => (
						<EmptyGroupPreview
							browser={ props.browser }
							preview={ preview }
						/>
					)
				}
			</For>
			<Show when={ closeAnchor() && closeScrollEnd() > 0 }>
				<span
					class="close-scroll-space"
					style={{ left: `${closeScrollEnd() - 1}px` }}
				/>
			</Show>
		</div>
	);

	const ScrollableTabs = () => (
		<div class="tab-scroll-shadow">
			<TabList />
		</div>
	);

	return (
		<Show
			when={ !vertical() }
			fallback={ <ScrollableTabs /> }
		>
			<div class="tab-rail">
				<Show when={ stripTabIds().pinned.length }>
					<div class="pinned-tabs">
						<For each={ stripTabIds().pinned }>
							{
								( id ) => (
									<TabItem
										browser={ props.browser }
										id={ id }
									/>
								)
							}
						</For>
					</div>
				</Show>
				<ScrollableTabs />
			</div>
		</Show>
	);
};
