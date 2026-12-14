import type { Menu } from "@browser/browserTypes";
import type { Browser } from "@browser/createBrowser";
import ChevronDown from "lucide-solid/icons/chevron-down";
import ChevronUp from "lucide-solid/icons/chevron-up";
import Plus from "lucide-solid/icons/plus";
import Settings2 from "lucide-solid/icons/settings-2";
import Ungroup from "lucide-solid/icons/ungroup";
import X from "lucide-solid/icons/x";
import { type Accessor, Show } from "solid-js";

export const GroupContextMenu = ( props: {
	browser: Browser;
	current: Accessor<Menu>;
}) => {
	const {
		tabs,
		railTabs,
		vertical,
		tabIndex,
		editGroup,
		toggleGroup,
		newTab,
		newTabBeside,
		ungroup,
		closeTabs
	} = props.browser;

	const group = () => tabIndex().groupsById.get( props.current().id );
	const lastTab = () => railTabs().findLast(( tab ) => tab.groupId === props.current().id );

	return (
		<>
			<div class="popover-heading">
				{ group()?.name || "Group" }
			</div>
			<button
				class="menu-item"
				onClick={() => editGroup( props.current().id ) }
			>
				<Settings2 size={ 15 } />
				Edit group
			</button>
			<button
				class="menu-item"
				onClick={() => toggleGroup( props.current().id ) }
			>
				<Show
					when={ group()?.collapsed }
					fallback={ <ChevronDown size={ 15 } /> }
				>
					<ChevronUp size={ 15 } />
				</Show>
				{ group()?.collapsed ? "Expand group" : "Collapse group" }
			</button>
			<button
				class="menu-item"
				disabled={ !lastTab() }
				onClick={
					() => {
						const tab = lastTab();
						if ( tab ) newTabBeside( tab.id );
					}
				}
			>
				<Plus size={ 15 } />
				{ vertical() ? "New tab below" : "New tab to right" }
			</button>
			<button
				class="menu-item"
				onClick={() => newTab( props.current().id ) }
			>
				<Plus size={ 15 } />
				New tab in group
			</button>
			<div class="menu-divider" />
			<button
				class="menu-item"
				onClick={() => ungroup( props.current().id ) }
			>
				<Ungroup size={ 15 } />
				Ungroup tabs
			</button>
			<button
				class="menu-item"
				onClick={
					() =>
						closeTabs(
							tabs()
								.filter(
									( member ) => member.groupId === props.current().id
								)
								.map(( member ) => member.id )
						)
				}
			>
				<X size={ 15 } />
				Close group
			</button>
		</>
	);
};
