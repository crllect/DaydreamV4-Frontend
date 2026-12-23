import amplifyBackground from "@/assets/themes/amp.avif";
import bluehour from "@/assets/themes/bluehour.avif";
import linkArchiveBackground from "@/assets/themes/la.avif";
import meemawBackground from "@/assets/themes/meemaw.avif";
import mikuBackground from "@/assets/themes/miku.avif";
import terbiumBackground from "@/assets/themes/tb.avif";
import { darkBackground, liftSurface, mixColor, opaqueColor, perceivedLightness, readableColor } from "@browser/appearance/colorContrast";
import { type CustomTheme, defaultCustomTheme, normalizeCustomTheme } from "@browser/appearance/customTheme";
import { type ImageThemeColors, type ImageThemeOpacity, imageThemeVariables, popoverBackground } from "@browser/appearance/imageTheme";
import { themeElevation } from "@browser/appearance/themeElevation";
import type { ThemeSurfaceColors } from "@browser/appearance/themeSurfaces";
import type { GroupColor } from "@browser/tabs/model/tabTypes";
import { createSignal } from "solid-js";

export type ThemePalette = {
	customIcon?: "m";
	customName?: string;
	colorScheme?: "light" | "dark";
	background: string;
	backgroundImage?: string;
	blur?: number;
	imageColors?: Partial<ImageThemeColors>;
	imageOpacity?: Partial<ImageThemeOpacity>;
	popoverLine?: string;
	surface: string;
	surfaces?: Partial<ThemeSurfaceColors>;
	selectedTab?: {
		background: string;
		border: string;
		text: string;
	};
	text: string;
	secondaryText?: string;
	mutedText?: string;
	accent: string;
	accentHover?: string;
	secondary: string;
	groups: Record<GroupColor, string>;
	exactColors?: boolean;
	shadowStrength?: number;
	imageShadowScale?: number;
};

