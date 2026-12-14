import { mixColor } from "@browser/appearance/colorContrast";

export type ImageThemeColors = {
	pane: string;
	reflection: string;
	shade: string;
	line: string;
	controlBorder: string;
	hover: string;
	chromeReflection: string;
	panelReflection: string;
	activeSurface: string;
	activeHighlight: string;
	activeBorder: string;
	toolbarTint: string;
};

export type ImageThemeOpacity = {
	pane: number;
	customization: number;
};

export const imageThemeColorLabels: Record<keyof ImageThemeColors, string> = {
	pane: "Glass pane tint",
	reflection: "Glass reflection",
	shade: "Shadow tint",
	line: "Pane border",
	controlBorder: "Control border",
	hover: "Hover tint",
	chromeReflection: "Chrome reflection",
	panelReflection: "Menu reflection",
	activeSurface: "Active tab tint",
	activeHighlight: "Active tab highlight",
	activeBorder: "Active tab border",
	toolbarTint: "Toolbar fade tint"
};

const tint = ( color: string, alpha: string, strength = 1 ) => {
	const opacity = color.length === 9
		? Math.round(
			parseInt( color.slice( 7 ), 16 ) * parseInt( alpha, 16 ) / 255
		)
		: parseInt( alpha, 16 );

	return `${color.slice( 0, 7 )}${
		Math.round( opacity * strength ).toString( 16 ).padStart( 2, "0" )
	}`;
};

export const getImageThemeColors = (
	variables: Record<string, string>,
	overrides: Partial<ImageThemeColors> = {}
): ImageThemeColors => {
	const background = variables["--crust"];
	const text = variables["--text"];
	const accent = variables["--accent"];
	const secondary = variables["--secondary"];
	const reflection = mixColor( text, secondary, 0.55 );
	const chromeReflection = mixColor(
		variables["--surface2"],
		reflection,
		0.7
	);
	return {
		pane: variables["--base"],
		reflection,
		shade: mixColor( "#000000", background, 0.35 ),
		line: mixColor( text, secondary, 0.75 ),
		controlBorder: mixColor( secondary, text, 0.8 ),
		hover: mixColor( text, secondary, 0.5 ),
		chromeReflection,
		panelReflection: mixColor( variables["--surface2"], reflection, 0.8 ),
		activeSurface: mixColor( variables["--surface0"], secondary, 0.94 ),
		activeHighlight: mixColor( text, accent, 0.75 ),
		activeBorder: mixColor( text, accent, 0.6 ),
		toolbarTint: mixColor( background, chromeReflection, 0.85 ),
		...overrides
	};
};

export const imageThemeVariables = (
	variables: Record<string, string>,
	overrides: Partial<ImageThemeColors> = {},
	blur = 20,
	shadowStrength = 1,
	opacity: Partial<ImageThemeOpacity> = {},
	shadowScale = 1
): Record<string, string> => {
	const background = variables["--crust"];
	const accent = variables["--accent"];
	const secondary = variables["--secondary"];
	const colors = getImageThemeColors( variables, overrides );
	const shadowSize = ( pixels: number ) => `${pixels * shadowScale}px`;

	return {
		"--line": tint( colors.line, "2b" ),
		"--controlBorder": tint( colors.controlBorder, "4d" ),
		"--hover": tint( colors.hover, "1a" ),
		"--glow": tint( accent, "4d" ),
		"--lift": "inset 0 1px 0 #ffffff24",
		"--sink": `inset 0 ${shadowSize( 2 )} ${shadowSize( 5 )} ${
			tint( colors.shade, "66", shadowStrength )
		}`,
		"--raise": `0 ${shadowSize( 4 )} ${shadowSize( 12 )} ${
			tint( colors.shade, "40", shadowStrength )
		}`,
		"--tabDropShadow": `0 ${shadowSize( 4 )} ${shadowSize( 6 )} ${
			tint( colors.shade, "40", shadowStrength )
		}`,
		"--glassSurface": `linear-gradient(145deg, ${tint( colors.reflection, "17" )}, ${
			tint( colors.pane, "40" )
		}), ${tint( background, "ff", opacity.pane ?? 0.25 )}`,
		"--glassChrome": `linear-gradient(180deg, ${tint( colors.chromeReflection, "1a" )}, ${
			tint( background, "29" )
		}), ${tint( background, "66" )}`,
		"--glassCustomization": `linear-gradient(145deg, ${tint( colors.panelReflection, "29" )}, ${
			tint( background, "52" )
		}), ${tint( background, "ff", opacity.customization ?? 0.78 )}`,
		"--glassPaneHeader": tint( background, "40" ),
		"--glassFocusedHeader": `linear-gradient(180deg, ${tint( accent, "21" )}, ${
			tint( secondary, "0d" )
		})`,
		"--glassActiveTab": `linear-gradient(180deg, ${tint( colors.activeHighlight, "2e" )}, ${
			tint( accent, "14" )
		}), ${tint( colors.activeSurface, "80" )}`,
		"--glassActiveBorder": tint( colors.activeBorder, "33" ),
		"--glassSelectedTab": tint( secondary, "1f" ),
		"--glassAddress": `linear-gradient(180deg, ${tint( colors.shade, "66" )}, ${
			tint( colors.pane, "4d" )
		})`,
		"--glassShadow": `inset 0 -1px 0 ${tint( colors.shade, "4d", shadowStrength )}, 0 ${
			shadowSize( 8 )
		} ${shadowSize( 28 )} ${tint( colors.shade, "40", shadowStrength )}`,
		"--paneShadow": `0 ${shadowSize( 8 )} ${shadowSize( 28 )} ${
			tint( colors.shade, "40", shadowStrength )
		}`,
		"--toolbarTint": colors.toolbarTint,
		"--toolbarOpacity": "46%",
		"--imagePaneFilter": blur === 0 ? "none" : `blur(${blur}px) saturate(115%)`,
		"--imageChromeFilter": blur === 0 ? "none" : `blur(${blur * 0.9}px) saturate(115%)`,
		"--imagePanelFilter": blur === 0 ? "none" : `blur(${blur * 1.4}px) saturate(115%)`
	};
};

export const popoverBackground = (
	variables: Record<string, string>,
	overrides: Partial<ImageThemeColors> = {}
): string => {
	const background = variables["--crust"].slice( 0, 7 );
	const reflection = getImageThemeColors( variables, overrides )
		.panelReflection
		.slice( 0, 7 );

	return `linear-gradient(145deg, ${tint( reflection, "33" )}, ${tint( background, "52" )}), ${
		tint( background, "c7" )
	}`;
};
