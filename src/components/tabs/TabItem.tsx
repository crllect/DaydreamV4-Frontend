import type { Browser } from "@browser/createBrowser";
import type { BrowserTab } from "@browser/tabs/model/tabTypes";
import { For, createMemo } from "solid-js";
import { GroupHeader } from "./GroupHeader";
import { TabContents } from "./TabContents";
import { registerElement } from "./registerElement";

export const TabItem = ( item: { browser: Browser; id: string }) => {
	const {
		headersFor,
		tabElements,
		isActiveTab,
		isSelectedTab,
		isPairMember,
		splitSelected,
		splitForTab,
		isDraggedTab,
		isGroupTabDragged,
		isCloseAnchor,
		closeAnchor,
		isTabHidden,
		groupFor,
		beginGesture,
		selectTab,
		startSplit,
		menu,
		openMenu,
		splitTabNumbers,
		closeSelection,
		tabIndex,
		refs
	} = item.browser;

	const clickAllowed = () => performance.now() > refs.suppressClickUntil;

	const tab = createMemo(
		( previous: BrowserTab ) => tabIndex().byId.get( item.id ) ?? previous,
		tabIndex().byId.get( item.id )!
	);

	return (
		<>
			<For each={ headersFor( tab() ) }>
				{
					( group ) => (
						<GroupHeader
							browser={ item.browser }
							group={ group }
							anchorTab={ tab() }
						/>
					)
				}
			</For>
			<div
				ref={( element ) => registerElement( tabElements, item.id, element ) }
				class="browser-tab"
				classList={
					{
						active: isActiveTab( item.id ),
						selected: isSelectedTab( item.id ),
						pinned: Boolean( tab().pinned ),
						grouped: Boolean( groupFor( tab() ) ),
						"split-member": isPairMember( item.id ),
						"split-selected": isPairMember( item.id )
							&& splitSelected( item.id ),
						"split-left": splitForTab( item.id )?.left === item.id,
						"split-right": splitForTab( item.id )?.right === item.id,
						"drag-placeholder": isDraggedTab( item.id )
							|| isGroupTabDragged( item.id )
					}
				}
				style={
					{
						flex: isCloseAnchor( item.id ) ? `0 0 ${closeAnchor()!.width}px` : undefined,
						width: isCloseAnchor( item.id ) ? `${closeAnchor()!.width}px` : undefined,
						display: isTabHidden( tab() ) ? "none" : undefined,
						"--groupColor": `var(--group-${groupFor( tab() )?.color ?? "gray"})`
					}
				}
				data-tab-id={ item.id }
				aria-description={ tab().title }
				onPointerDown={
					( event ) => {
						if ( menu()?.kind !== "split" ) {
							beginGesture( event, tab() );
						}
					}
				}
				onClick={
					( event ) => {
						if ( !clickAllowed() ) return;

						const current = menu();

						if ( current?.kind === "split" ) {
							startSplit( current.id, item.id );
						} else {
							selectTab( item.id, event.shiftKey );
						}
					}
				}
				onContextMenu={( event ) => openMenu( "tab", item.id, event ) }
			>
				<TabContents
					tab={ tab() }
					number={ splitTabNumbers()?.get( item.id ) }
					close={() => closeSelection( item.id, true ) }
					menu={( event ) => openMenu( "tab", item.id, event ) }
				/>
			</div>
		</>
	);
};
