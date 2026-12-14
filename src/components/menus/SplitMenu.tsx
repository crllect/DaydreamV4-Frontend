import type { Menu } from "@browser/browserTypes";
import type { Browser } from "@browser/createBrowser";
import { For } from "solid-js";
import type { Accessor } from "solid-js";

export const SplitMenu = ( props: {
	browser: Browser;
	current: Accessor<Menu>;
}) => {
	const { splitCandidates, splitForTab, splitTabNumbers, startSplit } = props.browser;

	return (
		<>
			<div class="popover-heading">
				Split with another tab
			</div>
			<div class="menu-label">
				Choose a tab below or in the tab bar
			</div>
			<div class="split-options">
				<For
					each={ splitCandidates( props.current().id ) }
				>
					{
						( option ) => (
							<button
								class="menu-item"
								classList={
									{
										"split-left": splitForTab( option.id )
											?.left === option
											.id,
										"split-right": splitForTab(
											option.id
										)
											?.right === option.id
									}
								}
								onClick={() => startSplit( props.current().id, option.id ) }
							>
								<span class="tab-number">
									{ splitTabNumbers()?.get( option.id ) }
								</span>
								<span class="menu-tab-title">
									{ option.title }
								</span>
							</button>
						)
					}
				</For>
			</div>
		</>
	);
};
