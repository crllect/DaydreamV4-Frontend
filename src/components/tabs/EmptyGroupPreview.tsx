import type { Browser } from "@browser/createBrowser";
import type { RetainedTabGroup } from "@browser/tabs/model/tabGroupPreview";
import { For } from "solid-js";
import { GroupHeader } from "./GroupHeader";

export const EmptyGroupPreview = ( props: {
	browser: Browser;
	preview: RetainedTabGroup;
}) => (
	<>
		<GroupHeader
			browser={ props.browser }
			group={ props.preview.group }
			anchorTab={ props.preview.members[0]}
			empty={ !props.browser.isDragOverGroup( props.preview.group.id ) }
		/>
		<For each={ props.preview.members }>
			{
				( tab ) => (
					<div
						class="browser-tab grouped empty-group-tab"
						classList={
							{
								"split-member": props.browser.isPairMember( tab.id ),
								"split-selected": props.browser.isPairMember( tab.id )
									&& props.browser.splitSelected( tab.id ),
								"split-left": props
									.browser
									.splitForTab( tab.id )
									?.left === tab.id,
								"split-right": props
									.browser
									.splitForTab( tab.id )
									?.right === tab.id
							}
						}
						style={
							{
								"--groupColor": props
										.browser
										.isDragOverGroup( props.preview.group.id )
									? `var(--group-${props.preview.group.color})`
									: "var(--overlay)"
							}
						}
						data-empty-group-id={ props.preview.group.id }
						aria-hidden="true"
					/>
				)
			}
		</For>
	</>
);
