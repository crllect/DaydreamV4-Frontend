import assert from "node:assert/strict";
import { basename, relative, resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { initAsyncCompiler } from "sass-embedded";
import { analyzeCss, projectRoot, readStyles } from "./analyzeStyles.mjs";
import { entryLimits, geometryProperties, runtimeMetrics, selectorLimits } from "./policy.mjs";

let compiler;
let sources;
const compiled = new Map();
const warnings = [];

before( async () => {
	sources = await readStyles();
	compiler = await initAsyncCompiler();
	for ( const { file } of sources ) {
		const result = await compiler.compileAsync(
			resolve( projectRoot, file ),
			{
				style: "compressed",
				logger: {
					warn: ( message ) => warnings.push( `${file}: ${message}` )
				}
			}
		);
		compiled.set( file, { ...result, ...analyzeCss( result.css ) });
	}
});

after( async () => {
	await compiler?.dispose();
});

const declarations = ( root, selector ) => {
	const values = {};
	root.walkRules(( rule ) => {
		if ( rule.selectors.includes( selector ) ) {
			rule.walkDecls(( decl ) => {
				values[decl.prop] = decl.value;
			});
		}
	});
	return values;
};

const modules = ( file ) =>
	compiled.get( file ).loadedUrls.map(( url ) => basename( fileURLToPath( url ) ) );

const budgetFailures = ( css, limits ) => {
	const metrics = analyzeCss( css );
	const values = {
		bytes: Buffer.byteLength( css ),
		gzip: gzipSync( css ).length,
		selectors: metrics.selectors
	};
	return Object
		.entries( limits )
		.filter(([ key, limit ]) => values[key] > limit )
		.map(([ key, limit ]) => `${key}: ${values[key]} exceeds ${limit}` );
};

void test("every module compiles independently with no Sass warnings or leaked source syntax", () => {
	assert.equal( compiled.size, sources.length );
	assert.deepEqual( warnings, [] );
	for ( const [ file, { css, root }] of compiled ) {
		assert.doesNotMatch(
			css,
			/#\{|@(?:include|mixin|use|forward|extend)\b|ui\.\$/,
			file
		);
		root.walkDecls(( decl ) => {
			assert.ok(
				!decl.prop.startsWith( "$" ),
				`${file}: leaked ${decl.prop}`
			);
			assert.ok( decl.value.length > 0, `${file}: empty ${decl.prop}` );
		});
	}
});

void test("every stylesheet is reachable from an actual loading entry", () => {
	const reachable = new Set(
		Object.keys( entryLimits ).flatMap(( file ) =>
			compiled.get( file ).loadedUrls.map(( url ) =>
				relative( projectRoot, fileURLToPath( url ) )
			)
		)
	);
	assert.deepEqual(
		sources.filter(({ file }) => !reachable.has( file ) ).map((
			{ file }
		) => file ),
		[]
	);
	for (
		const file of [ "src/styles/_tokens.scss", "src/styles/_shared.scss" ]
	) {
		assert.equal(
			compiled.get( file ).css,
			"",
			`${file} must remain CSS-free until included`
		);
	}
});

for ( const [ file, limits ] of Object.entries( entryLimits ) ) {
	void test(`${file} respects raw/gzip CSS and selector budgets`, ( t ) => {
		const { css, selectors, maxSelectorNodes, maxSelectorLength } = compiled
			.get( file );
		t.diagnostic(
			`${Buffer.byteLength( css )} bytes; ${
				gzipSync( css ).length
			} gzip; ${selectors} selectors`
		);
		assert.deepEqual( budgetFailures( css, limits ), [] );
		assert.ok(
			maxSelectorNodes <= selectorLimits.nodes,
			`${maxSelectorNodes} selector nodes exceeds ${selectorLimits.nodes}`
		);
		assert.ok(
			maxSelectorLength <= selectorLimits.length,
			`${maxSelectorLength} selector characters exceeds ${selectorLimits.length}`
		);
	});
}

void test("budget checks reject stylesheet growth rather than updating their own baseline", () => {
	assert.match(
		budgetFailures( ".a{color:red}", { bytes: 1 }).join( "\n" ),
		/bytes:/
	);
	assert.match(
		budgetFailures( ".a{color:red}", { gzip: 1 }).join( "\n" ),
		/gzip:/
	);
	assert.match(
		budgetFailures( ".a,.b{color:red}", { selectors: 1 }).join( "\n" ),
		/selectors:/
	);
	const metrics = analyzeCss(
		".a:is(.b,.c):not([hidden]) > button::before{content:\"a,b\"}"
	);
	assert.equal( metrics.selectors, 1 );
	assert.ok( metrics.maxSelectorNodes > 5 );
});

void test("new tabs and browser chrome cannot pull deferred page CSS into startup", () => {
	for ( const file of [ "src/styles.scss", "src/internalPage.scss" ] ) {
		for (
			const forbidden of [
				"_settings.scss",
				"_bookmarks.scss",
				"internalViews.scss",
				"_toolbarCustomization.scss",
				"_themeCustomization.scss"
			]
		) {
			assert.ok(
				!modules( file ).includes( forbidden ),
				`${file} eagerly loads ${forbidden}`
			);
		}
	}
	assert.ok(
		!modules( "src/internalPage.scss" ).includes( "_workspace.scss" )
	);
	assert.ok(
		!modules( "src/browser/onboarding/onboarding.scss" ).includes(
			"_settings.scss"
		)
	);
	for (
		const required of [
			"_settings.scss",
			"_bookmarks.scss",
			"_internalPages.scss",
			"_toolbarCustomization.scss"
		]
	) {
		assert.ok(
			modules( "src/styles/internalViews.scss" ).includes( required )
		);
	}
});

void test("shell and iframe emit the same complete runtime metric contract", () => {
	for ( const file of [ "src/styles.scss", "src/internalPage.scss" ] ) {
		const values = declarations( compiled.get( file ).root, ":root" );
		assert.deepEqual(
			Object.fromEntries(
				Object
					.entries( values )
					.filter(([ name ]) => name.startsWith( "--ui-" ) )
					.map(([ name, value ]) => [
						name.slice( 5 ),
						value
					])
			),
			runtimeMetrics
		);
	}
});

void test("length properties register exactly once with valid animation metadata", () => {
	const found = new Set();
	for (
		const file of [
			"src/styles.scss",
			"src/styles/_toolbarCustomization.scss"
		]
	) {
		const names = new Set();
		compiled.get( file ).root.walkAtRules( "property", ( rule ) => {
			assert.ok(
				!names.has( rule.params ),
				`${file}: duplicate @property ${rule.params}`
			);
			names.add( rule.params );
			found.add( rule.params );
			const values = Object.fromEntries(
				rule.nodes.map(( node ) => [ node.prop, node.value ])
			);
			assert.equal( values.syntax.replaceAll( "\"", "" ), "<length>" );
			assert.equal( values.inherits, "true" );
			assert.equal( values["initial-value"], "7px" );
		});
	}
	assert.deepEqual(
		[ ...found ].toSorted(( first, second ) => first.localeCompare( second ) ),
		[ ...geometryProperties ].toSorted(( first, second ) => first.localeCompare( second ) )
	);
});

void test("reduced motion covers descendants and both pseudo elements in both preference paths", () => {
	const root = compiled.get( "src/styles.scss" ).root;
	const scopes = [];
	root.walkRules(( rule ) => {
		if (
			!rule.nodes.some(( node ) => node.prop === "animation-duration" )
		) return;
		const values = Object.fromEntries(
			rule.nodes.filter(( node ) => node.type === "decl" ).map(
				( node ) => {
					assert.equal( node.important, true, node.prop );
					return [ node.prop, node.value ];
				}
			)
		);
		assert.equal( values["animation-duration"], ".01ms" );
		assert.equal( values["transition-duration"], ".01ms" );
		assert.equal( values["animation-iteration-count"], "1" );
		assert.equal( values["scroll-behavior"], "auto" );
		assert.ok(
			rule.selector.includes( "::before" ) && rule
				.selector
				.includes( "::after" )
		);
		scopes.push(
			rule.parent.type === "atrule" ? rule.parent.params : rule.selector
		);
	});
	assert.equal( scopes.length, 2 );
	assert.ok(
		scopes.some(( scope ) => scope.includes( "prefers-reduced-motion" ) )
	);
	assert.ok(
		scopes.some(( scope ) => scope.includes( "data-reduced-motion" ) )
	);
});

void test("all group color classes use their matching runtime colors", () => {
	for ( const color of [ "gray", "blue", "green", "orange", "purple" ] ) {
		const values = declarations(
			compiled.get( "src/styles.scss" ).root,
			`.color-${color}`
		);
		assert.equal( values["--groupColor"], `var(--group-${color})` );
		assert.equal( values["--groupOnColor"], `var(--groupOn-${color})` );
	}
});
