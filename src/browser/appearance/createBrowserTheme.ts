import { createThemeActions } from "@browser/appearance/createThemeActions";
import { customVariables } from "@browser/appearance/customTheme";
import { type ThemePalette, presetVariables, setActiveThemeId, themeBackgroundImage, themes } from "@browser/appearance/themes";
import type { BrowserStore } from "@browser/createBrowserStore";
import { uiThemeRoots } from "@browser/shared/ui/uiRoot";
import { createMemo, createRenderEffect } from "solid-js";

export const createBrowserTheme = ( store: BrowserStore ) => {
	const palette = createMemo<ThemePalette>(() =>
		themes.find(( theme ) => theme.id === store.theme().id )!
	);
	const backgroundImage = createMemo(() =>
		themeBackgroundImage(
			store.theme().id === "custom" ? store.theme().custom : palette()
		)
	);
	const variables = createMemo(() => {
		const theme = store.theme();

		if ( theme.id !== "custom" ) return presetVariables.get( theme.id )!;

		return customVariables( theme.custom );
	});
	let appliedVariables: string[] = [];

	createRenderEffect(() => {
		setActiveThemeId( store.theme().id );
		for ( const root of uiThemeRoots() ) {
			root.dataset.theme = store.theme().id;
			root.toggleAttribute(
				"data-theme-background",
				backgroundImage() !== "none"
			);
			root.style.setProperty( "--backgroundImage", backgroundImage() );

			const current = variables();

			for ( const name of appliedVariables ) {
				if ( !( name in current ) ) root.style.removeProperty( name );
			}

			for ( const [ name, color ] of Object.entries( current ) ) {
				root.style.setProperty( name, color );
			}
		}
		appliedVariables = Object.keys( variables() );
	});

	return createThemeActions( store );
};
