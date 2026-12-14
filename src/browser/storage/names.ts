/** Randomized SHA-256 names; these are opaque IDs, not content hashes. */
export async function createStorageName (): Promise<string> {
	const entropy = crypto.getRandomValues( new Uint8Array( 32 ) );
	const digest = new Uint8Array( await crypto.subtle.digest( "SHA-256", entropy ) );
	// Rejection sampling gives each length from 32 through 64 equal probability.
	const choice = new Uint8Array( 1 );
	do {
		crypto.getRandomValues( choice );
	} while ( choice[0] >= 231 );
	const length = 32 + choice[0] % 33;
	return Array
		.from( digest, ( byte ) => byte.toString( 16 ).padStart( 2, "0" ) )
		.join( "" )
		.slice(
			0,
			length
		);
}
