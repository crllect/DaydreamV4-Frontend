import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";

const server = await createServer({
	server: { middlewareMode: true, watch: null, hmr: false },
	optimizeDeps: { noDiscovery: true, include: [] }
});
test.after(() => server.close() );
const load = ( path ) => server.ssrLoadModule( `/src/browser/${path}.ts` );
const protocols = () => load( "shared/protocols/index" );
const schema = () => load( "shared/data/sessionSchema" );
const pages = [
	"newtab",
	"directory",
	"settings",
	"history",
	"downloads",
	"bookmarks"
];
const options = { baseURL: "/app/", shellOrigin: "https://shell.test" };

test("registered roots, settings routes and bounded chrome aliases share canonical identities", async () => {
	const { createProtocolIndex, builtInPages } = await protocols();
	const index = createProtocolIndex( options );
	for ( const page of pages ) {
		for (
			const value of [
				`ddx://${page}`,
				`chrome://${page}/`,
				`/app/pages/${page}.html`,
				`https://shell.test/app/pages/${page}.html`
			]
		) {
			assert.deepEqual( index.resolveURL( value ), {
				status: "resolved",
				target: { kind: "internal", page, url: `ddx://${page}/` }
			});
		}
	}
	for (
		const path of [
			"appearance",
			"profiles",
			"search",
			"privacy",
			"tabs",
			"downloads",
			"accessibility",
			"keyboard",
			"help",
			"about"
		]
	) {
		assert.equal(
			index
				.resolveURL( `ddx://settings/${path}?q=a%26b#section` )
				.target
				.url,
			`ddx://settings/${path}?q=a%26b#section`
		);
	}
	for (
		const value of [
			"ddx://settings/nope",
			"ddx://history/nested",
			"chrome://flags/",
			"chrome://extensions/",
			"ddx://settings/appearance/",
			"ddx://settings/%61ppearance",
			"ddx://settings/appearance/..",
			"ddx://settings/%2e/appearance"
		]
	) assert.equal( index.resolveURL( value ).code, "UNKNOWN_INTERNAL_ROUTE" );
	assert.ok( Object.isFrozen( builtInPages ) );
	assert.ok( builtInPages.every( Object.isFrozen ) );
	assert.doesNotThrow(() => JSON.stringify( builtInPages ) );
});

test("legacy aliases are exact and same-shell, including base path, query and hash", async () => {
	const { createProtocolIndex } = await protocols();
	const index = createProtocolIndex( options );
	assert.equal(
		index
			.resolveURL( "/app/pages/settings.html?q=a%26b%3D%2B#hash" )
			.target
			.url,
		"ddx://settings/?q=a%26b%3D%2B#hash"
	);
	for (
		const value of [
			"https://other.test/pages/settings.html",
			"https://other.test/app/pages/settings.html",
			"https://shell.test/pages/settings.html",
			"https://shell.test/app/pages/settings.html/",
			"https://shell.test/app/pages/%73ettings.html",
			"https://shell.test/app/pages/../pages/settings.html"
		]
	) assert.equal( index.resolveURL( value ).target.kind, "external" );
	assert.equal(
		createProtocolIndex({ ...options, baseURL: "/" })
			.resolveURL( "/pages/settings.html" )
			.target
			.url,
		"ddx://settings/"
	);
});

test("input resolution preserves URL identity, normalizes hosts and only searches with explicit configuration", async () => {
	const { createProtocolIndex, resolveInput } = await protocols();
	const index = createProtocolIndex( options );
	assert.equal(
		resolveInput( "https://example.com/a?q=a%26b#frag", index ).target.url,
		"https://example.com/a?q=a%26b#frag"
	);
	assert.equal(
		resolveInput( "https://example.com/%E2%90%80", index ).target.url,
		"https://example.com/%E2%90%80"
	);
	assert.equal(
		resolveInput( "example.com:8443/a", index ).target.url,
		"https://example.com:8443/a"
	);
	assert.equal(
		resolveInput( "localhost:8080/a", index ).target.url,
		"https://localhost:8080/a"
	);
	assert.equal( resolveInput( "", index ).code, "EMPTY_INPUT" );
	assert.equal(
		resolveInput( "plain search words", index ).code,
		"SEARCH_UNAVAILABLE"
	);
	assert.equal(
		resolveInput( "plain search words", index, {
			buildURL: ( q ) => `https://search.test/?q=${encodeURIComponent( q )}`
		})
			.target
			.url,
		"https://search.test/?q=plain%20search%20words"
	);
	assert.equal(
		resolveInput( "words", index, { buildURL: () => "ddx://settings/" })
			.status,
		"denied"
	);
});