export const themes = [
	{
		id: "default",
		name: "Default",
		background: "#0c0c14",
		surface: "#4a4a63",
		text: "#cdd6f4",
		accent: "#cba6f7",
		secondary: "#b4befe",
		groups: {
			gray: "#8c91ab",
			blue: "#89b4fa",
			green: "#a6e3a1",
			orange: "#fab387",
			purple: "#cba6f7"
		}
	},
	{
		id: "light",
		name: "Light",
		colorScheme: "light",
		background: "#e9edf5",
		surface: "#ffffff",
		surfaces: {
			mantle: "#eef1f7",
			base: "#f8f9fc",
			surface0: "#ffffff",
			surface1: "#e4e8f1",
			surface2: "#cdd4e2"
		},
		selectedTab: {
			background: "#e5dff5",
			border: "#b9abd9",
			text: "#3d2e64"
		},
		text: "#263044",
		secondaryText: "#4b5871",
		mutedText: "#69758a",
		accent: "#6550b8",
		accentHover: "#514095",
		secondary: "#5267a5",
		groups: {
			gray: "#627088",
			blue: "#356cb3",
			green: "#327547",
			orange: "#a25b1f",
			purple: "#7351ab"
		}
	},
	{
		id: "amplify",
		name: "Amplify",
		background: "#050505",
		backgroundImage: amplifyBackground,
		blur: 0,
		surface: "#1c1c1c",
		text: "#b2b2b2",
		accent: "#c77dff",
		secondary: "#d8b4ff",
		groups: {
			gray: "#e6e6e6",
			blue: "#6ba8ff",
			green: "#6bff95",
			orange: "#ffe66b",
			purple: "#c77dff"
		}
	},
	{
		id: "terbium",
		name: "Terbium",
		background: "#0d1410",
		backgroundImage: terbiumBackground,
		surface: "#1c2821",
		text: "#d6e0da",
		accent: "#32ae62",
		secondary: "#7ed4a3",
		groups: {
			gray: "#d6e0da",
			blue: "#8ab7d4",
			green: "#32ae62",
			orange: "#e0c97a",
			purple: "#32ae62"
		}
	},
	{
		id: "crllect",
		name: "crllect_01",
		background: "#0b0812",
		surface: "#3d2740",
		selectedTab: {
			background: "#211120",
			border: "#a44f8250",
			text: "#d2bfd5"
		},
		text: "#fde8ff",
		accent: "#e70052",
		secondary: "#cba6f7",
		groups: {
			gray: "#fde8ff",
			blue: "#95a9f5",
			green: "#ace6b4",
			orange: "#f5b1a8",
			purple: "#d698e6"
		}
	},
	{
		id: "crllect-2",
		name: "crllect_02",
		imageShadowScale: 1,
		background: "#191c2a",
		backgroundImage: bluehour,
		imageColors: {
			pane: "#25283d",
			reflection: "#d4d9f0",
			shade: "#10121e",
			line: "#e1d8f0",
			controlBorder: "#c1c7df",
			hover: "#d5d8f0",
			chromeReflection: "#71778f",
			panelReflection: "#61667d",
			activeSurface: "#34384e",
			activeHighlight: "#f4d9e6",
			activeBorder: "#f3c5d3",
			toolbarTint: "#2c3040"
		},
		surface: "#4e526c",
		text: "#f3eff8",
		accent: "#eea4b8",
		secondary: "#bbc9ed",
		groups: {
			gray: "#c2c5d6",
			blue: "#98b9ef",
			green: "#a5d4b4",
			orange: "#efb08e",
			purple: "#c7a6e8"
		}
	},
	{
		id: "linkarchive",
		name: "Link Archive",
		blur: 2,
		background: "#0a0806",
		backgroundImage: linkArchiveBackground,
		surface: "#21170f",
		text: "#d8c4ae",
		accent: "#ff9b45",
		secondary: "#ffb66e",
		groups: {
			gray: "#b0a294",
			blue: "#657888",
			green: "#8e9c7f",
			orange: "#ff9b45",
			purple: "#8b7894"
		}
	},
	{
		id: "soap",
		name: "MeeMaw",
		customName: "MeeMaw",
		customIcon: "m",
		background: "#1d0b3a",
		backgroundImage: meemawBackground,
		blur: 6,
		surface: "#7589ca",
		text: "#fde8ff",
		accent: "#ff7272",
		secondary: "#ff0000",
		groups: {
			gray: "#fde8ff",
			blue: "#3385ff",
			green: "#ace6b4",
			orange: "#f5b1a8",
			purple: "#d698e6"
		}
	},

	{
		id: "miku",
		name: "Miku",
		background: "#0a1624",
		backgroundImage: mikuBackground,
		surface: "#1c3246",
		text: "#e2ddcc",
		accent: "#ff1688",
		secondary: "#ff629d",
		groups: {
			gray: "#e2ddcc",
			blue: "#55d1d0",
			green: "#87e5cf",
			orange: "#e2ddcc",
			purple: "#ff629d"
		}
	},
	{
		id: "catppuccin-mocha",
		name: "Mocha",
		background: "#181825",
		surface: "#313244",
		text: "#cdd6f4",
		accent: "#cba6f7",
		secondary: "#b4befe",
		groups: {
			gray: "#cdd6f4",
			blue: "#89b4fa",
			green: "#a6e3a1",
			orange: "#fab387",
			purple: "#cba6f7"
		}
	},
	{
		id: "rose-pine",
		name: "Rosé Pine",
		background: "#191724",
		surface: "#31283d",
		text: "#e0def4",
		accent: "#c4a7e7",
		secondary: "#ebbcba",
		groups: {
			gray: "#e0def4",
			blue: "#9ccfd8",
			green: "#8fbcbb",
			orange: "#f6c177",
			purple: "#c4a7e7"
		}
	},
	{
		id: "rose-pine-moon",
		name: "Rosé Pine Moon",
		background: "#232136",
		surface: "#403c50",
		text: "#e0def4",
		accent: "#c4a7e7",
		secondary: "#f4c9b1",
		groups: {
			gray: "#e0def4",
			blue: "#9ccfd8",
			green: "#8fbcbb",
			orange: "#f6c177",
			purple: "#c4a7e7"
		}
	},
	{
		id: "nord",
		name: "Nord",
		background: "#2e3440",
		surface: "#434c5e",
		text: "#eceff4",
		accent: "#81a1c1",
		secondary: "#88c0d0",
		groups: {
			gray: "#eceff4",
			blue: "#81a1c1",
			green: "#a3be8c",
			orange: "#fab387",
			purple: "#81a1c1"
		}
	},
	{
		id: "tokyo-night",
		name: "Tokyo Night",
		background: "#10111a",
		surface: "#252b42",
		text: "#a9b1d6",
		accent: "#7dcfff",
		secondary: "#7dcfff",
		groups: {
			gray: "#a9b1d6",
			blue: "#7aa2f7",
			green: "#9ece6a",
			orange: "#fab387",
			purple: "#bb9af7"
		}
	},

	{
		id: "Amoled",
		name: "AMOLED",
		background: "#000000",
		surface: "#323232",
		surfaces: {
			mantle: "#000000",
			base: "#000000",
			surface0: "#1f1f1f"
		},
		text: "#cdd6f4",
		secondaryText: "#a6adc8",
		mutedText: "#7c80a0",
		accent: "#c9c9c9",
		accentHover: "#e6e6e6",
		secondary: "#e6e6e6",
		exactColors: true,
		groups: {
			gray: "#ffffff",
			blue: "#7a9bdf",
			green: "#80c99b",
			orange: "#e5b979",
			purple: "#b796df"
		}
	},
	{
		id: "custom",
		name: "Custom",
		background: "#000000",
		surface: "#161616",
		text: "#ffffff",
		accent: "#8d01ff",
		secondary: "#aa00ff",
		groups: {
			gray: "#ffffff",
			blue: "#89b4fa",
			green: "#a6e3a1",
			orange: "#fab387",
			purple: "#8d01ff"
		}
	}
] as const satisfies readonly (ThemePalette & {
	id: string;
	name: string;
})[];

