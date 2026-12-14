import { installUiStyles } from "@browser/shared/ui/uiRoot";
import { uiBody } from "@browser/shared/ui/uiRoot";
import { Wordmark } from "@components/Wordmark";
import X from "lucide-solid/icons/x";
import { type JSX, For, Show, createEffect, createSignal, onCleanup, onMount } from "solid-js";
import { Portal } from "solid-js/web";
import { type HighlightId, highlights } from "./highlights";
import styles from "./onboarding.scss?inline";
import { hasSeenOnboarding, saveOnboarding } from "./progress";

installUiStyles( "onboarding", styles );

if ( import.meta.hot ) {
	import.meta.hot.accept( "./onboarding.scss?inline", ( module ) => {
		if ( module ) installUiStyles( "onboarding", module.default );
	});
}

const Onboarding = (
	props: {
		request: number;
		onClose?: () => void;
		renderFeature: ( feature: HighlightId ) => JSX.Element;
	}
) => {
	const [ stage, setStage ] = createSignal<"welcome" | "tour" | "ready">(
		"welcome"
	);
	const [ index, setIndex ] = createSignal( 0 );
	const [ opened, setOpened ] = createSignal( false );
	const step = () => {
		switch ( stage() ) {
			case "welcome":
				return {
					id: "welcome" as const,
					title: "Welcome to Daydream!",
					description: "Hi! I hope you're enjoying your day(dream)",
					hint:
						"Try Daydream's real controls as you go, or just choose Next. Your choices apply to your browser. Revisit anytime in Settings → Help."
				};
			case "ready":
				return {
					id: "ready" as const,
					title: "Join the discord for support!",
					description:
						"You're ready to Daydream. Open a tab, pick a theme, and make a little space for whatever comes next.",
					hint:
						"You can change these choices anytime in Settings and replay this tour from Settings → Help."
				};
			case "tour":
				return highlights[index()];
		}
	};
	let dialog!: HTMLDialogElement;
	const open = () => {
		setStage( "welcome" );
		setIndex( 0 );
		setOpened( true );
		saveOnboarding( "dismissed" );
		if ( !dialog.open ) dialog.showModal();
	};
	const next = () => {
		switch ( stage() ) {
			case "welcome":
				setStage( "tour" );
				break;
			case "tour":
				if ( index() === highlights.length - 1 ) setStage( "ready" );
				else setIndex(( value ) => value + 1 );
				break;
			case "ready":
				saveOnboarding( "completed" );
				dialog.close();
				break;
		}
	};
	const back = () => {
		if ( stage() === "ready" ) setStage( "tour" );
		else if ( index() === 0 ) setStage( "welcome" );
		else setIndex(( value ) => value - 1 );
	};
	onMount(() => {
		if ( !hasSeenOnboarding() ) open();
	});
	createEffect(() => {
		if ( props.request > 0 ) open();
	});
	onCleanup(() => dialog.close() );

	return (
		<Portal mount={ uiBody() }>
			<dialog
				ref={ dialog }
				class="onboarding-dialog"
				onClose={
					() => {
						setOpened( false );
						props.onClose?.();
					}
				}
				aria-labelledby="onboarding-title"
				aria-describedby="onboarding-description"
			>
				<header class="onboarding-heading">
					<Wordmark />
					<button
						type="button"
						aria-label="Close tour"
						onClick={() => dialog.close() }
					>
						<X size={ 18 } />
					</button>
				</header>
				<div class="onboarding-highlight" data-highlight={ step().id }>
					<Show
						when={
							opened()
								&& stage() === "tour"
								&& highlights[index()].id
						}
						keyed
					>
						{( feature ) => props.renderFeature( feature ) }
					</Show>
					<Show when={ step() } keyed>
						{
							( highlight ) => (
								<div
									class="onboarding-copy"
									aria-live="polite"
									aria-atomic="true"
								>
									<h2 id="onboarding-title">
										{ highlight.title }
									</h2>
									<p id="onboarding-description">
										{ highlight.description }
									</p>
									<p class="onboarding-hint">
										{ highlight.hint }
									</p>
								</div>
							)
						}
					</Show>
				</div>
				<footer class="onboarding-footer">
					<Show when={ stage() === "tour" }>
						<div
							class="onboarding-progress"
							aria-label={ `${index() + 1} of ${highlights.length}` }
						>
							<For each={ highlights }>
								{
									( _, position ) => (
										<i
											classList={
												{
													current: position() === index()
												}
											}
										/>
									)
								}
							</For>
							<span>
								{ index() + 1 } / { highlights.length }
							</span>
						</div>
					</Show>
					<div class="onboarding-actions">
						<Show
							when={ stage() !== "welcome" }
							fallback={
								<button
									type="button"
									onClick={() => dialog.close() }
								>
									Skip for now
								</button>
							}
						>
							<button type="button" onClick={ back }>
								Back
							</button>
						</Show>
						<button
							type="button"
							class="onboarding-next"
							autofocus
							onClick={ next }
						>
							{
								stage() === "welcome"
									? "Get started"
									: stage() === "ready"
									? "Start browsing"
									: "Next"
							}
						</button>
					</div>
				</footer>
			</dialog>
		</Portal>
	);
};
export default Onboarding;