test("unsafe, unsupported and action schemes never become searches or host actions", async () => {
	const { createProtocolIndex, resolveInput } = await protocols();
	const index = createProtocolIndex( options );
	for (
		const value of [
			"foo:bar",
			"javascript:alert(1)",
			"https://user:pass@example.com/",
			"ddx://user@settings/",
			"https://example.com/a\nb",
			"https://example.com/\u0000",
			"https://example.com/%0a",
			"https://",
			"https:example.com",
			"https://example.com/\\evil"
		]
	) assert.equal( resolveInput( value, index ).status, "denied", value );
	for ( const value of [ "mailto:a@example.com", "tel:123" ] ) {
		assert.equal(
			resolveInput( value, index ).code,
			"EXTERNAL_ACTION_UNAVAILABLE"
		);
	}
	for ( const value of [ "ws://example.com/", "wss://example.com/" ] ) {
		assert.equal(
			resolveInput( value, index ).code,
			"UNSUPPORTED_DOCUMENT_SCHEME"
		);
	}
});

test("empty userinfo is not erased into a privileged alias or accepted document", async () => {
	const { createProtocolIndex } = await protocols();
	const index = createProtocolIndex( options );
	for (
		const value of [
			"ddx://@settings/",
			"https://@example.com/",
			"https://@shell.test/app/pages/settings.html"
		]
	) assert.equal( index.resolveURL( value ).status, "denied", value );
	for ( const value of [ "sms:123", "magnet:?xt=urn:btih:test" ] ) {
		assert.equal(
			index
				.resolveURL( value )
				.code,
			"EXTERNAL_ACTION_UNAVAILABLE"
		);
	}
});

test("defaults keep New tab and Google; Directory presentation stays internal without importing the application", async () => {
	const { createDefaultSession, validateSession } = await schema();
	const { getTabPresentation } = await load( "tabs/model/tabPresentation" );
	const session = createDefaultSession();
	assert.equal(
		session.tabs[0].navigation.entries[0].target.url,
		"ddx://newtab/"
	);
	assert.equal( session.tabs[0].title, "New tab" );
	assert.equal( session.newTab.engine, "google" );
	const { createInitialNavigation } = await load( "navigation/history" );
	const directory = {
		...session.tabs[0],
		title: "Directory",
		navigation: createInitialNavigation({
			kind: "internal",
			page: "directory",
			url: "ddx://directory/"
		}, "Directory" )
	};
	assert.deepEqual( getTabPresentation( directory ), {
		title: "Directory",
		page: "directory",
		icon: "internal",
		url: "ddx://directory/"
	});
	assert.deepEqual( validateSession( session ), session );
	assert.deepEqual( getTabPresentation( session.tabs[0]), {
		title: "New tab",
		page: "newtab",
		icon: "internal",
		url: "ddx://newtab/"
	});
	const tab = {
		...session.tabs[0],
		title: "Example",
		navigation: {
			entries: [{
				id: "external",
				title: "Example",
				target: { kind: "external", url: "https://example.com/" }
			}],
			index: 0
		}
	};
	assert.deepEqual( getTabPresentation( tab ), {
		title: "Example",
		icon: "external",
		url: "https://example.com/"
	});
});

