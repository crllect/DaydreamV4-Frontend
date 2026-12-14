import { mixColor, perceivedLightness } from "@browser/appearance/colorContrast";

const translucentColor = ( color: string, opacity: number ) =>
	`${color}${Math.round( opacity * 255 ).toString( 16 ).padStart( 2, "0" )}`;

export const themeElevation = (
	background: string,
	text: string,
	strength = 1
) => {
	const lightness = perceivedLightness( background );
	const softness = Math.max( 0, Math.min( 1, ( lightness - 0.16 ) / 0.2 ) );
	const shadow = mixColor( "#000000", background, 0.7 );
	const raised = translucentColor(
		shadow,
		( 0.28 - softness * 0.2 ) * strength
	);
	const inset = translucentColor(
		shadow,
		( 0.2 - softness * 0.12 ) * strength
	);
	const floating = translucentColor(
		shadow,
		( 0.24 - softness * 0.1 ) * strength
	);
	const dragging = translucentColor(
		shadow,
		( 0.38 - softness * 0.2 ) * strength
	);
	const highlight = translucentColor(
		text,
		( 0.07 - softness * 0.02 ) * strength
	);

	return {
		"--lift": `inset 0 1px 0 ${highlight}`,
		"--sink": `inset 0 1px 2px ${inset}`,
		"--raise": `0 1px 3px ${raised}`,
		"--smallShadow": `0 1px 2px ${raised}`,
		"--popoverShadow": `0 6px 16px ${floating}`,
		"--customizationShadow": `0 4px 12px ${floating}`,
		"--dragShadow": `0 6px 18px ${dragging}`
	};
};
