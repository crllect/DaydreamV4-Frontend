import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import test from "node:test";
import { analyzeSources, normalizeValue, projectRoot, readStyles, sourceFailures, sourceFiles } from "./analyzeStyles.mjs";
import { sourceLimits } from "./policy.mjs";

const analyze = ( ...sources ) =>
	analyzeSources(
		sources.map(( source, index ) => ({
			file: `case${index}.scss`,
			source
		})),
		sourceLimits
	);
const duplicatedBlock = "display: flex; align-items: center; gap: 8px; padding: 4px;";

void test("source scans exclude dependency checkouts, node_modules, and symlinks", async ( t ) => {
	const directory = await mkdtemp( resolve( tmpdir(), "ddx-style-source-" ) );
	t.after(() => rm( directory, { recursive: true, force: true }) );
	await Promise.all(
		[ "owned", "vendor", "node_modules/dependency" ].map(( path ) =>
			mkdir( resolve( directory, path ), { recursive: true })
		)
	);
	await Promise.all(
		[ "owned", "vendor", "node_modules/dependency" ].map(( path ) =>
			writeFile( resolve( directory, path, "theme.scss" ), ".a {}" )
		)
	);
	await writeFile( resolve( directory, "vendor/.git" ), "gitdir: elsewhere" );
	await symlink(
		resolve( directory, "owned" ),
		resolve( directory, "linked.ts" ),
		"dir"
	);
	assert.deepEqual( await sourceFiles( directory ), [
		resolve( directory, "owned/theme.scss" )
	]);
});

const cases = [
	[ "mixins and Sass assignments separate declaration effects", () => {
		assert.deepEqual(
			analyze( ".a { padding: 0; @include padded; padding: 0; }" )
				.violations,
			[]
		);
		assert.deepEqual(
			analyze(
				".a { $size: 1px; width: $size; $size: 2px; width: $size; }"
			)
				.violations,
			[]
		);
	}],
	[
		"value comments and function whitespace normalize without changing strings",
		() => {
			assert.equal(
				normalizeValue( "rgb(1,/**/ 2, 3)" ),
				normalizeValue( "rgb(1, 2, 3)" )
			);
			assert.equal(
				normalizeValue( "var(--text, /* color */ red)" ),
				normalizeValue( "var(--text,red)" )
			);
			assert.notEqual(
				normalizeValue( "\"/* string */\"" ),
				normalizeValue( "\"\"" )
			);
		}
	],
	[
		"two copies are allowed; a third copy fails within or across files",
		() => {
			const sources = [ ".a", ".b", ".c" ].map(( selector ) =>
				`${selector} { ${duplicatedBlock} }`
			);
			assert.deepEqual(
				sourceFailures(
					analyze( ...sources.slice( 0, 2 ) ),
					sourceLimits
				),
				[]
			);
			for (
				const report of [
					analyze( ...sources ),
					analyze( sources.join( "\n" ) )
				]
			) {
				assert.match(
					sourceFailures( report, sourceLimits ).join( "\n" ),
					/3 copies exceeds 2/
				);
				assert.equal( report.blocks[0].locations.length, 3 );
			}
		}
	],
	[ "comments and multiline formatting cannot hide repetition", () => {
		const variants = [
			duplicatedBlock,
			duplicatedBlock.replaceAll( ";", ";\n\t" ),
			duplicatedBlock.replaceAll( ";", "; /* same layout */" )
		];
		assert.equal(
			analyze( ...variants.map(( body ) => `.a { ${body} }` ) )
				.blocks[0]
				.locations
				.length,
			3
		);
	}],
	[
		"shared six-declaration runs are found inside otherwise different blocks",
		() => {
			const repeated = duplicatedBlock + "color: var(--text); border: 0;";
			const report = analyze(
				...[ 1, 2, 3 ].map(( index ) =>
					`.a { order: ${index}; ${repeated} z-index: ${index}; }`
				)
			);
			assert
				.equal( report.blocks.length, 0 );
			assert.match(
				sourceFailures( report, sourceLimits ).join( "\n" ),
				/3 copies exceeds 2/
			);
		}
	],
	[
		"short common idioms, changed values, and declaration order remain legal",
		() => {
			const report = analyze(
				".a { display: flex; gap: 8px; } .b { display: flex; gap: 8px; } .c { display: flex; gap: 8px; }"
			);
			assert.deepEqual( sourceFailures( report, sourceLimits ), [] );
			assert.equal(
				analyze(
					`.a{${duplicatedBlock}}`,
					`.b{padding:4px;gap:8px;align-items:center;display:flex;}`
				)
					.blocks
					.length,
				0
			);
			assert.notEqual(
				normalizeValue( "\"two  spaces\"" ),
				normalizeValue( "\"two spaces\"" )
			);
		}
	],
	[
		"duplicate declarations fail while ordered fallbacks are preserved",
		() => {
			assert.match(
				analyze( ".a { color: red; color: red; }" ).violations.join(
					"\n"
				),
				/duplicate declaration/
			);
			assert.deepEqual(
				analyze( ".a { color: red; color: color(display-p3 1 0 0); }" )
					.violations,
				[]
			);
		}
	],
	[
		"selectors may recur in different media scopes, not in the same scope",
		() => {
			assert.match(
				analyze( ".a { color: red; } .a { padding: 0; }" )
					.violations
					.join( "\n" ),
				/repeated selector/
			);
			assert.deepEqual(
				analyze(
					".a {color:red} @media (prefers-reduced-motion: reduce) {.a{color:blue}}"
				)
					.violations,
				[]
			);
		}
	],
	[
		"legacy imports, extensions, global injection, broad transitions, and width breakpoints fail",
		() => {
			for (
				const source of [
					"@import \"old\";",
					"@extend .old;",
					"@use \"shared\" as *;",
					"@use \"shared\" as /* global */ *;",
					".a {transition:all 1s}",
					".a {transition-property:all}",
					"@media (400px < width < 900px){.a{display:none}}",
					"@media (max-width:600px){.a{display:none}}"
				]
			) {
				assert.ok( analyze( source ).violations.length, source );
			}
			assert.deepEqual(
				analyze(
					".a {content:\"transition: all; @import\"; transition: opacity 120ms;}"
				)
					.violations,
				[]
			);
		}
	],
	[
		"file growth, deeper nesting, and new important overrides fail independently",
		() => {
			for (
				const report of [
					analyze( "\n".repeat( 501 ) + ".a{}" ),
					analyze(
						".a{".repeat( 6 ) + "color:red;" + "}".repeat( 6 )
					),
					analyze( ".a{color:red!important}" )
				]
			) {
				assert.ok( sourceFailures( report, sourceLimits ).length );
			}
		}
	],
	[ "malformed SCSS fails instead of being silently omitted", () => {
		assert.throws(() => analyze( ".broken { color: red;" ) );
	}]
];

