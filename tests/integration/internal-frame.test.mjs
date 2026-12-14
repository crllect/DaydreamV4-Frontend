import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import test from "node:test";
import { startFrontendFixture } from "../fixtures/frontend-server.mjs";

test(
	"internal deadline and transaction listeners are cleared and stale callbacks are binding-fenced",
	{ timeout: 30000 },
	async () => {
		const fixture = await startFrontendFixture();
		const browser = await chromium.launch({
			executablePath: process.env.RPC_CHROMIUM_EXECUTABLE_PATH,
			headless: true
		});
		try {
			const page = await browser.newPage();
			await page.goto( fixture.url + "internal-frame-test.html" );
			const result = await page.evaluate( async () => {
				const { createInternalFrameBridge, internalRenderDeadline } = await import(
					"/src/browser/internalPages/internalFrameBridge.ts"
				);
				const frame = document.createElement( "iframe" );
				document.body.append( frame );
				const originalSet = window.setTimeout,
					originalClear = window.clearTimeout;
				const timers = new Map(),
					callbacks = [],
					failures = [],
					aborts = [];
				let id = 900000;
				const windowListeners = new Set(), frameListeners = new Set();
				const addWindow = window.addEventListener,
					removeWindow = window.removeEventListener;
				const addFrame = frame.addEventListener,
					removeFrame = frame.removeEventListener;
				window.setTimeout = ( callback, delay, ...args ) => {
					if ( delay !== internalRenderDeadline ) {
						return originalSet( callback, delay, ...args );
					}
					callbacks
						.push( callback );
					timers
						.set( ++id, callback );
					return id;
				};
				window.clearTimeout = ( timer ) => {
					timers.delete( timer );
					originalClear( timer );
				};
				window.addEventListener = function ( type, ...args ) {
					if ( type === "message" ) windowListeners.add( args[0]);
					return addWindow.call( this, type, ...args );
				};
				window.removeEventListener = function ( type, ...args ) {
					if ( type === "message" ) windowListeners.delete( args[0]);
					return removeWindow.call( this, type, ...args );
				};
				frame.addEventListener = function ( type, ...args ) {
					if ( type === "load" ) frameListeners.add( args[0]);
					return addFrame.call( this, type, ...args );
				};
				frame.removeEventListener = function ( type, ...args ) {
					if ( type === "load" ) frameListeners.delete( args[0]);
					return removeFrame.call( this, type, ...args );
				};
				const binding = { tabId: "tab", contextId: "ctx" };
				const bridge = createInternalFrameBridge({
					frame,
					binding,
					onCommand () {},
					onRendered () {},
					onFailed: ( c ) => failures.push( c.navigationId )
				});
				const command = ( n ) => ({
					...binding,
					documentId: "doc" + n,
					navigationId: "nav" + n,
					entryId: "entry" + n,
					target: {
						kind: "internal",
						page: "settings",
						url: "ddx://settings/"
					},
					mode: "push",
					index: 0
				});
				const start = ( n ) => {
					const abort = new AbortController();
					aborts.push( abort );
					return bridge.load( command( n ), abort.signal );
				};
				try {
					const first = start( 1 );
					aborts[0].abort();
					await first;
					const afterAbort = timers.size;
					callbacks[0]();
					const second = start( 2 ), third = start( 3 );
					await second;
					callbacks[1]();
					const afterStale = failures.length;
					const pendingTimers = timers.size;
					callbacks[2]();
					await third;
					const fourth = start( 4 );
					bridge.revoke();
					await fourth;
					callbacks[3]();
					return {
						afterAbort,
						afterStale,
						pendingTimers,
						finalTimers: timers.size,
						failures,
						listenersBalanced: windowListeners
									.size + frameListeners.size === 0
					};
				} finally {
					bridge.revoke();
					window.setTimeout = originalSet;
					window.clearTimeout = originalClear;
					window.addEventListener = addWindow;
					window.removeEventListener = removeWindow;
					frame.remove();
				}
			});
			assert.deepEqual( result, {
				afterAbort: 0,
				afterStale: 0,
				pendingTimers: 1,
				finalTimers: 0,
				failures: [ "nav3" ],
				listenersBalanced: true
			});
		} finally {
			await browser.close();
			await fixture.close();
		}
	}
);

for (
	const blocked of [ "**/src/internalPage.tsx*", "**/pages/internal.html" ]
) {
	test(
		`unbooted internal host fails boundedly and fresh transaction recovers: ${blocked}`,
		{ timeout: 30000 },
		async () => {
			const fixture = await startFrontendFixture();
			const browser = await chromium.launch({
				executablePath: process
					.env
					.RPC_CHROMIUM_EXECUTABLE_PATH,
				headless: true
			});
			try {
				const page = await browser.newPage();
				await page.route(
					blocked,
					( route ) => route.abort( "failed" )
				);
				await page.goto( fixture.url + "internal-frame-test.html" );
				await page.evaluate( async () => {
					const { mountInternalFixture } = await import(
						"/tests/fixtures/internal-frame.ts"
					);
					window.h = mountInternalFixture();
					window.h.navigation.submit(
						"left",
						"ddx://settings/privacy"
					);
				});
				await page.waitForFunction(
					() => !!window.h.navigation.snapshot( "left" ).error,
					{},
					{ timeout: 12000 }
				);
				const failed = await page.evaluate(() => window.h.navigation.snapshot( "left" ) );
				assert.equal( failed.loading, false );
				assert.equal( failed.pending, undefined );
				assert.equal( failed.committed.target.url, "ddx://newtab/" );
				assert.match( failed.error.message, /internal page/i );
				await page.unroute( blocked );
				await page.evaluate(() =>
					window.h.navigation.submit(
						"left",
						"ddx://settings/privacy"
					)
				);
				await page.waitForFunction(() => !window.h.navigation.snapshot( "left" ).loading );
				const recovered = await page.evaluate(() =>
					window.h.navigation.snapshot( "left" )
				);
				assert.equal( recovered.error, undefined );
				assert.equal(
					recovered.committed.target.url,
					"ddx://settings/privacy"
				);
				await page.evaluate(() => window.h.dispose() );
			} finally {
				await browser.close();
				await fixture.close();
			}
		}
	);
}

