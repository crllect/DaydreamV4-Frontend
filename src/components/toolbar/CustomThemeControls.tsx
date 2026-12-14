import type { ThemeController } from "@browser/appearance/createThemeActions";
import type { CustomColorKey } from "@browser/appearance/customTheme";
import { prepareCustomThemeImage } from "@browser/appearance/customThemeImage";
import { CustomThemeAdvanced } from "@components/toolbar/CustomThemeAdvanced";
import { ThemeFileControls } from "@components/toolbar/ThemeFileControls";
import { For, Show, createSignal, onCleanup } from "solid-js";

const colors: { key: CustomColorKey; label: string }[] = [
	{ key: "background", label: "Background" },
	{ key: "surface", label: "Panels and menus" },
	{ key: "activeTab", label: "Active tabs" },
	{ key: "text", label: "Text" },
	{ key: "secondaryText", label: "Secondary text" },
	{ key: "mutedText", label: "Muted text" },
	{ key: "accent", label: "Accent" },
	{ key: "accentHover", label: "Accent hover" }
];

const groupColors: { key: CustomColorKey; label: string }[] = [
	{ key: "groupGray", label: "Gray groups" },
	{ key: "groupBlue", label: "Blue groups" },
	{ key: "groupGreen", label: "Green groups" },
	{ key: "groupOrange", label: "Orange groups" },
	{ key: "groupPurple", label: "Purple groups" }
];

export const CustomThemeControls = ( props: { browser: ThemeController }) => {
	const custom = () => props.browser.theme().custom;
	const [ uploading, setUploading ] = createSignal( false );
	const [ imageError, setImageError ] = createSignal( "" );
	let fileInput!: HTMLInputElement;
	let uploadVersion = 0;
	onCleanup(() => uploadVersion++ );
	const uploadImage = async (
		event: Event & { currentTarget: HTMLInputElement }
	) => {
		const input = event.currentTarget;
		const file = input.files?.[0];
		if ( !file ) return;
		const version = ++uploadVersion;
		setUploading( true );
		setImageError( "" );
		try {
			const image = await prepareCustomThemeImage( file );
			if ( version === uploadVersion ) {
				props.browser.setCustomBackgroundImage( image );
			}
		} catch ( error ) {
			if ( version === uploadVersion ) {
				setImageError(
					error instanceof Error ? error.message : "Could not upload this image."
				);
			}
		} finally {
			input.value = "";
			if ( version === uploadVersion ) setUploading( false );
		}
	};
	const clearImage = () => {
		uploadVersion++;
		setUploading( false );
		setImageError( "" );
		props.browser.setCustomBackgroundImage( "" );
	};
	const colorRow = ( color: (typeof colors)[number]) => (
		<label class="custom-theme-color">
			<span>
				{ color.label }
			</span>
			<span class="custom-theme-hex" aria-hidden="true">
				{ custom()[color.key]}
			</span>
			<input
				type="color"
				aria-label={ color.label }
				value={ custom()[color.key]}
				onInput={
					( event ) =>
						props.browser.updateCustomTheme(
							color.key,
							event
								.currentTarget
								.value
						)
				}
				onChange={
					( event ) =>
						props.browser.updateCustomTheme(
							color.key,
							event.currentTarget.value
						)
				}
			/>
		</label>
	);

	return (
		<div class="custom-theme-colors">
			<ThemeFileControls browser={ props.browser } />
			<div class="custom-theme-background">
				<h4>
					Background image
				</h4>
				<input
					ref={ fileInput }
					type="file"
					hidden
					accept="image/avif,image/webp,image/png,image/jpeg,image/gif"
					aria-label="Upload background image"
					onChange={ uploadImage }
				/>
				<Show when={ custom().backgroundImage }>
					<img
						class="custom-theme-image"
						src={ custom().backgroundImage }
						alt="Custom background"
					/>
				</Show>
				<div class="custom-theme-image-actions">
					<button
						type="button"
						disabled={ uploading() }
						onClick={() => fileInput.click() }
					>
						Upload image
					</button>
					<Show when={ custom().backgroundImage }>
						<button type="button" onClick={ clearImage }>
							Remove image
						</button>
					</Show>
				</div>
				<Show when={ uploading() }>
					<p role="status">
						Preparing image…
					</p>
				</Show>
				<Show when={ imageError() }>
					<p role="alert">
						{ imageError() }
					</p>
				</Show>
			</div>
			<For each={ colors }>
				{ colorRow }
			</For>
			<label class="custom-theme-shadow">
				<span>
					Shadow strength
				</span>
				<output>
					{ custom().shadowStrength }%
				</output>
				<input
					type="range"
					aria-label="Shadow strength"
					min={ 0 }
					max={ 100 }
					step={ 5 }
					value={ custom().shadowStrength }
					onInput={
						( event ) =>
							props.browser.setCustomShadowStrength(
								event.currentTarget.valueAsNumber
							)
					}
				/>
			</label>
			<div class="custom-theme-groups">
				<h4>
					Tab group colors
				</h4>
				<For each={ groupColors }>
					{ colorRow }
				</For>
			</div>
			<CustomThemeAdvanced browser={ props.browser } />
			<button
				type="button"
				class="custom-theme-reset"
				onClick={
					() => {
						clearImage();
						props.browser.resetCustomTheme();
					}
				}
			>
				Reset custom theme
			</button>
		</div>
	);
};
