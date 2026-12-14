import { uiRoot, uiThemeRoots } from "@browser/shared/ui/uiRoot";
import { type Accessor, createEffect, createMemo, createSignal, onCleanup } from "solid-js";

export const reducedMotionEvent = "daydream-motion-change";
const systemMotion = matchMedia( "(prefers-reduced-motion: reduce)" );

export const prefersReducedMotion = () =>
	document.documentElement.hasAttribute( "data-reduced-motion" )
	|| systemMotion.matches;

export const createReducedMotion = ( preference: Accessor<boolean> ) => {
	const media = systemMotion;
	const [ system, setSystem ] = createSignal( media.matches );
	const changed = () => setSystem( media.matches );
	media.addEventListener( "change", changed );
	const reduced = createMemo(() => preference() || system() );
	createEffect(() => {
		for ( const root of uiThemeRoots() ) {
			root.toggleAttribute( "data-reduced-motion", reduced() );
		}
		document.dispatchEvent( new Event( reducedMotionEvent ) );
		if ( reduced() ) {
			for ( const animation of uiRoot().getAnimations() ) {
				if (
					animation.playbackRate !== 0
					&& Number.isFinite( Number(
						animation
							.effect
							?.getComputedTiming()
							.endTime
					) )
				) animation.finish();
				else animation.cancel();
			}
		}
	});
	onCleanup(() => media.removeEventListener( "change", changed ) );
};
