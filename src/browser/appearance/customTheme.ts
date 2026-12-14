import { luminance, mixColor, opaqueColor, readableColor } from "@browser/appearance/colorContrast";
import { type ImageThemeColors, imageThemeColorLabels, imageThemeVariables, popoverBackground } from "@browser/appearance/imageTheme";
import { themeElevation } from "@browser/appearance/themeElevation";
import { type ThemeSurfaceColors, themeSurfaceLabels } from "@browser/appearance/themeSurfaces";

export const defaultCustomAdvanced = () => ({
	secondary: "",
	surfaces: {} as Partial<ThemeSurfaceColors>,
	imageColors: {} as Partial<ImageThemeColors>
});

export const isThemeOverrideColor = ( color: unknown ): color is string =>
	typeof color === "string"
	&& /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test( color );

const normalizeColorOverrides = <T extends string>(
	saved: unknown,
	labels: Record<T, string>
): Partial<Record<T, string>> => {
	if ( !saved || typeof saved !== "object" ) return {};
	const colors = saved as Record<string, unknown>;
	return Object.fromEntries(
		Object.keys( labels ).flatMap(( key ) => {
			const color = colors[key];
			return isThemeOverrideColor( color ) ? [[ key, color.toLowerCase() ]] : [];
		})
	) as Partial<Record<T, string>>;
};

const normalizeCustomAdvanced = ( saved: unknown ) => {
	const advanced = defaultCustomAdvanced();
	if ( !saved || typeof saved !== "object" ) return advanced;
	const value = saved as Record<string, unknown>;
	return {
		secondary: isThemeOverrideColor( value.secondary ) ? value.secondary.toLowerCase() : "",
		surfaces: normalizeColorOverrides( value.surfaces, themeSurfaceLabels ),
		imageColors: normalizeColorOverrides(
			value.imageColors,
			imageThemeColorLabels
		)
	};
};

export const defaultCustomTheme = () => ({
	background: "#0c0c14",
	surface: "#1a1a28",
	activeTab: "#262637",
	text: "#cdd6f4",
	secondaryText: "#a6adc8",
	mutedText: "#7c80a0",
	accent: "#cba6f7",
	accentHover: "#b4befe",
	groupGray: "#8c91ab",
	groupBlue: "#89b4fa",
	groupGreen: "#a6e3a1",
	groupOrange: "#fab387",
	groupPurple: "#cba6f7",
	shadowStrength: 100,
	backgroundImage: "",
	blur: 20,
	advanced: defaultCustomAdvanced()
});

export type CustomTheme = ReturnType<typeof defaultCustomTheme>;
export type CustomColorKey = Exclude<
	keyof CustomTheme,
	"shadowStrength" | "backgroundImage" | "blur" | "advanced"
>;

export const MAX_CUSTOM_IMAGE_LENGTH = 1_500_000;
export const isCustomThemeImage = ( image: unknown ): image is string =>
	typeof image === "string"
	&& image.length <= MAX_CUSTOM_IMAGE_LENGTH
	&& /^data:image\/(?:avif|webp|png|jpeg|jpg|gif);base64,[a-z0-9+/=]+$/i.test(
		image
	);

export const normalizeCustomTheme = ( saved: unknown ): CustomTheme => {
	const custom = defaultCustomTheme();

	if ( !saved || typeof saved !== "object" ) return custom;

	const colors = saved as Record<string, unknown>;

	for ( const key of Object.keys( custom ) as (keyof CustomTheme)[] ) {
		const color = colors[key];

		if ( key === "advanced" ) {
			custom.advanced = normalizeCustomAdvanced( color );
		} else if ( key === "backgroundImage" ) {
			if ( isCustomThemeImage( color ) ) custom.backgroundImage = color;
		} else if ( key === "blur" ) {
			if ( typeof color === "number" && Number.isFinite( color ) ) {
				custom.blur = Math.max( 0, Math.min( 60, color ) );
			}
		} else if ( key === "shadowStrength" ) {
			if ( typeof color === "number" && Number.isFinite( color ) ) {
				custom.shadowStrength = Math.max( 0, Math.min( 100, color ) );
			}
		} else if (
			typeof color === "string" && /^#[0-9a-f]{6}$/i.test( color )
		) {
			custom[key] = color.toLowerCase();
		}
	}

	return custom;
};

export const customVariables = (
	custom: CustomTheme
): Record<string, string> => {
	const groups = {
		gray: custom.groupGray,
		blue: custom.groupBlue,
		green: custom.groupGreen,
		orange: custom.groupOrange,
		purple: custom.groupPurple
	};
	const groupVariables = Object.fromEntries(
		Object.entries( groups ).flatMap(
			([ name, color ]) => [
				[ `--group-${name}`, color ],
				[ `--groupOn-${name}`, readableColor( "#0c0c14", [ color ]) ]
			]
		)
	);
	const surface1 = mixColor( "#ffffff", custom.activeTab, 0.06 );

	const variables: Record<string, string> = {
		"--colorScheme": luminance( custom.background ) > 0.179 ? "light" : "dark",
		"--crust": custom.background,
		"--mantle": mixColor( custom.surface, custom.background, 0.4 ),
		"--base": custom.surface,
		"--surface0": custom.activeTab,
		"--surface1": surface1,
		"--surface2": mixColor( "#ffffff", surface1, 0.1 ),
		"--text": custom.text,
		"--subtext": custom.secondaryText,
		"--overlay": custom.mutedText,
		"--accent": custom.accent,
		"--accentHover": custom.accentHover,
		"--secondary": custom.accentHover,
		"--onAccent": readableColor( "#0c0c14", [ custom.accent ]),
		"--onAccentHover": readableColor( "#0c0c14", [ custom.accentHover ]),
		"--line": luminance( custom.background ) > 0.179 ? "#00000012" : "#ffffff12",
		"--controlBorder": mixColor(
			custom.secondaryText,
			custom.surface,
			0.2
		),
		"--hover": mixColor( custom.activeTab, custom.background, 0.5 ),
		"--glow": `${custom.accent}30`,
		...themeElevation(
			custom.background,
			custom.text,
			custom.shadowStrength / 100
		),
		...groupVariables
	};

	for (
		const [ name, color ] of Object.entries( custom.advanced.surfaces )
	) {
		variables[`--${name}`] = color;
	}
	variables["--secondary"] = custom.advanced.secondary || custom.accentHover;

	const current = custom.backgroundImage
		? {
			...variables,
			...imageThemeVariables(
				variables,
				custom.advanced.imageColors,
				custom.blur,
				custom.shadowStrength / 100
			)
		}
		: variables;

	return {
		...current,
		"--glassPopover": popoverBackground(
			current,
			custom.advanced.imageColors
		),
		"--popoverLine": opaqueColor( current["--line"], current["--base"])
	};
};