test("history and tab duplication deep copy targets with fresh entry IDs while retaining insertion/split behavior", async () => {
	const { createInitialNavigation, cloneNavigation } = await load(
		"navigation/history"
	);
	const { createTab } = await load( "tabs/model/tabTypes" );
	const { duplicateTabs } = await load( "tabs/model/tabDuplication" );
	const target = {
		kind: "internal",
		page: "settings",
		url: "ddx://settings/"
	};
	const nav = createInitialNavigation( target, "Settings" );
	assert.notEqual( nav.entries[0].target, target );
	const copy = cloneNavigation( nav );
	assert.equal( copy.index, 0 );
	assert.notEqual( copy.entries[0].id, nav.entries[0].id );
	copy.entries[0].target.url = "ddx://settings/about";
	assert.equal( nav.entries[0].target.url, "ddx://settings/" );
	const a = createTab(), b = createTab();
	const split = { left: a.id, right: b.id, ratio: 0.4 };
	const result = duplicateTabs([ a, b ], [ a.id ], [ split ]);
	assert.deepEqual( result.tabs.map(( t ) => t.id ), [
		a.id,
		b.id,
		result.copies.get( a.id ).id,
		result.copies.get( b.id ).id
	]);
	assert.equal( result.splits[1].ratio, 0.4 );
	assert.notEqual(
		result.copies.get( a.id ).navigation.entries[0].id,
		a.navigation.entries[0].id
	);
	assert.notEqual(
		result.copies.get( a.id ).navigation.entries[0].target,
		a.navigation.entries[0].target
	);
});

test("multi-entry duplication retains a nonzero selected index and independently clones every entry", async () => {
	const { cloneNavigation } = await load( "navigation/history" );
	const { createTab } = await load( "tabs/model/tabTypes" );
	const { duplicateTabs } = await load( "tabs/model/tabDuplication" );
	const original = createTab();
	original.navigation = {
		entries: [ "newtab", "settings", "history" ].map(( page, i ) => ({
			id: `original-${i}`,
			title: page,
			target: { kind: "internal", page, url: `ddx://${page}/` }
		})),
		index: 1
	};
	const before = structuredClone( original.navigation );
	const duplicate = duplicateTabs([ original ], [ original.id ], [] )
		.copies
		.get( original.id );
	for (
		const copy of [
			cloneNavigation( original.navigation ),
			duplicate.navigation
		]
	) {
		assert.equal( copy.index, 1 );
		assert.equal( copy.entries.length, 3 );
		assert.equal( copy.entries[copy.index].target.url, "ddx://settings/" );
		assert.equal(
			new Set( copy.entries.map(( entry ) => entry.id ) ).size,
			3
		);
		copy.entries.forEach(( entry, i ) => {
			assert.ok(
				!before.entries.some(( source ) => source.id === entry.id )
			);
			assert.notEqual( entry, original.navigation.entries[i]);
			assert.notEqual(
				entry.target,
				original.navigation.entries[i].target
			);
			assert.deepEqual( entry.target, before.entries[i].target );
			entry.target.url = "ddx://downloads/";
			entry.title = "Changed";
		});
		copy.entries.pop();
		assert.deepEqual( original.navigation, before );
	}
});

test("strict schema rejects corrupt new records rather than normalizing them as legacy", async () => {
	const { createDefaultSession, validateSession } = await schema();
	const mutate = ( fn ) => {
		const value = createDefaultSession();
		fn( value );
		return value;
	};
	for (
		const value of [
			null,
			{},
			mutate(( s ) => s.tabs[0].navigation.index = -1 ),
			mutate(( s ) => s.tabs[0].navigation.index = 1 ),
			mutate(( s ) => s.tabs[0].navigation.index = 0.5 ),
			mutate(( s ) => s.tabs.push( structuredClone( s.tabs[0]) ) ),
			mutate(( s ) =>
				s.tabs[0].navigation.entries.push(
					structuredClone( s.tabs[0].navigation.entries[0])
				)
			),
			mutate(( s ) => s.tabs[0].navigation.entries[0].target.url = "ddx://settings/" ),
			mutate(( s ) =>
				s.tabs[0].navigation.entries[0].target = {
					kind: "external",
					url: "javascript:alert(1)"
				}
			),
			mutate(( s ) => s.tabs[0].navigation.entries[0].target.url = "chrome://newtab/" ),
			mutate(( s ) => delete s.tabs[0].navigation ),
			mutate(( s ) => s.tabs[0].page = "newtab" ),
			mutate(( s ) =>
				s.splits.push({
					left: s.activeId,
					right: "missing",
					ratio: 0.5
				})
			),
			mutate(( s ) => s.activeId = "missing" ),
			mutate(( s ) => s.newTab.engine = "unknown" ),
			mutate(( s ) => s.tabs[0].title = "x".repeat( 16 * 1024 * 1024 ) )
		]
	) assert.throws(() => validateSession( value ) );
	const s = createDefaultSession();
	const { createTab } = await load( "tabs/model/tabTypes" );
	s.tabs.push( createTab() );
	s.splits = [{ left: s.tabs[0].id, right: s.tabs[1].id, ratio: 0.5 }];
	assert.deepEqual( validateSession( s ), s );
	for ( const ratio of [ 0.1, 0.9, NaN ] ) {
		assert.throws(() => validateSession({ ...s, splits: [{ ...s.splits[0], ratio }]}) );
	}
	assert.throws(() => validateSession({ ...s, splits: [ ...s.splits, s.splits[0]]}) );
	s.tabs[1].navigation.entries[0].id = s.tabs[0].navigation.entries[0].id;
	assert.throws(() => validateSession( s ) );
});