export type ThemeId = (typeof themes)[number]["id"];

const [ activeThemeId, updateActiveThemeId ] = createSignal<ThemeId>( "default" );

export const setActiveThemeId = ( id: ThemeId ) => updateActiveThemeId( id );

export const activeTheme = (): ThemePalette =>
	themes.find(( theme ) => theme.id === activeThemeId() )!;

export const activeThemeName = () => activeTheme().customName ?? "Daydream";

export const themeBackgroundImage = (
	palette: { background: string; backgroundImage?: string }
): string => palette.backgroundImage ? `url(${JSON.stringify( palette.backgroundImage )})` : "none";

export type ThemePreferences = {
	version: 1;
	id: ThemeId;
	custom: CustomTheme;
};

const originalVariables: Record<string, string> = {
	"--colorScheme": "dark",
	"--crust": "#0c0c14",
	"--mantle": "#12121c",
	"--base": "#1a1a28",
	"--surface0": "#262637",
	"--surface1": "#343449",
	"--surface2": "#4a4a63",
	"--overlay": "#7c80a0",
	"--subtext": "#a6adc8",
	"--text": "#cdd6f4",
	"--accent": "#cba6f7",
	"--accentHover": "#b4befe",
	"--secondary": "#b4befe",
	"--onAccent": "#0c0c14",
	"--onAccentHover": "#0c0c14",
	"--line": "#ffffff12",
	"--controlBorder": "#4a4a63",
	"--hover": "#ffffff0a",
	"--glow": "#cba6f71f",
	"--lift": "inset 0 1px 0 #ffffff0d",
	"--sink": "inset 0 1px 2px #00000080",
	"--raise": "0 2px 6px #0006",
	"--smallShadow": "0 1px 2px #0008",
	"--popoverShadow": "0 6px 16px #00000040",
	"--customizationShadow": "0 4px 12px #00000040",
	"--dragShadow": "0 8px 24px #000000a0",
	"--group-gray": "#8c91ab",
	"--group-blue": "#89b4fa",
	"--group-green": "#a6e3a1",
	"--group-orange": "#fab387",
	"--group-purple": "#cba6f7",
	"--groupOn-gray": "#0c0c14",
	"--groupOn-blue": "#0c0c14",
	"--groupOn-green": "#0c0c14",
	"--groupOn-orange": "#0c0c14",
	"--groupOn-purple": "#0c0c14"
};

export const defaultTheme = (): ThemePreferences => ({
	version: 1,
	id: "default",
	custom: defaultCustomTheme()
});

export const normalizeTheme = ( saved: unknown ): ThemePreferences => {
	const defaults = defaultTheme();

	if ( !saved || typeof saved !== "object" ) return defaults;

	const value = saved as Record<string, unknown>;
	const savedId = value.id === "daydreamer" ? "amplify" : value.id;
	const id = value.version !== 1 && value.id === "daydreamer"
		? defaults.id
		: themes.find(( theme ) => theme.id === savedId )?.id ?? defaults.id;
	const custom = normalizeCustomTheme( value.custom );

	return { version: 1, id, custom };
};

