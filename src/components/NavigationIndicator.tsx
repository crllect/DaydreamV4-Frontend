import { Show, createSignal, onCleanup, onMount } from "solid-js";

export const NavigationIndicator = (
	props: { container: () => HTMLElement }
) => {
	const [ position, setPosition ] = createSignal<{ top: number; height: number }>();
	onMount(() => {
		const container = props.container();
		const measure = () => {
			const selected = container.querySelector<HTMLElement>(
				".selected"
			);
			if ( !selected ) {
				setPosition( undefined );
				return;
			}
			setPosition({
				top: selected.offsetTop + selected.offsetHeight * .25,
				height: selected.offsetHeight * .5
			});
		};
		const resize = new ResizeObserver( measure );
		const changes = new MutationObserver( measure );
		resize.observe( container );
		changes.observe( container, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: [ "class" ]
		});
		measure();
		onCleanup(() => {
			resize.disconnect();
			changes.disconnect();
		});
	});
	return (
		<Show when={ position() }>
			{
				( value ) => (
					<span
						class="navigation-indicator"
						aria-hidden="true"
						style={
							{
								transform: `translateY(${value().top}px)`,
								height: `${value().height}px`
							}
						}
					/>
				)
			}
		</Show>
	);
};
