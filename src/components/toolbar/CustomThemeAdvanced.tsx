import type { ThemeController } from "@browser/appearance/createThemeActions";
import { customVariables, isThemeOverrideColor } from "@browser/appearance/customTheme";
import { type ImageThemeColors, getImageThemeColors, imageThemeColorLabels } from "@browser/appearance/imageTheme";
import { type ThemeSurfaceColors, themeSurfaceLabels } from "@browser/appearance/themeSurfaces";
import { For, createEffect, createMemo, createSignal } from "solid-js";

const ColorOverride = ( props: {
	label: string;
	value: string | undefined;
	automatic: string;
	update: ( color: string ) => void;
}) => {
	const current = () => props.value || props.automatic;
	const [ draft, setDraft ] = createSignal( current() );
	const [ invalid, setInvalid ] = createSignal( false );
	createEffect(() => {
		setDraft( current() );
		setInvalid( false );
	});
	const updateDraft = ( color: string ) => {
		setDraft( color );
		setInvalid( !isThemeOverrideColor( color ) );
		if ( isThemeOverrideColor( color ) ) props.update( color );
	};

	return (
		<div class="custom-theme-override">
			<label class="custom-theme-override-toggle">
				<input
					type="checkbox"
					aria-label={ `Override ${props.label}` }
					checked={ Boolean( props.value ) }
					onChange={
						( event ) =>
							props.update(
								event.currentTarget.checked ? props.automatic : ""
							)
					}
				/>
				<span>
					{ props.label }
				</span>
				<span class="custom-theme-automatic">
					{ props.value ? "Custom" : "Auto" }
				</span>
			</label>
			<div class="custom-theme-override-inputs">
				<input
					type="text"
					aria-label={ `${props.label} hex` }
					aria-invalid={ invalid() }
					disabled={ !props.value }
					value={ draft() }
					maxlength={ 9 }
					spellcheck={ false }
					onInput={( event ) => updateDraft( event.currentTarget.value ) }
					onBlur={
						() => {
							setDraft( current() );
							setInvalid( false );
						}
					}
				/>
				<input
					type="color"
					aria-label={ props.label }
					disabled={ !props.value }
					value={ current().slice( 0, 7 ) }
					onInput={
						( event ) =>
							props.update(
								`${event.currentTarget.value}${current().slice( 7 )}`
							)
					}
				/>
			</div>
		</div>
	);
};

export const CustomThemeAdvanced = ( props: { browser: ThemeController }) => {
	const custom = () => props.browser.theme().custom;
	const variables = createMemo(() => customVariables( custom() ) );
	const automaticSurfaces = createMemo(() =>
		customVariables({
			...custom(),
			advanced: { ...custom().advanced, surfaces: {}}
		})
	);
	const automaticGlass = createMemo(() => getImageThemeColors( variables() ) );
	const surfaces = Object.entries( themeSurfaceLabels ) as [ keyof ThemeSurfaceColors, string ][];
	const glass = Object.entries( imageThemeColorLabels ) as [ keyof ImageThemeColors, string ][];

	return (
		<details class="custom-theme-advanced">
			<summary>
				Advanced
			</summary>
			<div class="custom-theme-advanced-content">
				<label class="custom-theme-shadow">
					<span>
						Background blur
					</span>
					<output>
						{ custom().blur }px
					</output>
					<input
						type="range"
						aria-label="Background blur"
						min={ 0 }
						max={ 60 }
						value={ custom().blur }
						onInput={
							( event ) =>
								props.browser.setCustomBlur(
									event
										.currentTarget
										.valueAsNumber
								)
						}
					/>
				</label>
				<ColorOverride
					label="Secondary accent"
					value={ custom().advanced.secondary }
					automatic={ custom().accentHover }
					update={ props.browser.setCustomSecondary }
				/>
				<h4>
					Surface colors
				</h4>
				<For each={ surfaces }>
					{
						([ key, label ]) => (
							<ColorOverride
								label={ label }
								value={ custom().advanced.surfaces[key]}
								automatic={ automaticSurfaces()[`--${key}`]}
								update={( color ) => props.browser.setCustomSurface( key, color ) }
							/>
						)
					}
				</For>
				<h4>
					Glass colors
				</h4>
				<p>
					Glass colors apply with a background image. Hex values can include opacity.
				</p>
				<For each={ glass }>
					{
						([ key, label ]) => (
							<ColorOverride
								label={ label }
								value={ custom().advanced.imageColors[key]}
								automatic={ automaticGlass()[key]}
								update={
									( color ) =>
										props.browser.setCustomImageColor(
											key,
											color
										)
								}
							/>
						)
					}
				</For>
				<button
					type="button"
					class="custom-theme-reset"
					onClick={ props.browser.resetCustomAdvanced }
				>
					Reset advanced settings
				</button>
			</div>
		</details>
	);
};
