import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = resolve( dirname( fileURLToPath( import.meta.url ) ), "../.." );

async function sourceFiles ( directory ) {
	const entries = await readdir( directory, { withFileTypes: true });
	return ( await Promise.all( entries.map(( entry ) => {
		const file = join( directory, entry.name );
		return entry.isDirectory()
			? sourceFiles( file )
			: /\.tsx?$/.test( entry.name )
			? [ file ]
			: [];
	}) ) )
		.flat();
}

test("Vite resolves tsconfig aliases to the intended source files", async () => {
	const server = await createServer({
		root,
		server: { middlewareMode: true, watch: null },
		optimizeDeps: { noDiscovery: true, include: [] }
	});
	try {
		const resolver = server.environments.client.pluginContainer;
		for (
			const [ specifier, destination ] of [
				[ "@/browser/createBrowser", "src/browser/createBrowser.ts" ],
				[
					"@browser/appearance/themes",
					"src/browser/appearance/themes.ts"
				],
				[
					"@browser/shared/protocols/index",
					"src/browser/shared/protocols/index.ts"
				],
				[ "@/assets/themes/bluehour.avif", "src/assets/themes/bluehour.avif" ],
				[ "@/internalPage.scss", "src/internalPage.scss" ],
				[ "@components/Tooltip", "src/components/Tooltip.tsx" ]
			]
		) {
			const result = await resolver.resolveId(
				specifier,
				join( root, "src/App.tsx" )
			);
			assert.equal( result?.id, join( root, destination ), specifier );
		}
	} finally {
		await server.close();
	}
});

test("every local alias used by the frontend resolves through Vite", async () => {
	const server = await createServer({
		root,
		server: { middlewareMode: true, watch: null },
		optimizeDeps: { noDiscovery: true, include: [] }
	});
	try {
		const resolver = server.environments.client.pluginContainer;
		const failures = [];
		for ( const file of await sourceFiles( join( root, "src" ) ) ) {
			const content = await readFile( file, "utf8" );
			for (
				const match of content.matchAll(
					/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)["'](@[^"'\n]+)["']/g
				)
			) {
				const specifier = match[1];
				if ( !/^@(?:\/|browser|components)/.test( specifier ) ) {
					continue;
				}
				const result = await resolver.resolveId( specifier, file );
				if ( !result || result.external ) {
					failures.push( `${file}: ${specifier}` );
				}
			}
		}
		assert.deepEqual( failures, [] );
	} finally {
		await server.close();
	}
});

test("Vite compiles tsconfig aliases in Sass imports", async () => {
	const server = await createServer({
		root,
		server: { middlewareMode: true, watch: null },
		optimizeDeps: { noDiscovery: true, include: [] }
	});
	try {
		const result = await server.transformRequest(
			"/src/internalPage.scss"
		);
		assert.match( result?.code ?? "", /\.new-tab-page/ );
		assert.match( result?.code ?? "", /\.search-engine-select/ );
	} finally {
		await server.close();
	}
});
