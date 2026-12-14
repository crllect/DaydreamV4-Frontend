import styles from "@/styles/_themeCustomization.scss?inline";
import type { ThemeController } from "@browser/appearance/createThemeActions";
import { customVariables } from "@browser/appearance/customTheme";
import { presetVariables, themeBackgroundImage, themes } from "@browser/appearance/themes";
import { installUiStyles } from "@browser/shared/ui/uiRoot";
import { CustomThemeControls } from "@components/toolbar/CustomThemeControls";
import Check from "lucide-solid/icons/check";
import { For, Show } from "solid-js";

installUiStyles( "themeCustomization", styles );

if ( import.meta.hot ) {
	import.meta.hot.accept(
		"@/styles/_themeCustomization.scss?inline",
		( module ) => {
			if ( module ) {
				installUiStyles(
					"themeCustomization",
					module.default
				);
			}
		}
	);
}

export const ThemeCustomization = ( props: { browser: ThemeController }) => (
	<div class="theme-customization">
		<div
			class="theme-options"
			role="group"
			aria-label="Themes"
		>
			<For each={ themes }>
				{
					( theme ) => {
						const background = () =>
							themeBackgroundImage(
								theme.id === "custom" ? props.browser.theme().custom : theme
							);
						const preview = () =>
							theme.id === "custom"
								? customVariables( props.browser.theme().custom )
								: presetVariables.get( theme.id )!;

						return (
							<button
								type="button"
								class="theme-option"
								aria-pressed={
									props
										.browser
										.theme()
										.id === theme.id
								}
								onClick={() => props.browser.selectTheme( theme.id ) }
							>
								<span
									class="theme-preview"
									classList={
										{
											"image-theme-preview": background() !== "none"
										}
									}
									aria-hidden="true"
									style={
										{
											...preview(),
											"--previewBackground": preview()["--crust"],
											"--previewImage": background(),
											"--previewSurface": preview()["--surface0"],
											"--previewChrome": preview()["--mantle"],
											"--previewBase": preview()["--base"],
											"--previewText": preview()["--text"],
											"--previewAccent": preview()["--accent"]
										}
									}
								>
									<span class="theme-preview-toolbar">
										<i class="theme-preview-tab" />
										<i class="theme-preview-address" />
									</span>
									<span class="theme-preview-workspace">
										<i class="theme-preview-sidebar" />
										<i class="theme-preview-pane" />
									</span>
								</span>
								<span class="theme-option-caption">
									<span class="theme-label">
										{ theme.name }
									</span>
									<span
										class="theme-selection"
										aria-hidden="true"
									>
										<Show
											when={
												props.browser.theme().id
													=== theme.id
											}
										>
											<Check
												size={ 11 }
												strokeWidth={ 2.5 }
											/>
										</Show>
									</span>
								</span>
							</button>
						);
					}
				}
			</For>
		</div>
		<Show when={ props.browser.theme().id === "custom" }>
			<CustomThemeControls browser={ props.browser } />
		</Show>
	</div>
);
