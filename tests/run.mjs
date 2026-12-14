import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { detectCss } from "./css/detect.mjs";

export const testArguments = ( args ) => ({
	bypass: args.includes( "--amp" ),
	args: args.filter(( arg ) => arg !== "--amp" && arg !== "--" )
});

export const runTests = ( argv, {
	detect = detectCss,
	execute = spawnSync
} = {}) => {
	const { args, bypass } = testArguments( argv );
	const cwd = fileURLToPath( new URL( "../", import.meta.url ) );
	const env = { ...process.env, DAYDREAM_CSS_BYPASS: bypass ? "1" : "0" };
	const executeTests = ( files ) => {
		const child = execute( process.execPath, [
			"--test",
			"--test-concurrency=1",
			...files
		], { cwd, env, stdio: "inherit" });
		if ( child.error ) console.error( child.error.message );
		return child.status ?? 1;
	};
	if ( !bypass && detect({ cwd, env }).files ) {
		const status = executeTests([ "tests/css.test.mjs" ]);
		if ( status ) return status;
	}
	return executeTests( args );
};

if (
	process.argv[1]
	&& resolve( process.argv[1]) === fileURLToPath( import.meta.url )
) {
	process.exitCode = runTests( process.argv.slice( 2 ) );
}
