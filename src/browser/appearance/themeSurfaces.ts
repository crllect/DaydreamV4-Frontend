export const themeSurfaceLabels = {
	mantle: "Browser chrome",
	base: "Pane surface",
	surface0: "Active tab surface",
	surface1: "Raised controls",
	surface2: "Elevated borders"
};

export type ThemeSurfaceColors = Record<keyof typeof themeSurfaceLabels, string>;