test("owner-projected internal router history", async () => {
	const fixture = await startFrontendFixture();
	const browser = await chromium.launch({
		executablePath: process.env.RPC_CHROMIUM_EXECUTABLE_PATH,
		headless: true
	});
	try {
		const page = await browser.newPage();
		await page.goto( fixture.url + "internal-frame-test.html" );
		assert.deepEqual(
			await page.evaluate( async () => {
				const { createInternalRouterHistory } = await import(
					"/src/browser/internalPages/internalRouterHistory.ts"
				);
				const requested = [],
					router = createInternalRouterHistory(
						"/newtab",
						( change ) => requested.push( change )
					);
				router
					.history
					.set({
						value: "/settings",
						replace: false,
						scroll: false
					});
				const before = router.history.get();
				router.apply( "/settings" );
				const after = router.history.get();
				router.history.go( -1 );
				router.dispose();
				return { before, after, requested };
			}),
			{
				before: "/newtab",
				after: "/settings",
				requested: [{ value: "/settings", replace: false }, {
					delta: -1
				}]
			}
		);
	} finally {
		await browser.close();
		await fixture.close();
	}
});

for ( const base of [ "/", "/nested/app/" ] ) {
	test( `real internal frames ${base}`, { timeout: 90000 }, async ( t ) => {
		const fixture = await startFrontendFixture({ base });
		const browser = await chromium
			.launch({
				executablePath: process
					.env
					.RPC_CHROMIUM_EXECUTABLE_PATH,
				headless: true
			});
		try {
			const page = await browser.newPage({
				viewport: { width: 1280, height: 900 },
				colorScheme: "dark",
				reducedMotion: "reduce"
			});
			const errors = [];
			page.on( "pageerror", ( error ) => errors.push( error.message ) );
			await page.goto( fixture.url + "internal-frame-test.html" );
			await page.evaluate( async ( base ) => {
				const { mountInternalFixture } = await import(
					base + "tests/fixtures/internal-frame.ts"
				);
				window.h = mountInternalFixture();
				window.initial = {
					url: location.href,
					length: history.length
				};
			}, base );
			const go = ( id, value ) =>
				page.evaluate(
					({ id, value }) => window.h.navigation.submit( id, value ),
					{ id, value }
				);
			const settled = async ( id ) => {
				await page
					.waitForFunction(( id ) => {
						const s = window
							.h
							.navigation
							.snapshot( id );
						return !s.loading && !s.pending;
					}, id );
				const s = await page.evaluate(
					( id ) => window.h.navigation.snapshot( id ),
					id
				);
				assert.equal( s.error, undefined );
				return s;
			};
			await t.test("two independent frames, deep path/query and lazy rendered acknowledgement", async () => {
				await go( "left", "ddx://settings/privacy?q=hello" );
				await go( "right", "ddx://history/?q=needle" );
				const [ left, right ] = await Promise.all([
					settled( "left" ),
					settled( "right" )
				]);
				assert.equal(
					left.committed.target.url,
					"ddx://settings/privacy?q=hello"
				);
				assert.equal(
					right.committed.target.url,
					"ddx://history/?q=needle"
				);
				await page
					.frameLocator( "#left" )
					.getByRole( "button", {
						name: "Privacy & security",
						exact: true
					})
					.waitFor();
				assert.equal(
					await page
						.frameLocator( "#right" )
						.getByRole( "textbox", {
							name: "Search history",
							exact: true
						})
						.inputValue(),
					"needle"
				);
				assert.equal(
					await page
						.frameLocator( "#left" )
						.getByRole( "button", {
							name: "Privacy & security",
							exact: true
						})
						.getAttribute( "aria-current" ),
					"page"
				);
				assert.equal(
					await page.locator( "#left" ).getAttribute( "src" ),
					new URL( "pages/internal.html", fixture.url ).href
				);
			});
			await t.test("settings clicks request owner navigation; retained generation and reload rotation", async () => {
				await page.evaluate(() => {
					window.oldDocument = window
						.h
						.frames
						.get( "left" )
						.contentDocument;
					window.oldFrame = window.h.frames.get( "left" );
				});
				const keyboard = page.frameLocator( "#left" ).getByRole(
					"button",
					{ name: "Keyboard shortcuts", exact: true }
				);
				await keyboard.focus();
				await keyboard.press( "Enter" );
				await page.waitForFunction(() =>
					window.h.commands.some(( item ) => item.command.type === "route" )
				);
				await settled( "left" );
				assert.equal(
					await page.evaluate(() =>
						window
							.h
							.navigation
							.snapshot( "left" )
							.committed
							.target
							.url
					),
					"ddx://settings/keyboard?q=hello"
				);
				assert.equal(
					await page.evaluate(() =>
						window.oldDocument === window
							.h
							.frames
							.get( "left" )
							.contentDocument
					),
					true
				);
				await page.evaluate(() => window.h.navigation.back( "left" ) );
				await settled( "left" );
				await page.evaluate(() => window.h.navigation.reload( "left" ) );
				await settled( "left" );
				assert.equal(
					await page.evaluate(() =>
						window.oldDocument === window
							.h
							.frames
							.get( "left" )
							.contentDocument
					),
					false
				);
				assert.equal(
					await page.evaluate(() => window.oldFrame === window.h.frames.get( "left" ) ),
					true
				);
				assert.equal(
					await page.evaluate(() =>
						location.href === window.initial.url && history
								.length === window.initial.length
					),
					true
				);
			});
			await t.test("unknown route denied without newtab fallback; no privileged Window RPC", async () => {
				const before = await page.evaluate(() => window.h.commands.length );
				await page.evaluate(() => {
					const f = window.h.frames.get( "left" );
					window.dispatchEvent(
						new MessageEvent( "message", {
							source: f.contentWindow,
							origin: location.origin,
							data: {
								channel: "daydream-internal-page",
								type: "reset-data"
							}
						})
					);
				});
				assert.equal(
					await page.evaluate(() => window.h.commands.length ),
					before
				);
				assert.equal(
					( await go( "left", "ddx://settings/not-registered" ) )
						.status,
					"denied"
				);
			});
			await t.test("newtab form preserves keyboard submission through the private owner command", async () => {
				await go( "right", "ddx://newtab/" );
				await settled( "right" );
				const input = page.frameLocator( "#right" ).getByRole(
					"textbox",
					{ name: "Search or enter a URL", exact: true }
				);
				await input.fill( "https://example.test/path?q=deep" );
				await input.press( "Enter" );
				await page.waitForFunction(() =>
					window.h.commands.some(( item ) => item.command.type === "submit" )
				);
				assert.equal(
					await page.evaluate(() =>
						window
							.h
							.commands
							.find(( item ) => item.command.type === "submit" )
							.command
							.value
					),
					"https://example.test/path?q=deep"
				);
			});
			assert.deepEqual( errors, [] );
			await page.evaluate(() => window.h.dispose() );
		} finally {
			await browser.close();
			await fixture.close();
		}
	});
}

