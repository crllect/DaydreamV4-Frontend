import { MAX_CUSTOM_IMAGE_LENGTH } from "@browser/appearance/customTheme";
import { imageDimensionsFromStream } from "image-dimensions";

const maxImagePixels = 16_000_000;
const maxImageDimension = 8192;
const maxWallpaperDimension = 1920;

const validateDimensions = (
	{ width, height }: { width: number; height: number }
) => {
	if (
		!Number.isInteger( width )
		|| !Number.isInteger( height )
		|| width < 1
		|| height < 1
	) {
		throw new Error( "This image could not be opened." );
	}
	if (
		width > maxImageDimension
		|| height > maxImageDimension
		|| width * height > maxImagePixels
	) {
		throw new Error(
			"Choose an image at most 8192 px per side and 16 megapixels."
		);
	}
};

export const readCustomThemeBitmap = async (
	image: Blob
): Promise<ImageBitmap> => {
	let dimensions;
	try {
		dimensions = await imageDimensionsFromStream( image.stream() );
	} catch {
		throw new Error( "This image could not be opened." );
	}
	if ( !dimensions || dimensions.type === "heic" ) {
		throw new Error( "This image could not be opened." );
	}
	validateDimensions( dimensions );
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap( image );
	} catch {
		throw new Error( "This image could not be opened." );
	}
	try {
		validateDimensions( bitmap );
		return bitmap;
	} catch ( error ) {
		bitmap.close();
		throw error;
	}
};

const readImage = ( file: File ): Promise<string> =>
	new Promise(( resolve, reject ) => {
		const reader = new FileReader();
		reader.onload = () => resolve( reader.result as string );
		reader.onerror = () => reject( new Error( "Could not read this image." ) );
		reader.readAsDataURL( file );
	});

export const prepareCustomThemeImage = async (
	file: File
): Promise<string> => {
	if ( !/^image\/(?:avif|webp|png|jpeg|gif)$/.test( file.type ) ) {
		throw new Error( "Choose an AVIF, WebP, PNG, JPEG, or GIF image." );
	}
	if ( file.size > 20_000_000 ) {
		throw new Error( "Choose an image smaller than 20 MB." );
	}
	const bitmap = await readCustomThemeBitmap( file );
	try {
		if ( file.type === "image/avif" || file.type === "image/gif" ) {
			const original = await readImage( file );
			const withinDimensions = Math
				.max( bitmap.width, bitmap.height ) <= maxWallpaperDimension;
			if (
				withinDimensions && original.length <= MAX_CUSTOM_IMAGE_LENGTH
			) return original;
			if ( file.type === "image/gif" ) {
				throw new Error(
					"Choose a GIF smaller than 1 MB and at most 1920 px per side to keep its animation."
				);
			}
		}
		const scale = Math.min(
			1,
			maxWallpaperDimension / Math.max( bitmap.width, bitmap.height )
		);
		const canvas = document.createElement( "canvas" );
		canvas.width = Math.max( 1, Math.round( bitmap.width * scale ) );
		canvas.height = Math.max( 1, Math.round( bitmap.height * scale ) );
		const context = canvas.getContext( "2d" );
		if ( !context ) throw new Error( "Could not prepare this image." );
		context.drawImage( bitmap, 0, 0, canvas.width, canvas.height );
		for ( const quality of [ 0.85, 0.7, 0.5 ] ) {
			const image = canvas.toDataURL( "image/webp", quality );
			if ( image.length <= MAX_CUSTOM_IMAGE_LENGTH ) return image;
		}
		throw new Error( "Choose a smaller image." );
	} finally {
		bitmap.close();
	}
};
