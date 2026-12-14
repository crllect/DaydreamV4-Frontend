import { pageDetails } from "@browser/internalPages/internalPages";
import { getTabPresentation } from "@browser/tabs/model/tabPresentation";
import { type BrowserTab } from "@browser/tabs/model/tabTypes";
import Ellipsis from "lucide-solid/icons/ellipsis";
import Globe from "lucide-solid/icons/globe";
import Pin from "lucide-solid/icons/pin";
import X from "lucide-solid/icons/x";
import { Show, createMemo } from "solid-js";
import { Dynamic } from "solid-js/web";

export const TabContents = ( props: {
	tab: BrowserTab;
	number?: number;
	close?: () => void;
	menu?: ( event: MouseEvent ) => void;
}) => {
	const page = createMemo(() => {
		const presentation = getTabPresentation( props.tab );
		return {
			title: presentation.title,
			icon: presentation.page ? pageDetails( presentation.page ).icon : Globe
		};
	});
	return (
		<>
			<span
				class="tab-favicon"
				classList={{ "tab-number": Boolean( props.number ) }}
			>
				{
					props.number || (
						<Dynamic
							component={ page().icon }
							size={ 15 }
							aria-hidden="true"
						/>
					)
				}
			</span>
			<span class="tab-title">
				{ page().title }
			</span>
			<Show when={ props.tab.pinned }>
				<Pin class="pin-indicator" size={ 11 } />
			</Show>
			<Show when={ props.menu && !props.tab.pinned }>
				<button
					class="tab-menu-button"
					type="button"
					aria-label={ `Actions for ${page().title}` }
					onPointerDown={( event ) => event.stopPropagation() }
					onClick={
						( event ) => {
							event.stopPropagation();
							props.menu?.( event );
						}
					}
				>
					<Ellipsis size={ 13 } />
				</button>
			</Show>
			<Show when={ !props.tab.pinned }>
				{
					props.close
						? (
							<button
								class="tab-close"
								type="button"
								aria-label={ `Close ${page().title}` }
								onPointerDown={( event ) => event.stopPropagation() }
								onClick={
									( event ) => {
										event.stopPropagation();
										props.close?.();
									}
								}
							>
								<X size={ 13 } />
							</button>
						)
						: (
							<span class="ghost-close">
								<X size={ 13 } />
							</span>
						)
				}
			</Show>
		</>
	);
};