test( "private port document/navigation authority and Settings-only reset", {
	timeout: 60000
}, async ( t ) => {
	const fixture = await startFrontendFixture();
	const browser = await chromium.launch({
		executablePath: process.env.RPC_CHROMIUM_EXECUTABLE_PATH,
		headless: true
	});
	try {
		const page = await browser.newPage();
		// Test-owned trusted-document stand-in exposes its port only to exercise stale traffic.
		await page.route(
			"**/pages/internal.html",
			( route ) =>
				route.fulfill({
					contentType: "text/html",
					body: `<!doctype html><script>
			window.received=[]; window.boot=crypto.randomUUID();
			addEventListener('message', e=>{if(e.data.type==='init' && e.data.boot===boot && !window.port){window.port=e.ports[0];port.onmessage=e=>received.push(e.data);port.start();port.postMessage({version:1,type:'connected',boot,binding:e.data.binding});}});
			parent.postMessage({channel:'daydream-internal-page',version:1,type:'boot',boot},location.origin);
		</script>`
				})
		);
		await page.goto( fixture.url + "internal-frame-test.html" );
		await page.evaluate( async () => {
			const { createInternalFrameBridge } = await import(
				"/src/browser/internalPages/internalFrameBridge.ts"
			);
			window.frame = document.createElement( "iframe" );
			document.body.append( frame );
			window.actions = [];
			window.renders = [];
			window.failures = [];
			window.binding = { tabId: "tab", contextId: "context" };
			window.bridge = createInternalFrameBridge({
				frame,
				binding,
				onCommand: ( command, binding ) => actions.push({ command, binding }),
				onRendered: ( command, same ) => renders.push({ command, same }),
				onFailed: ( command ) => failures.push( command )
			});
			window.load = ( page, documentId = crypto.randomUUID() ) => {
				window.abort?.abort();
				window.abort = new AbortController();
				window.command = {
					...binding,
					documentId,
					navigationId: crypto.randomUUID(),
					entryId: crypto.randomUUID(),
					target: {
						kind: "internal",
						page,
						url: "ddx://" + page + "/"
					},
					mode: "push",
					index: 0
				};
				window.pending = bridge.load( command, abort.signal );
			};
			load( "newtab" );
		});
		await page.waitForFunction(() =>
			window.frame.contentWindow.port
			&& window.frame.contentWindow.received.length
		);
		const send = ( type, command, override = {}) =>
			page.evaluate(({ type, command: action, override }) => {
				window.frame.contentWindow.port.postMessage({
					version: 1,
					type,
					binding: { ...window.command, ...override },
					command: action
				});
			}, { type, command, override });
		const drain = () =>
			page.evaluate(() => new Promise(( resolve ) => setTimeout( resolve, 40 ) ) );
		await t.test("commands before rendered and old navigation acknowledgements are rejected", async () => {
			await send( "command", { type: "preferences", value: {}});
			await send( "rendered", undefined, { navigationId: "stale" });
			await drain();
			await send( "failed", undefined, { navigationId: "stale" });
			await drain();
			assert.equal(
				await page.evaluate(() => failures.length ),
				0,
				"stale failure cannot terminate active load"
			);
			assert.equal(
				await page.evaluate(() => actions.length + renders.length ),
				0
			);
			await send( "rendered" );
			await page.waitForFunction(() => renders.length === 1 );
			await send( "failed" );
			await drain();
			assert.equal(
				await page.evaluate(() => failures.length ),
				0,
				"late failure cannot replace a committed render"
			);
			await send( "command", { type: "reset-data" });
			await send( "command", { type: "shortcut", action: "new-tab" });
			await drain();
			assert.deepEqual(
				await page.evaluate(() => actions.map(( a ) => a.command.type ) ),
				[ "shortcut" ]
			);
		});
		await t.test("unexpected private ports cannot command", async () => {
			await page.evaluate(() => {
				const f = frame.contentWindow, channel = new MessageChannel();
				f.port.postMessage({
					version: 1,
					type: "command",
					binding: command,
					command: { type: "preferences", value: {}}
				}, [ channel.port1 ]);
				channel.port2.close();
			});
			await drain();
			assert.equal( await page.evaluate(() => actions.length ), 1 );
		});
		await t.test("directory reset denied, settings reset allowed only after acknowledged render", async () => {
			for ( const id of [ "directory", "settings" ] ) {
				await page.evaluate(( id ) => {
					window.prior = frame.contentDocument;
					load( id );
				}, id );
				await page.waitForFunction(() =>
					frame.contentDocument !== window.prior
					&& frame.contentWindow.port
					&& frame.contentWindow.received.length
				);
				await send( "command", { type: "reset-data" });
				await drain();
				assert.equal( await page.evaluate(() => actions.length ), 1 );
				await send( "rendered" );
				await drain();
				await send( "command", { type: "reset-data" });
				await drain();
			}
			assert.deepEqual(
				await page.evaluate(() => actions.map(( a ) => a.command.type ) ),
				[ "shortcut", "reset-data" ]
			);
		});
		await t.test("stop/abort fences an already rendered private port", async () => {
			const count = await page.evaluate(() => frame.contentWindow.received.length );
			await page.evaluate(() => {
				abort.abort();
				bridge.sendState({ themeId: "stopped-secret" });
			});
			await send( "command", { type: "reset-data" });
			await drain();
			assert.equal( await page.evaluate(() => actions.length ), 2 );
			assert.equal(
				await page.evaluate(() => frame.contentWindow.received.length ),
				count
			);
		});
		await t.test("formerly internal document cannot command or receive state", async () => {
			// Establish fresh active authority independently of the preceding abort test.
			await page.evaluate(() => {
				window.prior = frame.contentDocument;
				load( "settings" );
			});
			await page.waitForFunction(() =>
				frame.contentDocument !== window.prior
				&& frame.contentWindow.port
				&& frame.contentWindow.received.length
			);
			await send( "rendered" );
			await drain();
			// Rehome the test-owned sender in the fixture realm, so Chromium's
			// unloaded-document task suppression cannot make this test pass by itself.
			await page.evaluate(() => {
				window.oldMessages = [];
				window.oldPort = undefined;
				const transfer = new MessageChannel();
				transfer.port1.onmessage = ( e ) => {
					window.oldPort = e.ports[0];
					oldPort.onmessage = ( e ) => oldMessages.push( e.data );
					oldPort.start();
					transfer.port1.close();
				};
				transfer.port2.postMessage( null, [
					frame.contentWindow.port
				]);
				transfer.port2.close();
			});
			await page.waitForFunction(() => !!window.oldPort );
			await page.evaluate(() => {
				bridge.sendState({ themeId: "active-proof" });
				oldPort.postMessage({
					version: 1,
					type: "command",
					binding: command,
					command: { type: "reset-data" }
				});
			});
			await page.waitForFunction(() =>
				oldMessages.some(( m ) => m.state?.themeId === "active-proof" )
				&& actions.length === 3
			);
			assert.equal(
				await page.evaluate(() => abort.signal.aborted ),
				false
			);
			assert.equal( await page.evaluate(() => actions.length ), 3 );
			await page.evaluate(() => {
				frame.src = "/internal-frame-test.html";
			});
			await page.waitForFunction(() =>
				frame.contentWindow.location.pathname
					=== "/internal-frame-test.html"
			);
			const count = await page.evaluate(() => oldMessages.length );
			await page.evaluate(() => {
				bridge.sendState({ themeId: "secret" });
				oldPort.postMessage({
					version: 1,
					type: "command",
					binding: command,
					command: { type: "reset-data" }
				});
			});
			await drain();
			assert.deepEqual(
				await page.evaluate(() => ({
					actions: actions.length,
					messages: oldMessages.length,
					aborted: abort
						.signal
						.aborted
				})),
				{ actions: 3, messages: count, aborted: false }
			);
			await page.evaluate(() => bridge.revoke() );
		});
	} finally {
		await browser.close();
		await fixture.close();
	}
});

