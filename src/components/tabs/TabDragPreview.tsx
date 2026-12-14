import type { Browser } from "@browser/createBrowser";
import ChevronDown from "lucide-solid/icons/chevron-down";
import Ellipsis from "lucide-solid/icons/ellipsis";
import { Index, Show } from "solid-js";
import { TabContents } from "./TabContents";

export const TabDragPreview = ( props: { browser: Browser }) => {
	const { drag, tabIndex, isPairMember } = props.browser;

	return (
		<Show when={ drag() }>
			{
				( state ) => {
					const group = () => tabIndex().groupsById.get( state().groupId ?? "" );

					return (
						<>
							<div
								class={
									state().groupId
										? `drag-ghost group-label color-${group()?.color ?? "gray"}`
										: "drag-ghost browser-tab active"
								}
								classList={
									{
										dropping: state().dropping,
										collapsed: Boolean( group()?.collapsed ),
										pinned: Boolean( state().tab.pinned ),
										"split-member": isPairMember( state().tab.id )
									}
								}
								style={
									{
										width: `${state().width}px`,
										height: `${state().height}px`,
										transform: `translate3d(${state().x}px, ${state().y}px, 0)`
									}
								}
							>
								<Show
									when={ state().groupId }
									fallback={ <TabContents tab={ state().tab } /> }
								>
									<span class="group-toggle">
										<Show
											when={
												props.browser.vertical()
													&& props.browser.compactSidebar()
											}
										>
											<ChevronDown
												class="group-chevron"
												size={ 12 }
												aria-hidden="true"
											/>
										</Show>
										<Show when={ group()?.name }>
											<span class="group-name">
												{ group()?.name }
											</span>
										</Show>
									</span>
									<span class="group-actions">
										<Ellipsis size={ 13 } />
									</span>
								</Show>
							</div>
							<Index each={ state().companions }>
								{
									( companion ) => (
										<div
											class="drag-ghost browser-tab active"
											classList={
												{
													dropping: state().dropping,
													pinned: Boolean(
														companion().tab.pinned
													),
													"split-member": isPairMember(
														companion().tab.id
													)
												}
											}
											style={
												{
													width: `${companion().width}px`,
													height: `${companion().height}px`,
													transform: `translate3d(${
														state().x + companion().offsetX
													}px, ${state().y + companion().offsetY}px, 0)`
												}
											}
										>
											<TabContents tab={ companion().tab } />
										</div>
									)
								}
							</Index>
						</>
					);
				}
			}
		</Show>
	);
};
