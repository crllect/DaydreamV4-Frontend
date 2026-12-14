import { type CustomTheme, defaultCustomTheme, isCustomThemeImage, isThemeOverrideColor, normalizeCustomTheme } from "@browser/appearance/customTheme";
import { readCustomThemeBitmap } from "@browser/appearance/customThemeImage";
import { imageThemeColorLabels } from "@browser/appearance/imageTheme";
import { themeSurfaceLabels } from "@browser/appearance/themeSurfaces";

const maxThemeFileSize = 2_000_000;
const record = ( value: unknown ): value is Record<string, unknown> =>
	Boolean( value ) && typeof value === "object" && !Array.isArray( value );

const invalidSetting = ( name: string ): never => {
	throw new Error( `Invalid theme setting: ${name}.` );
};

const validateColors = (
	value: unknown,
	labels: Record<string, string>,
	name: string
) => {
	if ( !record( value ) ) return invalidSetting( name );
	for ( const [ key, color ] of Object.entries( value ) ) {
		if ( !Object.hasOwn( labels, key ) || !isThemeOverrideColor( color ) ) {
			invalidSetting( `${name}.${key}` );
		}
	}
};

const validateCustom = ( value: unknown ) => {
	if ( !record( value ) || Object.keys( value ).length === 0 ) {
		throw new Error( "This file has no Custom theme settings." );
	}
	const defaults = defaultCustomTheme();
	for ( const [ key, setting ] of Object.entries( value ) ) {
		if ( !Object.hasOwn( defaults, key ) ) invalidSetting( key );
		switch ( key ) {
			case "backgroundImage":
				if ( setting !== "" && !isCustomThemeImage( setting ) ) {
					throw new Error(
						"The wallpaper must be a supported base64 image within the upload size limit."
					);
				}
				break;
			case "blur":
			case "shadowStrength":
				if (
					typeof setting !== "number"
					|| !Number.isFinite( setting )
					|| setting < 0
					|| setting > ( key === "blur" ? 60 : 100 )
				) invalidSetting( key );
				break;
			case "advanced":
				if ( !record( setting ) ) return invalidSetting( key );
				for ( const [ field, color ] of Object.entries( setting ) ) {
					switch ( field ) {
						case "secondary":
							if (
								color !== "" && !isThemeOverrideColor( color )
							) invalidSetting( "advanced.secondary" );
							break;
						case "surfaces":
							validateColors(
								color,
								themeSurfaceLabels,
								"advanced.surfaces"
							);
							break;
						case "imageColors":
							validateColors(
								color,
								imageThemeColorLabels,
								"advanced.imageColors"
							);
							break;
						default:
							invalidSetting( `advanced.${field}` );
					}
				}
				break;
			default:
				if (
					typeof setting !== "string"
					|| !/^#[0-9a-f]{6}$/i.test( setting )
				) invalidSetting( key );
		}
	}
	return normalizeCustomTheme( value );
};

export const parseThemeJson = ( text: string ): CustomTheme => {
	let value: unknown;
	try {
		value = JSON.parse( text.replace( /^\uFEFF/, "" ) );
	} catch {
		throw new Error( "This file is not valid JSON." );
	}
	if ( !record( value ) || value.version !== 1 ) {
		throw new Error(
			"This theme file uses an unsupported format or version."
		);
	}
	if ( value.id !== "custom" ) {
		throw new Error( "Choose a Custom theme JSON file." );
	}
	return validateCustom( value.custom );
};

export const readThemeJson = async ( file: File ): Promise<CustomTheme> => {
	if ( file.size > maxThemeFileSize ) {
		throw new Error( "Choose a theme JSON smaller than 2 MB." );
	}
	const theme = parseThemeJson( await file.text() );
	if ( theme.backgroundImage ) {
		try {
			const image = await fetch( theme.backgroundImage );
			const bitmap = await readCustomThemeBitmap( await image.blob() );
			bitmap.close();
		} catch ( error ) {
			throw new Error(
				error instanceof Error
					? error.message
					: "The wallpaper in this theme could not be opened.",
				{ cause: error }
			);
		}
	}
	return theme;
};

export const serializeThemeJson = ( custom: CustomTheme ): string =>
	JSON.stringify(
		{ version: 1, id: "custom", custom },
		null,
		2
	) + "\n";

export const downloadThemeJson = ( custom: CustomTheme ) => {
	const url = URL.createObjectURL(
		new Blob([ serializeThemeJson( custom ) ], {
			type: "application/json"
		})
	);
	const link = document.createElement( "a" );
	link.href = url;
	link.download = "custom-theme.json";
	document.body.append( link );
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL( url ), 1000 );
};