test(
	"acknowledgement waits for actual lazy page content",
	{ timeout: 60000 },
	async () => {
		const fixture = await startFrontendFixture();
		const browser = await chromium.launch({
			executablePath: process.env.RPC_CHROMIUM_EXECUTABLE_PATH,
			headless: true
		});
		let release;
		const gate = new Promise(( resolve ) => {
			release = resolve;
		});
		try {
			const page = await browser.newPage();
			let requested = false;
			await page.route(
				"**/src/components/frame/InternalPage.tsx*",
				async ( route ) => {
					requested = true;
					await gate;
					await route.continue();
				}
			);
			await page.goto( fixture.url + "internal-frame-test.html" );
			await page.evaluate( async () => {
				const { mountInternalFixture } = await import(
					"/tests/fixtures/internal-frame.ts"
				);
				window.h = mountInternalFixture();
				window.h.navigation.submit( "left", "ddx://settings/privacy" );
			});
			await page.waitForFunction(() =>
				document
					.querySelector( "#left" )
					?.contentDocument
					?.querySelector( "#root" )
			);
			for ( let i = 0; i < 100 && !requested; i++ ) {
				await new Promise(
					( resolve ) => setTimeout( resolve, 20 )
				);
			}
			assert.equal( requested, true );
			const blocked = await page.evaluate(() => window.h.navigation.snapshot( "left" ) );
			assert.equal( blocked.loading, true );
			assert.equal( blocked.committed.target.url, "ddx://newtab/" );
			release();
			await page.waitForFunction(() => !window.h.navigation.snapshot( "left" ).loading );
			assert.equal(
				await page
					.frameLocator( "#left" )
					.getByRole( "button", {
						name: "Privacy & security",
						exact: true
					})
					.getAttribute( "aria-current" ),
				"page"
			);
			await page.evaluate(() => window.h.dispose() );
		} finally {
			release();
			await browser.close();
			await fixture.close();
		}
	}
);

