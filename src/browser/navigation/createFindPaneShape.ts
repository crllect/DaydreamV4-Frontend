import { createSignal, onCleanup, onMount } from "solid-js";

const roundedPanePath = (
	width: number,
	height: number,
	notchWidth: number,
	notchHeight: number,
	radius: number
) => {
	const left = 0.5;
	const top = 0.5;
	const right = width - 0.5;
	const bottom = height - 0.5;
	const notchX = width - notchWidth;
	const notchY = height - notchHeight;
	return `M ${left + radius} ${top}
		H ${right - radius} A ${radius} ${radius} 0 0 1 ${right} ${top + radius}
		V ${notchY - radius} A ${radius} ${radius} 0 0 1 ${right - radius} ${notchY}
		H ${notchX + radius} A ${radius} ${radius} 0 0 0 ${notchX} ${notchY + radius}
		V ${bottom - radius} A ${radius} ${radius} 0 0 1 ${notchX - radius} ${bottom}
		H ${left + radius} A ${radius} ${radius} 0 0 1 ${left} ${bottom - radius}
		V ${top + radius} A ${radius} ${radius} 0 0 1 ${left + radius} ${top} Z`;
};

export const createFindPaneShape = ( pane: () => HTMLElement ) => {
	const [ path, setPath ] = createSignal( "" );
	onMount(() => {
		const element = pane();
		const bar = element.querySelector<HTMLElement>( ".find-bar" );
		const surface = element.querySelector<HTMLElement>( ".pane-surface" );
		if ( !bar || !surface ) return;

		const update = ( width: number, height: number ) => {
			const style = getComputedStyle( bar );
			const gap = parseFloat(
				getComputedStyle( element ).getPropertyValue( "--find-gap" )
			);
			setPath( roundedPanePath(
				width,
				height,
				parseFloat( style.width ) + gap,
				parseFloat( style.height ) + gap,
				parseFloat( getComputedStyle( surface ).borderTopLeftRadius )
			) );
		};

		update( element.offsetWidth, element.offsetHeight );
		const observer = new ResizeObserver(([ entry ]) => {
			update( entry.contentRect.width, entry.contentRect.height );
		});
		observer.observe( element );
		onCleanup(() => observer.disconnect() );
	});
	return path;
};
