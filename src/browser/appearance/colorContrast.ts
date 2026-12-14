type Rgb = [ number, number, number ];

const channels = ( color: string ): Rgb => [
	parseInt( color.slice( 1, 3 ), 16 ),
	parseInt( color.slice( 3, 5 ), 16 ),
	parseInt( color.slice( 5, 7 ), 16 )
];

export const mixColor = (
	color: string,
	background: string,
	amount: number
) => {
	const foreground = channels( color );
	const behind = channels( background );

	return `#${
		foreground
			.map(( channel, index ) =>
				Math
					.round( channel * amount + behind[index] * ( 1 - amount ))
					.toString( 16 )
					.padStart( 2, "0" )
			)
			.join( "" )
	}`;
};

const linearChannels = ( color: string ) =>
	channels( color ).map(( channel ) => {
		const value = channel / 255;

		return value <= 0.04045 ? value / 12.92 : (( value + 0.055 ) / 1.055 ) ** 2.4;
	});

export const opaqueColor = ( color: string, background: string ) =>
	mixColor(
		color,
		background,
		color.length === 9 ? parseInt( color.slice( 7 ), 16 ) / 255 : 1
	);

export const luminance = ( color: string ) => {
	const linear = linearChannels( color );

	return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
};

export const perceivedLightness = ( color: string ) => {
	const [ red, green, blue ] = linearChannels( color );
	const long = Math.cbrt(
		0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue
	);
	const medium = Math.cbrt(
		0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue
	);
	const short = Math.cbrt(
		0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue
	);

	return 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short;
};

export const liftSurface = ( color: string, minimumLightness: number ) => {
	if ( perceivedLightness( color ) >= minimumLightness ) return color;

	let low = 0;
	let high = 1;

	for ( let step = 0; step < 12; step++ ) {
		const amount = ( low + high ) / 2;
		const candidate = mixColor( "#ffffff", color, amount );

		if ( perceivedLightness( candidate ) < minimumLightness ) low = amount;
		else high = amount;
	}

	return mixColor( "#ffffff", color, high );
};

export const contrastRatio = ( foreground: string, background: string ) => {
	const first = luminance( foreground );
	const second = luminance( background );

	return ( Math.max( first, second ) + 0.05 )
		/ ( Math.min( first, second ) + 0.05 );
};

export const readableColor = (
	color: string,
	backgrounds: string[],
	minimum = 4.5
) => {
	const contrast = ( candidate: string ) =>
		Math.min(
			...backgrounds.map(( background ) => contrastRatio( candidate, background ) )
		);

	if ( contrast( color ) >= minimum ) return color;

	const target = contrast( "#ffffff" ) >= contrast( "#000000" ) ? "#ffffff" : "#000000";

	for ( let step = 1; step <= 100; step++ ) {
		const candidate = mixColor( target, color, step / 100 );

		if ( contrast( candidate ) >= minimum ) return candidate;
	}

	return target;
};

export const darkBackground = ( color: string ) => {
	for ( let step = 0; step <= 100; step++ ) {
		const candidate = mixColor( "#000000", color, step / 100 );

		if ( luminance( candidate ) <= 0.035 ) return candidate;
	}

	return "#000000";
};