test(
	"unavailable lazy renderer fails without committing and reload recovers on first load without a service worker",
	{ timeout: 60000 },
	async () => {
		const fixture = await startFrontendFixture();
		const browser = await chromium.launch({
			executablePath: process.env.RPC_CHROMIUM_EXECUTABLE_PATH,
			headless: true
		});
		try {
			const page = await browser.newPage();
			const errors = [];
			page.on( "pageerror", ( error ) => errors.push( error.message ) );
			await page.route(
				"**/src/components/frame/InternalPage.tsx*",
				( route ) => route.abort( "failed" )
			);
			await page.goto( fixture.url + "internal-frame-test.html" );
			assert.equal(
				await page.evaluate(() => navigator.serviceWorker.controller ),
				null
			);
			assert.equal(
				await page.evaluate( async () =>
					( await navigator.serviceWorker.getRegistrations() ).length
				),
				0
			);
			await page.evaluate( async () => {
				const { mountInternalFixture } = await import(
					"/tests/fixtures/internal-frame.ts"
				);
				window.h = mountInternalFixture();
				window.h.navigation.submit( "left", "ddx://settings/privacy" );
			});
			await page.waitForFunction(() =>
				Boolean( window.h.navigation.snapshot( "left" ).error )
			);
			const failed = await page.evaluate(() => window.h.navigation.snapshot( "left" ) );
			assert.equal( failed.loading, false );
			assert.equal( failed.committed.target.url, "ddx://newtab/" );
			assert.equal( failed.canGoBack, false );
			assert.match( failed.error.message, /internal page/i );
			await page.unroute( "**/src/components/frame/InternalPage.tsx*" );
			await page.evaluate(() =>
				window.h.navigation.submit( "left", "ddx://settings/privacy" )
			);
			await page.waitForFunction(() => !window.h.navigation.snapshot( "left" ).loading );
			assert.equal(
				await page.evaluate(() => window.h.navigation.snapshot( "left" ).error ),
				undefined
			);
			assert.equal(
				await page.evaluate(() =>
					window.h.navigation.snapshot( "left" ).committed.target.url
				),
				"ddx://settings/privacy"
			);
			assert.deepEqual( errors, [] );
			await page.evaluate(() => window.h.dispose() );
		} finally {
			await browser.close();
			await fixture.close();
		}
	}
);