export const themeVariables = (
	palette: ThemePalette
): Record<string, string> => {
	const light = palette.colorScheme === "light";
	const crust = light ? palette.background : darkBackground( palette.background );
	const surface = mixColor( palette.surface, crust, 0.85 );
	const lightness = perceivedLightness( crust );
	const raiseSurface = ( color: string, minimumLightness: number ) =>
		light ? color : liftSurface( color, minimumLightness );
	const mantle = raiseSurface(
		mixColor( surface, crust, 0.15 ),
		lightness + 0.012
	);
	const base = raiseSurface(
		mixColor( surface, crust, 0.3 ),
		lightness + 0.03
	);
	const surface0 = raiseSurface(
		mixColor( surface, crust, 0.55 ),
		perceivedLightness( mantle ) + 0.055
	);
	const surface1 = raiseSurface(
		mixColor( surface, crust, 0.75 ),
		perceivedLightness( surface0 ) + 0.025
	);
	const surface2 = raiseSurface(
		surface,
		perceivedLightness( surface1 ) + 0.025
	);
	const surfaces = {
		mantle,
		base,
		surface0,
		surface1,
		surface2,
		...palette.surfaces
	};
	const backgrounds = [
		crust,
		surfaces.mantle,
		surfaces.base,
		surfaces.surface0,
		surfaces.surface1
	];
	const foreground = ( color: string, contrast = 4.5 ) =>
		palette.exactColors ? color : readableColor( color, backgrounds, contrast );
	const text = foreground( palette.text, 7 );
	const subtext = foreground(
		palette.secondaryText ?? mixColor( text, surfaces.base, 0.75 )
	);
	const overlay = foreground(
		palette.mutedText ?? mixColor( text, surfaces.base, 0.55 )
	);
	const accent = palette.backgroundImage ? palette.accent : foreground( palette.accent );
	const accentHover = foreground(
		palette.accentHover ?? mixColor( palette.secondary, accent, 0.5 )
	);
	const groups = Object.fromEntries(
		Object.entries( palette.groups ).map(
			(
				[ name, color ]
			) => [ `--group-${name}`, foreground( color ) ]
		)
	);
	const onAccent = readableColor(
		palette.exactColors ? "#0c0c14" : "#0c0c0c",
		[
			accent,
			accentHover,
			...Object.values( groups )
		]
	);
	const line = light ? "#00000012" : "#ffffff12";

	return {
		"--colorScheme": light ? "light" : "dark",
		"--crust": crust,
		"--mantle": surfaces.mantle,
		"--base": surfaces.base,
		"--surface0": surfaces.surface0,
		"--surface1": surfaces.surface1,
		"--surface2": surfaces.surface2,
		"--text": text,
		"--subtext": subtext,
		"--overlay": overlay,
		"--accent": accent,
		"--accentHover": accentHover,
		"--secondary": palette.secondary,
		"--onAccent": onAccent,
		"--onAccentHover": onAccent,
		"--line": line,
		"--popoverLine": opaqueColor(
			palette.popoverLine ?? line,
			surfaces.base
		),
		"--controlBorder": mixColor( text, surfaces.base, 0.2 ),
		"--hover": mixColor( accent, crust, 0.1 ),
		"--glow": mixColor( accent, crust, 0.4 ),
		...( palette.selectedTab
			? {
				"--selectedTabBackground": palette.selectedTab.background,
				"--selectedTabBorder": palette.selectedTab.border,
				"--selectedTabText": palette.selectedTab.text
			}
			: {}),
		...themeElevation(
			palette.exactColors ? crust : surfaces.mantle,
			text,
			( palette.shadowStrength ?? 100 ) / 100
		),
		...( light ? { "--newTabSearchShadow": "var(--dragShadow)" } : {}),
		...groups,
		...Object.fromEntries(
			Object.entries( palette.groups ).map(
				([ name ]) => [ `--groupOn-${name}`, onAccent ]
			)
		)
	};
};

export const presetVariables = new Map<ThemeId, Record<string, string>>(
	themes.map(( theme ) => {
		const palette: ThemePalette = theme;
		const variables = theme.id === "default" ? originalVariables : themeVariables( theme );
		const current = palette.backgroundImage
			? {
				...variables,
				...imageThemeVariables(
					variables,
					palette.imageColors,
					palette.blur,
					( palette.shadowStrength ?? 100 ) / 100,
					palette.imageOpacity,
					palette.imageShadowScale
				)
			}
			: variables;

		return [
			theme.id,
			{
				...current,
				"--glassPopover": popoverBackground(
					current,
					palette.imageColors
				),
				"--popoverLine": opaqueColor(
					palette.popoverLine ?? current["--line"],
					current["--base"]
				)
			}
		] as const;
	})
);
