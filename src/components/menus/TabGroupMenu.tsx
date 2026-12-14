import type { Menu } from "@browser/browserTypes";
import type { Browser } from "@browser/createBrowser";
import FolderPlus from "lucide-solid/icons/folder-plus";
import Ungroup from "lucide-solid/icons/ungroup";
import { type Accessor, For, Show } from "solid-js";

export const TabGroupMenu = (
	props: { browser: Browser; current: Accessor<Menu> }
) => {
	const { groups, createGroup, changeTab, tabIndex, groupLabel } = props.browser;
	const tab = () => tabIndex().byId.get( props.current().id );

	return (
		<>
			<button
				class="menu-item"
				role="menuitem"
				onClick={() => createGroup( props.current().id ) }
			>
				<FolderPlus size={ 15 } />
				New group
			</button>
			<Show when={ groups().length }>
				<div class="menu-divider" />
				<For each={ groups() }>
					{
						( group ) => (
							<button
								class="menu-item"
								role="menuitem"
								onClick={
									() =>
										changeTab( props.current().id, {
											groupId: group.id,
											pinned: false
										})
								}
							>
								<span
									class={ `color-swatch color-${group.color}` }
								/>
								<span class="menu-tab-title">
									{ groupLabel( group ) }
								</span>
								<Show when={ tab()?.groupId === group.id }>
									<span class="selected-marker">
										✓
									</span>
								</Show>
							</button>
						)
					}
				</For>
			</Show>
			<Show when={ tab()?.groupId }>
				<div class="menu-divider" />
				<button
					class="menu-item"
					role="menuitem"
					onClick={
						() =>
							changeTab( props.current().id, {
								groupId: undefined
							})
					}
				>
					<Ungroup size={ 15 } />
					Remove from group
				</button>
			</Show>
		</>
	);
};