test( "child rejects wrong boot, source, unexpected ports and repeated init", {
	timeout: 60000
}, async () => {
	const fixture = await startFrontendFixture();
	const browser = await chromium.launch({
		executablePath: process.env.RPC_CHROMIUM_EXECUTABLE_PATH,
		headless: true
	});
	try {
		const page = await browser.newPage();
		await page.goto( fixture.url + "internal-frame-test.html" );
		await page.evaluate(() => {
			window.boots = [];
			window.replies = [];
			addEventListener( "message", ( e ) => {
				if ( e.data.type === "boot" ) boots.push( e.data.boot );
			});
			window.frame = document.createElement( "iframe" );
			frame.id = "child";
			frame.src = "/pages/internal.html";
			document.body.append( frame );
		});
		await page.waitForFunction(() => boots.length === 1 );
		await page.evaluate(() => {
			window.binding = {
				tabId: "tab",
				contextId: "ctx",
				documentId: "doc",
				navigationId: "nav",
				entryId: "entry",
				target: {
					kind: "internal",
					page: "settings",
					url: "ddx://settings/privacy"
				},
				mode: "push",
				index: 0
			};
			window.channels = [];
		});
		await page.evaluate(() => {
			const other = document.createElement( "iframe" );
			other.srcdoc =
				`<script>const c=new MessageChannel();parent.channels.push(c);c.port1.onmessage=e=>parent.replies.push(e.data);parent.frame.contentWindow.postMessage({channel:'daydream-internal-page',version:1,type:'init',boot:parent.boots[0],binding:parent.binding},parent.location.origin,[c.port2]);parent.wrongSourceSent=true;<\/script>`;
			document.body.append( other );
		});
		await page.waitForFunction(() => window.wrongSourceSent );
		await page.waitForTimeout( 40 );
		assert.equal(
			await page.evaluate(() => replies.length ),
			0,
			"wrong source alone rejects init"
		);
		await page.evaluate(() => {
			const c = new MessageChannel();
			channels.push( c );
			c.port1.onmessage = ( e ) => replies.push( e.data );
			frame.contentWindow.dispatchEvent(
				new frame.contentWindow.MessageEvent( "message", {
					source: window,
					origin: "https://wrong.test",
					data: {
						channel: "daydream-internal-page",
						version: 1,
						type: "init",
						boot: boots[0],
						binding
					},
					ports: [ c.port2 ]
				})
			);
		});
		await page.waitForTimeout( 40 );
		assert.equal(
			await page.evaluate(() => replies.length ),
			0,
			"wrong origin alone rejects init"
		);
		await page.evaluate(() => {
			window.init = ( boot, count = 1 ) => {
				const c = new MessageChannel();
				channels.push( c );
				c.port1.onmessage = ( e ) => replies.push( e.data );
				const ports = [ c.port2 ];
				if ( count === 2 ) ports.push( new MessageChannel().port2 );
				frame.contentWindow.postMessage(
					{
						channel: "daydream-internal-page",
						version: 1,
						type: "init",
						boot,
						binding: window.binding
					},
					location.origin,
					ports
				);
			};
			init( crypto.randomUUID() );
		});
		await page.waitForTimeout( 40 );
		assert.equal(
			await page.evaluate(() => replies.length ),
			0,
			"wrong boot alone rejects init"
		);
		await page.evaluate(() => init( boots[0], 2 ) );
		await page.waitForTimeout( 40 );
		assert.equal(
			await page.evaluate(() => replies.length ),
			0,
			"two ports alone reject init"
		);
		await page.waitForTimeout( 30 );
		await page.evaluate(() => {
			for ( const c of channels ) {
				c.port1.postMessage({
					version: 1,
					type: "navigate",
					binding,
					route: "/settings/privacy"
				});
			}
		});
		await page.waitForTimeout( 30 );
		assert.equal( await page.evaluate(() => replies.length ), 0 );
		await page.evaluate(() => init( boots[0]) );
		await page.waitForTimeout( 30 );
		await page.evaluate(() =>
			channels.at( -1 ).port1.postMessage({
				version: 1,
				type: "navigate",
				binding,
				route: "/settings/privacy"
			})
		);
		await page.waitForFunction(() => replies.some(( m ) => m.type === "rendered" ) );
		await page.evaluate(() => init( boots[0]) );
		await page.waitForTimeout( 30 );
		await page.evaluate(() =>
			channels.at( -1 ).port1.postMessage({
				version: 1,
				type: "navigate",
				binding: { ...binding, navigationId: "replayed" },
				route: "/settings/keyboard"
			})
		);
		await page.waitForTimeout( 30 );
		assert.equal(
			await page
				.frameLocator( "#child" )
				.getByRole( "button", {
					name: "Privacy & security",
					exact: true
				})
				.getAttribute( "aria-current" ),
			"page"
		);
	} finally {
		await browser.close();
		await fixture.close();
	}
});

test( "direct entries, unknown routes and normalized action adapter", {
	timeout: 60000
}, async () => {
	const fixture = await startFrontendFixture({ base: "/base/" });
	const browser = await chromium.launch({
		executablePath: process.env.RPC_CHROMIUM_EXECUTABLE_PATH,
		headless: true
	});
	try {
		const page = await browser.newPage({ reducedMotion: "reduce" });
		for (
			const id of [
				"newtab",
				"directory",
				"settings",
				"history",
				"downloads",
				"bookmarks"
			]
		) {
			await page.goto( fixture.url + `pages/${id}.html?q=needle` );
			await page
				.locator( id === "newtab" ? ".new-tab-page" : "main" )
				.waitFor();
		}
		await page.goto( fixture.url + "pages/internal.html?route=%2Funknown" );
		assert.equal(
			await page.locator( "main" ).textContent(),
			"Unknown internal page"
		);
		await page.goto( fixture.url + "internal-frame-test.html" );
		assert.deepEqual(
			await page.evaluate( async () => {
				const { createInternalPageActions } = await import(
					"/base/src/browser/internalPages/internalPageActions.ts"
				);
				const calls = [];
				const browser = {
					setNewTabPreferences: ( v ) => calls.push([ "newtab", v.shortcuts.length ]),
					setBrowserPreferences: ( v ) =>
						calls.push([ "browser", typeof v.reducedMotion ]),
					setTheme: ( v ) => calls.push([ "theme", typeof v.id ]),
					setToolbar: ( v ) => calls.push([ "toolbar", !!v ]),
					runShortcutAction: ( a ) => calls.push([ "shortcut", a ]),
					resetAllData: () => calls.push([ "reset" ])
				};
				const act = createInternalPageActions( browser, () => {});
				const binding = {
					target: { kind: "internal", page: "newtab" },
					tabId: "tab"
				};
				act(
					{ type: "preferences", value: { shortcuts: "invalid" }},
					binding
				);
				act({ type: "browser-preferences", value: {}}, binding );
				act({
					type: "appearance",
					change: { field: "themePreferences", value: {}}
				}, binding );
				act({
					type: "appearance",
					change: { field: "toolbar", value: {}}
				}, binding );
				act({ type: "shortcut", action: "new-tab" }, binding );
				act({ type: "shortcut", action: "forged" }, binding );
				act({ type: "reset-data" }, binding );
				act({ type: "reset-data" }, {
					...binding,
					target: { kind: "internal", page: "settings" }
				});
				return calls;
			}),
			[
				[ "newtab", 0 ],
				[ "browser", "boolean" ],
				[ "theme", "string" ],
				[ "toolbar", true ],
				[ "shortcut", "new-tab" ],
				[ "reset" ]
			]
		);
	} finally {
		await browser.close();
		await fixture.close();
	}
});