for ( const [ name, run ] of cases ) void test( name, run );

void test("all project SCSS stays within repetition and maintainability limits", async ( t ) => {
	const sources = await readStyles();
	assert.ok( sources.length > 0 );
	const report = analyzeSources( sources, sourceLimits );
	t.diagnostic(
		`${sources.length} modules; ${report.blocks.length} repeated declaration block; ${report.runs.length} repeated six-declaration sequences`
	);
	assert.deepEqual( sourceFailures( report, sourceLimits ), [] );
});

void test("stylesheet tooling and imports use SCSS without a second preprocessor", async () => {
	const files = await sourceFiles();
	assert.deepEqual(
		files.filter(( file ) => /\.(styl|sass)$/.test( file ) ),
		[]
	);
	const pkg = JSON.parse(
		await readFile( resolve( projectRoot, "package.json" ), "utf8" )
	);
	assert.ok( pkg.devDependencies["sass-embedded"]);
	assert.equal( pkg.devDependencies.stylus, undefined );
	assert.equal( pkg.devDependencies["stylus-supremacy"], undefined );
	const formatter = JSON.parse(
		await readFile(
			resolve( projectRoot, ".trunk/configs/formatter.json" ),
			"utf8"
		)
	);
	assert.ok(
		formatter.plugins.some(( plugin ) => /malva.*\.wasm$/.test( plugin ) )
	);
	assert.ok( !JSON.stringify( formatter.exec ).includes( "stylus" ) );
	for (
		const file of files.filter(( file ) => /\.[cm]?[jt]sx?$/.test( file ) )
	) {
		const source = await readFile( file, "utf8" );
		assert.doesNotMatch(
			source,
			/(?:from\s*|import\s*\(?\s*)["'][^"']+\.styl(?:\?[^"']*)?["']/,
			file
		);
	}
});
