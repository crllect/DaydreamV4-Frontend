import { type CustomColorKey, type CustomTheme, defaultCustomAdvanced, defaultCustomTheme, isCustomThemeImage, isThemeOverrideColor } from "@browser/appearance/customTheme";
import { type ImageThemeColors, imageThemeColorLabels } from "@browser/appearance/imageTheme";
import { type ThemeSurfaceColors, themeSurfaceLabels } from "@browser/appearance/themeSurfaces";
import { type ThemeId, type ThemePreferences, defaultTheme } from "@browser/appearance/themes";
import type { Accessor } from "solid-js";

export type ThemeController = ReturnType<typeof createThemeActions> & {
	theme: Accessor<ThemePreferences>;
};

export const createThemeActions = ( store: {
	theme: Accessor<ThemePreferences>;
	setTheme: (
		update: ( current: ThemePreferences ) => ThemePreferences
	) => unknown;
}) => {
	return {
		selectTheme: ( id: ThemeId ) => store.setTheme(( current ) => ({ ...current, id })),
		importCustomTheme: ( custom: CustomTheme ) =>
			store.setTheme(( current ) => ({
				...current,
				id: "custom",
				custom
			})),
		updateCustomTheme: ( key: CustomColorKey, color: string ) => {
			if ( !/^#[0-9a-f]{6}$/i.test( color ) ) return;

			store.setTheme(( current ) => ({
				...current,
				id: "custom",
				custom: { ...current.custom, [key]: color.toLowerCase() }
			}));
		},
		setCustomShadowStrength: ( strength: number ) => {
			if ( !Number.isFinite( strength ) ) return;

			store.setTheme(( current ) => ({
				...current,
				id: "custom",
				custom: {
					...current.custom,
					shadowStrength: Math.max( 0, Math.min( 100, strength ) )
				}
			}));
		},
		setCustomBackgroundImage: ( image: string ) => {
			if ( image !== "" && !isCustomThemeImage( image ) ) return;
			store.setTheme(( current ) => ({
				...current,
				id: "custom",
				custom: { ...current.custom, backgroundImage: image }
			}));
		},
		setCustomBlur: ( blur: number ) => {
			if ( !Number.isFinite( blur ) ) return;
			store.setTheme(( current ) => ({
				...current,
				id: "custom",
				custom: {
					...current.custom,
					blur: Math.max( 0, Math.min( 60, blur ) )
				}
			}));
		},
		setCustomSecondary: ( color: string ) => {
			if ( color && !isThemeOverrideColor( color ) ) return;
			store.setTheme(( current ) => ({
				...current,
				id: "custom",
				custom: {
					...current.custom,
					advanced: {
						...current.custom.advanced,
						secondary: color.toLowerCase()
					}
				}
			}));
		},
		setCustomSurface: ( key: keyof ThemeSurfaceColors, color: string ) => {
			if (
				!( key in themeSurfaceLabels )
				|| ( color && !isThemeOverrideColor( color ) )
			) return;
			store.setTheme(( current ) => {
				const surfaces = { ...current.custom.advanced.surfaces };
				if ( color ) surfaces[key] = color.toLowerCase();
				else delete surfaces[key];
				return {
					...current,
					id: "custom",
					custom: {
						...current.custom,
						advanced: { ...current.custom.advanced, surfaces }
					}
				};
			});
		},
		setCustomImageColor: ( key: keyof ImageThemeColors, color: string ) => {
			if (
				!( key in imageThemeColorLabels )
				|| ( color && !isThemeOverrideColor( color ) )
			) return;
			store.setTheme(( current ) => {
				const imageColors = { ...current.custom.advanced.imageColors };
				if ( color ) imageColors[key] = color.toLowerCase();
				else delete imageColors[key];
				return {
					...current,
					id: "custom",
					custom: {
						...current.custom,
						advanced: { ...current.custom.advanced, imageColors }
					}
				};
			});
		},
		resetCustomAdvanced: () =>
			store.setTheme(( current ) => ({
				...current,
				id: "custom",
				custom: {
					...current.custom,
					blur: 20,
					advanced: defaultCustomAdvanced()
				}
			})),
		resetCustomTheme: () =>
			store.setTheme(( current ) => ({
				...current,
				id: "custom",
				custom: defaultCustomTheme()
			})),
		resetTheme: () => store.setTheme(() => defaultTheme() )
	};
};
