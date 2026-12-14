import { uiThemeRoots } from "@browser/shared/ui/uiRoot";
type UiMetric =
	| "popoverEdge"
	| "popoverGap"
	| "popoverPadding"
	| "suggestionsHeight"
	| "submenuOpenDelay"
	| "submenuCloseDelay"
	| "typeaheadDelay"
	| "tooltipDelay"
	| "tooltipOffset";

export const readUiMetric = (
	name: UiMetric,
	element: Element = uiThemeRoots().at( -1 )!
) => {
	const view = element.ownerDocument.defaultView!;
	const raw = view
		.getComputedStyle( element )
		.getPropertyValue( `--ui-${name}` )
		.trim();
	const value = parseFloat( raw )
		* ( raw.endsWith( "s" ) && !raw.endsWith( "ms" ) ? 1000 : 1 );
	if ( !Number.isFinite( value ) ) {
		throw new Error( `Missing UI token: ${name}` );
	}
	return value;
};
