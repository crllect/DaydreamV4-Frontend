import type { Browser } from "@browser/createBrowser";
import { createFindPaneShape } from "@browser/navigation/createFindPaneShape";
import { swapSplit } from "@browser/tabs/model/tabSplit";
import { IconButton } from "@components/IconButton";
import { FindBar } from "@components/frame/FindBar";
import ArrowLeftRight from "lucide-solid/icons/arrow-left-right";
import Earth from "lucide-solid/icons/earth";
import X from "lucide-solid/icons/x";
import { Show, createEffect, createMemo, createSignal, createUniqueId, on } from "solid-js";

const FindPaneOutline = (
	props: { pane: () => HTMLElement; clipId: string }
) => {
	const path = createFindPaneShape( props.pane );
	return (
		<svg class="find-pane-outline" aria-hidden="true">
			<defs>
				<clipPath id={ props.clipId } clipPathUnits="userSpaceOnUse">
					<path d={ path() } />
				</clipPath>
			</defs>
			<path
				d={ path() }
				fill="none"
				stroke="var(--line)"
				stroke-width="1"
			/>
		</svg>
	);
};

export const PagePane = ( props: { browser: Browser; id: string }) => {
	const {
		setActiveId,
		setSplit,
		tabIndex,
		splitPair,
		splitVisible,
		isDragging,
		isActiveTab,
		isDisplayed,
		closeTabs
	} = props.browser;

	const title = createMemo(() =>
		tabIndex().byId.get( props.id )?.title ?? ""
	);
	const snapshot = () => props.browser.navigationSnapshot( props.id );
	const [ findQuery, setFindQuery ] = createSignal( "" );
	const finding = () => props.browser.findOpen() && isActiveTab( props.id );
	const clipId = `find-pane-${createUniqueId()}`;
	let pane!: HTMLElement;
	const pageLoaded = createMemo(
		( loaded ) => loaded || isDisplayed( props.id ),
		false
	);

	const focusPane = () => {
		if ( !isDragging() ) setActiveId( props.id );
	};

	const location = createMemo(() => snapshot().committed.target.url );
	createEffect( on( location, () => setFindQuery( "" ) ) );
	createEffect(() => {
		snapshot();
		if ( isDisplayed( props.id ) ) {
			props.browser.activateNavigation( props.id );
		}
	});

	return (
		<section
			ref={ pane }
			class="page-pane"
			style={{ "--find-pane-clip": `url(#${clipId})` }}
			data-pane-id={ props.id }
			classList={
				{
					"focused-pane": isActiveTab( props.id ),
					"has-find": finding(),
					"background-pane": !isDisplayed( props.id ),
					"left-pane": splitVisible() && splitPair()?.left === props.id,
					"right-pane": splitVisible() && splitPair()?.right === props.id
				}
			}
			onPointerDown={ focusPane }
		>
			<div class="pane-surface">
				<Show when={ splitVisible() }>
					<div class="pane-toolbar">
						<button
							class="pane-title"
							onClick={() => setActiveId( props.id ) }
						>
							<Earth size={ 13 } />
							<span>
								{ title() }
							</span>
						</button>
						<div class="pane-actions">
							<IconButton
								title="Swap split panes"
								onClick={
									() =>
										setSplit(
											( current ) =>
												current && swapSplit( current )
										)
								}
							>
								<ArrowLeftRight size={ 14 } />
							</IconButton>
							<IconButton
								title={ `Close ${title()}` }
								onClick={
									() =>
										closeTabs([ props.id ], false, true )
								}
							>
								<X size={ 14 } />
							</IconButton>
						</div>
					</div>
				</Show>
				<div class="page-frame" aria-busy={ snapshot().loading }>
					<Show when={ pageLoaded() }>
						<iframe
							ref={
								( frame ) =>
									props.browser.attachFrame( props.id, frame )
							}
							class="internal-page-frame"
							classList={
								{
									"is-loading": snapshot().loading
								}
							}
							title={ title() }
						/>
					</Show>
					<Show
						when={ snapshot().error }
					>
						<div class="session-save-error" role="alert">
							{ snapshot().error?.code }:{" "}
							{ snapshot().error?.message }
						</div>
					</Show>
				</div>
			</div>
			<Show when={ finding() }>
				<FindPaneOutline pane={() => pane } clipId={ clipId } />
				<FindBar
					browser={ props.browser }
					tabId={ props.id }
					tabTitle={ title() }
					query={ findQuery() }
					onQueryChange={ setFindQuery }
				/>
			</Show>
		</section>
	);
};
