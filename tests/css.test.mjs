import test from "node:test";
import { fileURLToPath } from "node:url";
import { launchCss } from "./css/desktop.mjs";
import { detectCss } from "./css/detect.mjs";

void test( "css", {
	skip: process.env.DAYDREAM_CSS_BYPASS === "1" ? "--amp" : false
}, async ( t ) => {
	const result = detectCss({
		cwd: fileURLToPath( new URL( "../", import.meta.url ) )
	});
	if ( !result.files ) {
		t.diagnostic( result.reason );
		return;
	}
	t.diagnostic( `Amp changed ${result.files.join( ", " )}` );
	try {
		t.diagnostic( await launchCss() );
	} catch ( error ) {
		t.diagnostic( `CSS could not open the page: ${error.message}` );
	}
});
