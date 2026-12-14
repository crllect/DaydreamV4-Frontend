import type { Browser } from "@browser/createBrowser";
import type { BrowserTab, TabGroup } from "@browser/tabs/model/tabTypes";
import ChevronDown from "lucide-solid/icons/chevron-down";
import Ellipsis from "lucide-solid/icons/ellipsis";
import X from "lucide-solid/icons/x";
import { Show } from "solid-js";
import { registerElement } from "./registerElement";

export const GroupHeader = ( header: {
	browser: Browser;
	group: TabGroup;
	anchorTab: BrowserTab;
	empty?: boolean;
}) => {
	const {
		groupElements,
		beginGesture,
		openMenu,
		isDraggedGroup,
		isGroupHoverPending,
		toggleGroup,
		refs
	} = header.browser;

	const clickAllowed = () => performance.now() > refs.suppressClickUntil;
	const compact = () => header.browser.vertical() && header.browser.compactSidebar();

	return (
		<div
			class={ `group-label color-${header.group.color}` }
			ref={( element ) => registerElement( groupElements, header.group.id, element ) }
			onPointerDown={( event ) => beginGesture( event, header.anchorTab, header.group.id ) }
			aria-description="Drag to move group"
			data-group-id={ header.group.id }
			onContextMenu={( event ) => openMenu( "group", header.group.id, event ) }
			classList={
				{
					"empty-group-preview": header.empty,
					"empty-group-centered": header.empty && !compact(),
					"drag-placeholder": isDraggedGroup( header.group.id ),
					"drag-hover-pending": isGroupHoverPending( header.group.id ),
					collapsed: header.group.collapsed
				}
			}
		>
			<Show when={ header.empty && !compact() }>
				<X
					class="group-empty-icon"
					size={ 18 }
					aria-hidden="true"
				/>
			</Show>
			<button
				class="group-toggle"
				aria-label={
					`${header.group.collapsed ? "Expand" : "Collapse"} ${
						header.group.name || "tab group"
					}`
				}
				aria-expanded={ !header.group.collapsed }
				onClick={
					() => {
						if ( clickAllowed() ) toggleGroup( header.group.id );
					}
				}
			>
				<Show when={ compact() }>
					<Show when={ header.empty }>
						<X
							class="group-empty-icon"
							size={ 12 }
							aria-hidden="true"
						/>
					</Show>
					<Show when={ !header.empty }>
						<ChevronDown
							class="group-chevron"
							size={ 12 }
							aria-hidden="true"
						/>
					</Show>
				</Show>
				<Show when={ header.group.name }>
					<span class="group-name">
						{ header.group.name }
					</span>
				</Show>
			</button>
			<button
				class="group-actions"
				onClick={( event ) => openMenu( "group", header.group.id, event ) }
			>
				<Show when={ !header.empty }>
					<Ellipsis size={ 13 } />
				</Show>
			</button>
		</div>
	);
};
