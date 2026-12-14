import { prefersReducedMotion } from "../shared/reducedMotion";

export const animateNavigation = (
	button: HTMLButtonElement,
	direction?: number
) => {
	const icon = button.querySelector( "svg" );

	if ( !icon || !button.isConnected || prefersReducedMotion() ) {
		button.classList.remove( "clicking" );
		return;
	}

	for ( const animation of icon.getAnimations() ) {
		if ( animation.id === "navigationClick" ) {
			animation.onfinish = animation.oncancel = null;
			animation.cancel();
		}
	}

	button.classList.add( "clicking" );
	const animation = icon.animate(
		direction
			? { translate: [ "0px", `${direction}px`, "0px" ]}
			: { rotate: [ "0deg", "360deg" ]},
		{
			duration: direction ? 420 : 450,
			easing: direction ? "ease-in-out" : "cubic-bezier(0.2, 0.8, 0.2, 1)"
		}
	);
	animation.id = "navigationClick";
	animation.onfinish = animation.oncancel = () => button.classList.remove( "clicking" );
};