test("strict snapshots retain all HTTP(S) hosts, wallpaper and entry IDs without leaking optional undefined fields", async () => {
	const { createDefaultSession, validateSession } = await schema();
	const s = createDefaultSession();
	s.theme.custom.backgroundImage = "data:image/png;base64,YQ==";
	s.tabs[0].groupId = undefined;
	s.tabs[0].navigation.entries[0].target = {
		kind: "external",
		url: "https://session.invalid/pages/settings.html"
	};
	const saved = validateSession( s );
	assert.equal(
		saved.theme.custom.backgroundImage,
		"data:image/png;base64,YQ=="
	);
	assert.equal(
		saved.tabs[0].navigation.entries[0].id,
		s.tabs[0].navigation.entries[0].id
	);
	assert.equal( Object.hasOwn( saved.tabs[0], "groupId" ), false );
	assert.notEqual( saved.tabs[0], s.tabs[0]);
});

test("strict preference validation distinguishes empty arrays from empty objects", async () => {
	const { createDefaultSession, validateSession } = await schema();
	const s = createDefaultSession();
	s.newTab.shortcuts = {};
	assert.throws(() => validateSession( s ) );
});

test("explicit legacy normalization preserves query values and preferences, never consumes new navigation records", async () => {
	const { normalizeLegacySession, validateSession, createDefaultSession } = await schema();
	const legacy = {
		tabs: [{
			id: "old",
			title: "ignored",
			page: "settings",
			query: "a&b=+#?"
		}],
		activeId: "old"
	};
	const s = normalizeLegacySession( legacy );
	assert.equal(
		s.tabs[0].navigation.entries[0].target.url,
		"ddx://settings/?q=a%26b%3D%2B%23%3F"
	);
	assert.equal(
		new URL( s.tabs[0].navigation.entries[0].target.url ).searchParams.get(
			"q"
		),
		"a&b=+#?"
	);
	assert.equal( s.tabs[0].title, "Settings" );
	assert.doesNotThrow(() => validateSession( s ) );
	assert.equal( normalizeLegacySession( createDefaultSession() ), undefined );
	assert.equal(
		normalizeLegacySession({
			tabs: [{ id: "bad", title: "bad", navigation: {}}]
		}),
		undefined
	);
});

test("transitional persistence restore does not reinterpret canonical history as legacy page/query", async () => {
	const { createDefaultSession } = await schema();
	const saved = createDefaultSession();
	saved.tabs[0].navigation.entries[0].target = {
		kind: "external",
		url: "https://example.com/a?q=1#hash"
	};
	const previous = Object.getOwnPropertyDescriptor(
		globalThis,
		"localStorage"
	);
	Object.defineProperty( globalThis, "localStorage", {
		configurable: true,
		value: {
			getItem: ( key ) => key.endsWith( ":wallpaper" ) ? null : JSON.stringify( saved )
		}
	});
	try {
		const { restoreSession } = await load( "shared/data/browserSession" );
		assert.deepEqual( restoreSession(), saved );
	} finally {
		if ( previous ) {
			Object.defineProperty( globalThis, "localStorage", previous );
		} else delete globalThis.localStorage;
	}
});