test( "parent source, origin, port and replay gates before confirmation", {
	timeout: 60000
}, async () => {
	const fixture = await startFrontendFixture();
	const browser = await chromium.launch({
		executablePath: process.env.RPC_CHROMIUM_EXECUTABLE_PATH,
		headless: true
	});
	try {
		const page = await browser.newPage();
		// Suppress automatic boot/confirmation so each gate is reached while active
		// and unconnected. Observe transferred init ports, not merely owner actions.
		await page.route(
			"**/pages/internal.html",
			( route ) =>
				route.fulfill({
					contentType: "text/html",
					body: `<!doctype html><script>
			window.inits=[];window.received=[];
			addEventListener('message',e=>{if(e.data.type==='init'){inits.push({data:e.data,port:e.ports[0]});}});
		</script>`
				})
		);
		await page.goto( fixture.url + "internal-frame-test.html" );
		await page.evaluate( async () => {
			const { createInternalFrameBridge } = await import(
				"/src/browser/internalPages/internalFrameBridge.ts"
			);
			window.frame = document.createElement( "iframe" );
			document.body.append( frame );
			window.actions = [];
			window.renders = [];
			const binding = { tabId: "tab", contextId: "context" };
			window.command = {
				...binding,
				documentId: "doc",
				navigationId: "nav",
				entryId: "entry",
				target: {
					kind: "internal",
					page: "settings",
					url: "ddx://settings/"
				},
				mode: "push",
				index: 0
			};
			window.abort = new AbortController();
			window.bridge = createInternalFrameBridge({
				frame,
				binding,
				onCommand: ( c ) => actions.push( c ),
				onRendered: ( c ) => renders.push( c )
			});
			window.pending = bridge.load( command, abort.signal );
		});
		await page.waitForFunction(() => !!frame.contentWindow.inits );
		for ( const gate of [ "source", "origin", "ports" ] ) {
			await page.evaluate(( gate ) => {
				const channel = new MessageChannel();
				window.dispatchEvent(
					new MessageEvent( "message", {
						source: gate === "source" ? window : frame.contentWindow,
						origin: gate === "origin" ? "https://wrong.test" : location.origin,
						data: {
							channel: "daydream-internal-page",
							version: 1,
							type: "boot",
							boot: crypto.randomUUID()
						},
						ports: gate === "ports" ? [ channel.port1 ] : []
					})
				);
				channel.port2.close();
			}, gate );
			await page.waitForTimeout( 40 );
			assert.equal(
				await page.evaluate(() => frame.contentWindow.inits.length ),
				0,
				`${gate} alone must reject preconnection boot`
			);
		}
		await page.evaluate(() => {
			window.boot = crypto.randomUUID();
			window.sendBoot = ( boot ) =>
				window.dispatchEvent(
					new MessageEvent( "message", {
						source: frame.contentWindow,
						origin: location.origin,
						data: {
							channel: "daydream-internal-page",
							version: 1,
							type: "boot",
							boot
						}
					})
				);
			sendBoot( boot );
		});
		await page.waitForFunction(() => frame.contentWindow.inits.length === 1 );
		await page.evaluate(() => sendBoot( boot ) );
		await page.waitForTimeout( 40 );
		assert.equal(
			await page.evaluate(() => frame.contentWindow.inits.length ),
			1,
			"consumed boot is rejected even before connected confirmation"
		);
		await page.evaluate(() => sendBoot( crypto.randomUUID() ) );
		await page.waitForFunction(() => frame.contentWindow.inits.length === 2 );
		await page.evaluate(() => {
			const child = frame.contentWindow, accepted = child.inits[1];
			window.accepted = accepted;
			accepted.port.onmessage = ( e ) => child.received.push( e.data );
			accepted.port.start();
			accepted.port.postMessage({
				version: 1,
				type: "connected",
				boot: accepted.data.boot,
				binding: command
			});
		});
		await page.waitForFunction(() =>
			frame.contentWindow.received.some(( m ) => m.type === "navigate" )
		);
		await page.evaluate(() =>
			accepted.port.postMessage({
				version: 1,
				type: "rendered",
				binding: command
			})
		);
		await page.waitForFunction(() => renders.length === 1 );
		await page.evaluate(() => {
			bridge.sendState({ themeId: "valid-state" });
			accepted.port.postMessage({
				version: 1,
				type: "command",
				binding: command,
				command: { type: "reset-data" }
			});
		});
		await page.waitForFunction(() =>
			actions.length === 1
			&& frame.contentWindow.received.some(( m ) => m.state?.themeId === "valid-state" )
		);
		assert.equal(
			await page.evaluate(() => abort.signal.aborted ),
			false
		);
		await page.evaluate(() => bridge.revoke() );
	} finally {
		await browser.close();
		await fixture.close();
	}
});

