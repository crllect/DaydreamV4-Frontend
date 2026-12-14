import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import solid from "vite-plugin-solid";

const projectRoot = fileURLToPath( new URL( ".", import.meta.url ) );

export default defineConfig({
	appType: "mpa",
	plugins: [ solid() ],
	resolve: { tsconfigPaths: true },
	build: {
		target: "baseline-widely-available",
		modulePreload: { polyfill: false },
		manifest: true,
		rolldownOptions: {
			input: {
				index: resolve( projectRoot, "index.html" ),
				...Object.fromEntries(
					readdirSync( resolve( projectRoot, "pages" ) )
						.filter(( file ) => file.endsWith( ".html" ) )
						.map(( file ) => [
							file.replace( /\.html$/, "" ),
							resolve( projectRoot, "pages", file )
						])
				)
			}
		}
	},
	server: { allowedHosts: true }
});