test(
	"malformed route strings are rejected without exceptions or owner actions",
	{ timeout: 60000 },
	async ( t ) => {
		const fixture = await startFrontendFixture();
		const browser = await chromium.launch({
			executablePath: process
				.env
				.RPC_CHROMIUM_EXECUTABLE_PATH,
			headless: true
		});
		try {
			await t.test("parser and action adapter ignore malformed input", async () => {
				const page = await browser.newPage();
				await page.goto( fixture.url + "internal-frame-test.html" );
				const result = await page.evaluate( async () => {
					const { parseInternalRoute, internalRoute } = await import(
						"/src/browser/internalPages/internalRoutes.ts"
					);
					const { createInternalPageActions } = await import(
						"/src/browser/internalPages/internalPageActions.ts"
					);
					const calls = [];
					const act = createInternalPageActions(
						{},
						( ...args ) => calls.push( args )
					);
					const invalid = [ "http://[", "https://[bad", "//[" ];
					const parseErrors = [], actionErrors = [];
					const parsed = invalid.map(( value ) => {
						try {
							return parseInternalRoute( value );
						} catch ( error ) {
							parseErrors.push( error.message );
							return "threw";
						}
					});
					for ( const value of invalid ) {
						try {
							act({
								type: "route",
								change: { value, replace: false }
							}, {
								target: { kind: "internal", page: "settings" },
								tabId: "tab"
							});
						} catch ( error ) {
							actionErrors.push( error.message );
						}
					}
					const deniedCalls = calls.length;
					act({
						type: "route",
						change: { value: "/settings/privacy", replace: false }
					}, {
						target: { kind: "internal", page: "settings" },
						tabId: "tab"
					});
					let driverRejected = false;
					try {
						internalRoute({
							kind: "internal",
							page: "settings",
							url: "http://["
						});
					} catch {
						driverRejected = true;
					}
					return {
						rejected: parsed.every(( value ) => value === undefined ),
						parseErrors,
						actionErrors,
						deniedCalls,
						validCalls: calls.length,
						driverRejected
					};
				});
				assert.deepEqual( result, {
					rejected: true,
					parseErrors: [],
					actionErrors: [],
					deniedCalls: 0,
					validCalls: 1,
					driverRejected: true
				});
				await page.close();
			});
			await t.test("private navigate ignores malformed route and still accepts valid route", async () => {
				const page = await browser.newPage();
				const errors = [];
				page.on( "pageerror", ( e ) => errors.push( e.message ) );
				await page.goto( fixture.url + "internal-frame-test.html" );
				await page.evaluate(() => {
					window.replies = [];
					window.binding = {
						tabId: "tab",
						contextId: "ctx",
						documentId: "doc",
						navigationId: "nav",
						entryId: "entry",
						target: {
							kind: "internal",
							page: "settings",
							url: "ddx://settings/privacy"
						},
						mode: "push",
						index: 0
					};
					addEventListener( "message", ( e ) => {
						if ( e.data.type !== "boot" ) return;
						const c = new MessageChannel();
						window.port = c.port1;
						port.onmessage = ( e ) => replies.push( e.data );
						port.start();
						frame.contentWindow.postMessage(
							{
								channel: "daydream-internal-page",
								version: 1,
								type: "init",
								boot: e.data.boot,
								binding
							},
							location.origin,
							[ c.port2 ]
						);
					});
					window.frame = document.createElement( "iframe" );
					frame.src = "/pages/internal.html";
					document.body.append( frame );
				});
				await page.waitForFunction(() => replies.some(( m ) => m.type === "connected" ) );
				await page.evaluate(() =>
					port.postMessage({
						version: 1,
						type: "navigate",
						binding,
						route: "http://["
					})
				);
				await page.waitForTimeout( 60 );
				assert.deepEqual( errors, [] );
				assert.equal(
					await page.evaluate(() =>
						replies.some(( m ) => m.type === "rendered" || m.type === "command" )
					),
					false
				);
				await page.evaluate(() =>
					port.postMessage({
						version: 1,
						type: "navigate",
						binding,
						route: "/settings/privacy"
					})
				);
				await page.waitForFunction(() => replies.some(( m ) => m.type === "rendered" ) );
				assert.deepEqual( errors, [] );
				await page.close();
			});
			await t.test("standalone malformed route renders unknown rather than crashing", async () => {
				const page = await browser.newPage();
				const errors = [];
				page.on( "pageerror", ( e ) => errors.push( e.message ) );
				await page.goto(
					fixture.url
						+ "pages/internal.html?route="
						+ encodeURIComponent( "http://[" )
				);
				await page.locator( "main" ).waitFor({ timeout: 5000 });
				assert.equal(
					await page.locator( "main" ).textContent(),
					"Unknown internal page"
				);
				assert.deepEqual( errors, [] );
				await page.close();
			});
		} finally {
			await browser.close();
			await fixture.close();
		}
	}
);
