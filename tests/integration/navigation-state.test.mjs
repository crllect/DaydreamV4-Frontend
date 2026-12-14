import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";

const server = await createServer({
	server: { middlewareMode: true, watch: null, hmr: false },
	optimizeDeps: { noDiscovery: true, include: [] }
});
test.after(() => server.close() );
const { createNavigationHarness } = await server.ssrLoadModule(
	"/tests/fixtures/navigation-runtime.ts"
);
const external = ( url ) => ({ kind: "external", url });
const commit = (
	h,
	title = "Page",
	target = h.latestCommand().target,
	type = "commit"
) => h.emit({ ...h.latestCommand(), type, target, title });
const go = ( h, url ) => {
	assert.equal(
		h.navigation.navigate( h.tabId, external( url ) ).status,
		"accepted"
	);
	commit( h );
};

test("snapshot capabilities inspect targets without preparing contexts or changing external history", async () => {
	const h = createNavigationHarness({ hidden: true });
	const tab = h.tabs.get( h.tabId ),
		internal = structuredClone( tab.navigation.entries[0]);
	const unavailable = {
		...structuredClone( internal ),
		id: "external",
		target: external( "https://unsupported.test/" )
	};
	tab.navigation.entries = [ unavailable, internal, {
		...unavailable,
		id: "external-forward"
	}];
	tab.navigation.index = 1;
	const before = structuredClone( tab );
	const prepare = h.contexts.prepare;
	let prepared = 0;
	h.contexts.prepare = ( ...args ) => {
		prepared++;
		return prepare( ...args );
	};
	for ( let i = 0; i < 3; i++ ) {
		const snapshot = h.navigation.snapshot( h.tabId );
		assert.equal( snapshot.canGoBack, false );
		assert.equal( snapshot.canGoForward, false );
		assert.equal( snapshot.canReload, true );
	}
	assert.equal( prepared, 0 );
	assert.equal( h.creates, 0 );
	assert.deepEqual( tab, before );
	assert.equal( h.navigation.back( h.tabId ).status, "unavailable" );
	assert.equal( h.navigation.forward( h.tabId ).status, "unavailable" );
	assert.deepEqual( tab, before );
	tab.navigation.index = 0;
	assert.equal( h.navigation.snapshot( h.tabId ).canReload, false );
	assert.equal( h.navigation.snapshot( h.tabId ).canGoForward, true );
	assert.equal( h.navigation.reload( h.tabId ).status, "unavailable" );
	assert.deepEqual( tab.navigation.entries, before.navigation.entries );
	await h.navigation.dispose();
});

test("push, replace, traverse, reload and restore have one committed history owner", async () => {
	const h = createNavigationHarness();
	go( h, "https://a.test/" );
	go( h, "https://b.test/" );
	h.navigation.back( h.tabId );
	assert.equal( h.tabs.get( h.tabId ).navigation.index, 2 );
	commit( h );
	assert.equal(
		h.navigation.snapshot( h.tabId ).committed.target.url,
		"https://a.test/"
	);
	h.navigation.navigate( h.tabId, external( "https://c.test/" ) );
	assert.equal( h.tabs.get( h.tabId ).navigation.entries.length, 3 );
	commit( h );
	assert.deepEqual(
		h.tabs.get( h.tabId ).navigation.entries.map(( e ) => e.target.url ),
		[ "ddx://newtab/", "https://a.test/", "https://c.test/" ]
	);
	h.navigation.navigate( h.tabId, external( "https://d.test/" ), {
		replace: true
	});
	commit( h );
	assert.equal( h.tabs.get( h.tabId ).navigation.entries.length, 3 );
	const old = h.latestCommand();
	h.navigation.reload( h.tabId );
	assert.notEqual( h.latestCommand().documentId, old.documentId );
	assert.equal( h.latestCommand().entryId, old.entryId );
	commit( h );
	h.navigation.back( h.tabId );
	commit( h );
	h.navigation.forward( h.tabId );
	commit( h );
	const context = h.latestCommand().contextId;
	h.navigation.restore( h.tabId );
	assert.notEqual( h.latestCommand().contextId, context );
	commit( h );
	assert.equal( h.tabs.get( h.tabId ).navigation.entries.length, 3 );
	await h.navigation.dispose();
});

test("denial/unavailability leave state unchanged; accepted failure retains history and failed target", async () => {
	const h = createNavigationHarness();
	go( h, "https://a.test/" );
	const before = structuredClone( h.tabs.get( h.tabId ) );
	assert.equal(
		h.navigation.submit( h.tabId, "javascript:alert(1)" ).status,
		"denied"
	);
	assert.equal(
		h
			.navigation
			.navigate( h.tabId, external( "https://unsupported.test/" ) )
			.status,
		"unavailable"
	);
	assert.deepEqual( h.tabs.get( h.tabId ), before );
	h.navigation.navigate( h.tabId, external( "https://failure.test/" ) );
	h.emit({
		...h.latestCommand(),
		type: "failure",
		code: "NETWORK",
		message: "offline"
	});
	assert.deepEqual( h.tabs.get( h.tabId ), before );
	assert.equal(
		h.navigation.snapshot( h.tabId ).error.target.url,
		"https://failure.test/"
	);
	assert.equal( h.navigation.snapshot( h.tabId ).loading, false );
	await h.navigation.dispose();
});

test("redirect is re-resolved, committed once and cannot gain internal privilege", async () => {
	const h = createNavigationHarness();
	h.navigation.navigate( h.tabId, external( "https://a.test/" ) );
	commit( h, "Final", external( "https://final.test/" ) );
	commit( h, "duplicate" );
	assert.equal( h.tabs.get( h.tabId ).navigation.entries.length, 2 );
	assert.equal( h.navigation.snapshot( h.tabId ).committed.title, "Final" );
	for (
		const url of [
			"ddx://settings/",
			"https://shell.test/app/pages/settings.html",
			"javascript:alert(1)"
		]
	) {
		h.navigation.navigate( h.tabId, external( "https://a.test/" ) );
		commit( h, "Bad", external( url ) );
		assert.equal(
			h.navigation.snapshot( h.tabId ).committed.target.url,
			"https://final.test/"
		);
		assert.ok( h.navigation.snapshot( h.tabId ).error );
	}
	await h.navigation.dispose();
});

test("all exact identity fields fence stale events across replacement, reload, stop and close", async () => {
	const h = createNavigationHarness();
	go( h, "https://a.test/" );
	const old = h.latestCommand();
	h.navigation.reload( h.tabId );
	h.emit({ ...old, type: "metadata", title: "stale document" });
	assert.notEqual(
		h.navigation.snapshot( h.tabId ).committed.title,
		"stale document"
	);
	assert.notEqual( h.latestCommand().documentId, old.documentId );
	for (
		const key of [
			"tabId",
			"contextId",
			"documentId",
			"navigationId",
			"entryId"
		]
	) {
		const current = h.latestCommand();
		for ( const type of [ "complete", "commit", "metadata", "failure" ] ) {
			h.emit({
				...current,
				[key]: "wrong",
				type,
				title: "bad",
				target: external( "https://bad.test/" ),
				code: "BAD",
				message: "bad"
			});
		}
		assert.equal( h.navigation.snapshot( h.tabId ).loading, true );
		assert.equal( h.navigation.snapshot( h.tabId ).error, undefined );
	}
	commit( h );
	const a = h.latestCommand();
	h.navigation.navigate( h.tabId, external( "https://b.test/" ) );
	for ( const type of [ "complete", "metadata", "commit", "failure" ] ) {
		h.emit({
			...a,
			type,
			title: "bad",
			target: external( "https://bad.test/" ),
			code: "BAD",
			message: "bad"
		});
	}
	assert.equal(
		h.navigation.snapshot( h.tabId ).pending.target.url,
		"https://b.test/"
	);
	const stopped = h.latestCommand();
	h.navigation.stop( h.tabId );
	assert.equal( h.signals.at( -1 ).aborted, true );
	for ( const type of [ "complete", "metadata", "commit", "failure" ] ) {
		h.emit({
			...stopped,
			type,
			title: "bad",
			target: external( "https://bad.test/" ),
			code: "BAD",
			message: "bad"
		});
	}
	assert.equal( h.navigation.snapshot( h.tabId ).error, undefined );
	h.navigation.close( h.tabId );
	h.emit({
		...stopped,
		type: "commit",
		target: external( "https://bad.test/" ),
		title: "bad"
	});
	assert.equal(
		h.tabs.get( h.tabId ).navigation.entries.at( -1 ).target.url,
		"https://a.test/"
	);
	await h.navigation.dispose();
});

test("same-document retains generation and complete allows current metadata", async () => {
	const h = createNavigationHarness();
	go( h, "https://a.test/" );
	const old = h.latestCommand();
	commit( h, "Fragment", external( "https://a.test/#one" ), "same-document" );
	assert.equal( h.latestCommand().documentId, old.documentId );
	assert.equal(
		h.navigation.snapshot( h.tabId ).committed.target.url,
		"https://a.test/#one"
	);
	h.emit({ ...old, type: "complete" });
	h.emit({ ...old, type: "metadata", title: "Updated" });
	assert.equal( h.navigation.snapshot( h.tabId ).committed.title, "Updated" );
	assert.equal( h.navigation.snapshot( h.tabId ).loading, false );
	await h.navigation.dispose();
});

test("hidden tabs queue only the latest command and activate once without hiding disposal", async () => {
	const h = createNavigationHarness({ hidden: true });
	h.navigation.restore( h.tabId );
	h.navigation.navigate( h.tabId, external( "https://a.test/" ) );
	assert.equal( h.creates, 0 );
	assert.equal( h.commands.length, 0 );
	h.contexts.activate( h.tabId );
	h.contexts.activate( h.tabId );
	assert.equal( h.commands.length, 1 );
	assert.equal( h.creates, 1 );
	assert.equal( h.latestCommand().target.url, "https://a.test/" );
	commit( h );
	assert.equal( h.disposals, 0 );
	await h.navigation.dispose();
	assert.equal( h.disposals, 1 );
});

test("close fences before stop and drains late asynchronous attachment resources", async () => {
	let release;
	const late = new Promise(( resolve ) => {
		release = resolve;
	});
	let h;
	h = createNavigationHarness({
		execute: () => late,
		stop: () => {
			h.emit({
				...h.latestCommand(),
				type: "commit",
				target: external( "https://late.test/" ),
				title: "late"
			});
		}
	});
	h.navigation.navigate( h.tabId, external( "https://a.test/" ) );
	h.navigation.close( h.tabId );
	assert.equal( h.signals[0].aborted, true );
	assert.equal( h.tabs.get( h.tabId ).navigation.entries.length, 1 );
	let drained = false;
	const drain = h.navigation.dispose().then(() => {
		drained = true;
	});
	await Promise.resolve();
	assert.equal( drained, false );
	release();
	await drain;
	assert.equal( h.disposals, 1 );
});

test("cleanup errors are collected and surfaced, including synchronous stop errors", async () => {
	const h = createNavigationHarness({
		stop: () => {
			throw new Error( "stop failed" );
		},
		dispose: async () => {
			throw new Error( "dispose failed" );
		}
	});
	h.navigation.home( h.tabId );
	h.navigation.close( h.tabId );
	await assert.rejects(
		h.navigation.dispose(),
		( error ) => error instanceof AggregateError && error.errors.length === 2
	);
});

test("execute rejection is visible and closing a queued tab never creates a handle", async () => {
	const h = createNavigationHarness({
		execute: async () => {
			throw new Error( "attachment failed" );
		}
	});
	h.navigation.home( h.tabId );
	await new Promise(( resolve ) => setImmediate( resolve ) );
	assert.equal(
		h.navigation.snapshot( h.tabId ).error.code,
		"RUNTIME_EXECUTION_FAILED"
	);
	await h.navigation.dispose();
	const hidden = createNavigationHarness({ hidden: true });
	hidden.navigation.restore( hidden.tabId );
	hidden.navigation.close( hidden.tabId );
	hidden.contexts.activate( hidden.tabId );
	await hidden.navigation.dispose();
	assert.equal( hidden.creates, 0 );
});

test("revocation during synchronous create still disposes the returned late handle", async () => {
	const { createContextRegistry } = await server.ssrLoadModule(
		"/src/browser/navigation/runtime.ts"
	);
	let contexts, disposed = 0, executed = 0;
	contexts = createContextRegistry([{
		supports: () => true,
		create () {
			contexts.revoke( "tab" );
			return {
				execute: async () => {
					executed++;
				},
				stop () {},
				dispose: async () => {
					disposed++;
				}
			};
		}
	}]);
	contexts.activate( "tab" );
	const binding = contexts.prepare( "tab", external( "https://a.test/" ) );
	contexts.execute({
		...binding,
		documentId: "doc",
		navigationId: "nav",
		entryId: "entry",
		target: external( "https://a.test/" ),
		mode: "push",
		index: 0
	}, () => {});
	await contexts.dispose();
	assert.equal( executed, 0 );
	assert.equal( disposed, 1 );
});

test("revocation from synchronous execute waits for its late attachment before disposal", async () => {
	const { createContextRegistry } = await server.ssrLoadModule(
		"/src/browser/navigation/runtime.ts"
	);
	let contexts, attached = false, disposedAfterAttachment = false, release;
	const wait = new Promise(( resolve ) => {
		release = resolve;
	});
	contexts = createContextRegistry([{
		supports: () => true,
		create () {
			return {
				execute () {
					contexts.revoke( "tab" );
					return wait.then(() => {
						attached = true;
					});
				},
				stop () {},
				dispose: async () => {
					disposedAfterAttachment = attached;
				}
			};
		}
	}]);
	contexts.activate( "tab" );
	const binding = contexts.prepare( "tab", external( "https://a.test/" ) );
	contexts.execute({
		...binding,
		documentId: "doc",
		navigationId: "nav",
		entryId: "entry",
		target: external( "https://a.test/" ),
		mode: "push",
		index: 0
	}, () => {});
	await Promise.resolve();
	release();
	await contexts.dispose();
	assert.equal( disposedAfterAttachment, true );
});

test("duplicate and restore allocate fresh authority while snapshots cannot mutate live transactions", async () => {
	const h = createNavigationHarness();
	go( h, "https://a.test/" );
	const { cloneNavigation } = await server.ssrLoadModule(
		"/src/browser/navigation/history.ts"
	);
	const original = h.latestCommand();
	const tab = h.tabs.get( h.tabId );
	h.tabs.set( "copy", {
		...tab,
		id: "copy",
		navigation: cloneNavigation( tab.navigation )
	});
	h.contexts.activate( "copy" );
	h.navigation.restore( "copy" );
	const copy = h.latestCommand();
	for (
		const key of [ "contextId", "documentId", "entryId", "navigationId" ]
	) assert.notEqual( copy[key], original[key]);
	h.navigation.restore( h.tabId );
	const restored = h.latestCommand();
	assert.notEqual( restored.contextId, original.contextId );
	assert.notEqual( restored.documentId, original.documentId );
	assert.equal( restored.entryId, original.entryId );
	const snapshot = h.navigation.snapshot( h.tabId );
	snapshot.pending.target.url = "https://bad.test/";
	snapshot.committed.title = "bad";
	assert.equal(
		h.navigation.snapshot( h.tabId ).pending.target.url,
		"https://a.test/"
	);
	assert.equal( h.navigation.snapshot( h.tabId ).committed.title, "Page" );
	await h.navigation.dispose();
});

test("no supplied driver means production external navigation remains unavailable", async () => {
	const { createContextRegistry } = await server.ssrLoadModule(
		"/src/browser/navigation/runtime.ts"
	);
	const contexts = createContextRegistry([] );
	contexts.activate( "tab" );
	assert.equal(
		contexts.prepare( "tab", external( "https://a.test/" ) ),
		undefined
	);
	await contexts.dispose();
});

test("trusted constructor search provider resolves submissions without accepting per-page policy", async () => {
	const missing = createNavigationHarness();
	assert.equal(
		missing.navigation.submit( missing.tabId, "some words" ).code,
		"SEARCH_UNAVAILABLE"
	);
	await missing.navigation.dispose();
	const h = createNavigationHarness({
		search: () => ({
			buildURL: ( query ) => `https://search.test/?q=${encodeURIComponent( query )}`
		})
	});
	assert.equal(
		h.navigation.submit( h.tabId, "some words" ).status,
		"accepted"
	);
	assert.equal(
		h.latestCommand().target.url,
		"https://search.test/?q=some%20words"
	);
	const before = h.navigation.snapshot( h.tabId );
	assert.equal(
		h.navigation.submit( h.tabId, "javascript:alert(1)" ).status,
		"denied"
	);
	assert.equal(
		h
			.navigation
			.navigate( h.tabId, external( "https://unsupported.test/" ) )
			.status,
		"unavailable"
	);
	assert.deepEqual( h.navigation.snapshot( h.tabId ), before );
	await h.navigation.dispose();
});

test("old handles and asynchronous rejection cannot change a restored transaction", async () => {
	let reject;
	const oldExecution = new Promise(( _resolve, fail ) => {
		reject = fail;
	});
	let count = 0;
	const h = createNavigationHarness({
		execute: () => count++ === 0 ? oldExecution : Promise.resolve()
	});
	h.navigation.home( h.tabId );
	const old = h.latestCommand();
	h.navigation.restore( h.tabId );
	for (
		const type of [
			"accepted",
			"complete",
			"commit",
			"same-document",
			"metadata",
			"failure"
		]
	) {
		h.emitFrom( 0, {
			...old,
			type,
			title: "bad",
			target: external( "https://bad.test/" ),
			code: "BAD",
			message: "bad"
		});
	}
	reject( new Error( "stale asynchronous failure" ) );
	await new Promise(( resolve ) => setImmediate( resolve ) );
	assert.equal( h.navigation.snapshot( h.tabId ).loading, true );
	assert.equal( h.navigation.snapshot( h.tabId ).error, undefined );
	commit( h );
	const current = h.latestCommand();
	h.navigation.close( h.tabId );
	const before = structuredClone( h.tabs.get( h.tabId ) );
	for (
		const type of [
			"accepted",
			"complete",
			"commit",
			"same-document",
			"metadata",
			"failure"
		]
	) {
		h.emit({
			...current,
			type,
			title: "bad",
			target: external( "https://bad.test/" ),
			code: "BAD",
			message: "bad"
		});
	}
	assert.deepEqual( h.tabs.get( h.tabId ), before );
	assert.equal( h.navigation.home( h.tabId ).status, "unavailable" );
	await h.navigation.dispose();
});

test("same-document route commands keep document authority while committing their own history entry", async () => {
	const h = createNavigationHarness();
	h.navigation.navigate( h.tabId, {
		kind: "internal",
		page: "settings",
		url: "ddx://settings/"
	});
	commit( h );
	const first = h.latestCommand();
	h.navigation.navigate( h.tabId, {
		kind: "internal",
		page: "settings",
		url: "ddx://settings/appearance"
	});
	assert.equal( h.latestCommand().documentId, first.documentId );
	assert.notEqual( h.latestCommand().navigationId, first.navigationId );
	commit( h, "Appearance", h.latestCommand().target, "same-document" );
	assert.equal(
		h.navigation.snapshot( h.tabId ).committed.target.url,
		"ddx://settings/appearance"
	);
	assert.equal( h.tabs.get( h.tabId ).navigation.entries.length, 3 );
	h.navigation.reload( h.tabId );
	assert.notEqual( h.latestCommand().documentId, first.documentId );
	commit( h );
	go( h, "https://a.test/path" );
	const externalDocument = h.latestCommand().documentId;
	h.navigation.navigate( h.tabId, external( "https://a.test/path#section" ) );
	assert.equal( h.latestCommand().documentId, externalDocument );
	commit( h, "Section", h.latestCommand().target, "same-document" );
	assert.equal(
		h.navigation.snapshot( h.tabId ).committed.target.url,
		"https://a.test/path#section"
	);
	h.navigation.navigate( h.tabId, external( "https://b.test/" ) );
	assert.notEqual( h.latestCommand().documentId, externalDocument );
	await h.navigation.dispose();
});

for ( const callback of [ "abort", "stop" ] ) {
	test(`replacement cannot start after registry disposal from ${callback}`, async () => {
		const { createContextRegistry } = await server.ssrLoadModule(
			"/src/browser/navigation/runtime.ts"
		);
		let contexts, armed = false, drain;
		const executions = [];
		const dispose = () => {
			if ( armed ) {
				armed = false;
				drain = contexts.dispose();
			}
		};
		contexts = createContextRegistry([{
			supports: () => true,
			create () {
				return {
					execute ( command, signal ) {
						executions.push({ command, signal });
						if ( callback === "abort" ) {
							signal.addEventListener( "abort", dispose, {
								once: true
							});
						}
						return Promise.resolve();
					},
					stop () {
						if ( callback === "stop" ) dispose();
					},
					dispose: async () => {}
				};
			}
		}]);
		contexts.activate( "tab" );
		const binding = contexts.prepare(
			"tab",
			external( "https://a.test/" )
		);
		const command = ( navigationId ) => ({
			...binding,
			navigationId,
			documentId: navigationId,
			entryId: navigationId,
			target: external( "https://a.test/" ),
			mode: "push",
			index: 0
		});
		contexts.execute( command( "first" ), () => {});
		armed = true;
		contexts.execute( command( "disposed-replacement" ), () => {});
		await drain;
		assert.deepEqual( executions.map(( e ) => e.command.navigationId ), [
			"first"
		]);
		assert.equal( executions[0].signal.aborted, true );
	});

	test(`replacement cannot start after reentrant revocation from ${callback}`, async () => {
		const { createContextRegistry } = await server.ssrLoadModule(
			"/src/browser/navigation/runtime.ts"
		);
		let contexts,
			armed = false,
			release,
			attachmentFinished = false,
			disposedAfterAttachment = false;
		const executions = [];
		const attachment = new Promise(( resolve ) => {
			release = () => {
				attachmentFinished = true;
				resolve();
			};
		});
		const revoke = () => {
			if ( armed ) {
				armed = false;
				contexts.revoke( "tab" );
			}
		};
		contexts = createContextRegistry([{
			supports: () => true,
			create () {
				return {
					execute ( command, signal ) {
						executions.push({ command, signal });
						if ( callback === "abort" ) {
							signal.addEventListener( "abort", revoke, {
								once: true
							});
						}
						return attachment;
					},
					stop () {
						if ( callback === "stop" ) revoke();
					},
					dispose: async () => {
						disposedAfterAttachment = attachmentFinished;
					}
				};
			}
		}]);
		contexts.activate( "tab" );
		const binding = contexts.prepare(
			"tab",
			external( "https://a.test/" )
		);
		const command = ( navigationId ) => ({
			...binding,
			navigationId,
			documentId: navigationId,
			entryId: navigationId,
			target: external( "https://a.test/" ),
			mode: "push",
			index: 0
		});
		contexts.execute( command( "first" ), () => {});
		armed = true;
		contexts.execute( command( "revoked-replacement" ), () => {});
		const drain = contexts.dispose();
		await Promise.resolve();
		assert.equal( disposedAfterAttachment, false );
		release();
		await drain;
		assert.deepEqual( executions.map(( e ) => e.command.navigationId ), [
			"first"
		]);
		assert.equal( executions[0].signal.aborted, true );
		assert.equal( disposedAfterAttachment, true );
	});

	test(`newer nested replacement wins over outer replacement during ${callback}`, async () => {
		const { createContextRegistry } = await server.ssrLoadModule(
			"/src/browser/navigation/runtime.ts"
		);
		let contexts,
			nested,
			armed = false,
			release,
			attached = false,
			disposedAfterAttachment = false;
		const executions = [], events = [];
		const attachment = new Promise(( resolve ) => {
			release = () => {
				attached = true;
				resolve();
			};
		});
		const replace = () => {
			if ( armed ) {
				armed = false;
				contexts.execute( nested, ( event ) => events.push( event ) );
			}
		};
		let emit;
		contexts = createContextRegistry([{
			supports: () => true,
			create ( _binding, send ) {
				emit = send;
				return {
					execute ( command, signal ) {
						executions.push({ command, signal });
						if ( callback === "abort" ) {
							signal.addEventListener( "abort", replace, {
								once: true
							});
						}
						return command.navigationId === "nested" ? attachment : Promise.resolve();
					},
					stop () {
						if ( callback === "stop" ) replace();
					},
					dispose: async () => {
						disposedAfterAttachment = attached;
					}
				};
			}
		}]);
		contexts.activate( "tab" );
		const binding = contexts.prepare(
			"tab",
			external( "https://a.test/" )
		);
		const command = ( navigationId ) => ({
			...binding,
			navigationId,
			documentId: navigationId,
			entryId: navigationId,
			target: external( "https://a.test/" ),
			mode: "push",
			index: 0
		});
		nested = command( "nested" );
		contexts.execute( command( "first" ), () => {});
		armed = true;
		contexts.execute( command( "superseded-outer" ), () => {});
		emit({ ...nested, type: "complete" });
		const drain = contexts.dispose();
		await Promise.resolve();
		assert.equal( disposedAfterAttachment, false );
		release();
		await drain;
		assert.deepEqual( executions.map(( e ) => e.command.navigationId ), [
			"first",
			"nested"
		]);
		assert.equal( events.length, 1 );
		assert.ok( executions.every(( e ) => e.signal.aborted ) );
		assert.equal( disposedAfterAttachment, true );
	});
}

test("service close from replacement stop cannot execute or attach the closed transaction", async () => {
	let h, armed = false;
	h = createNavigationHarness({
		stop: () => {
			if ( armed ) {
				armed = false;
				h.navigation.close( h.tabId );
			}
		}
	});
	h.navigation.home( h.tabId );
	armed = true;
	h.navigation.navigate( h.tabId, external( "https://closed.test/" ) );
	await h.navigation.dispose();
	assert.equal( h.commands.length, 1 );
	assert.equal( h.signals[0].aborted, true );
	assert.equal( h.tabs.get( h.tabId ).navigation.entries.length, 1 );
	assert.equal( h.disposals, 1 );
});

test("nested execution waits until the prior handle stop callback finishes", async () => {
	const { createContextRegistry } = await server.ssrLoadModule(
		"/src/browser/navigation/runtime.ts"
	);
	let contexts, nested, armed = false;
	const order = [];
	contexts = createContextRegistry([{
		supports: () => true,
		create () {
			return {
				execute ( command ) {
					if ( command.navigationId === "nested" ) {
						order.push( "execute" );
					}
					return Promise.resolve();
				},
				stop () {
					if ( !armed ) return;
					armed = false;
					order.push( "stop-enter" );
					contexts.execute( nested, () => {});
					order.push( "stop-exit" );
				},
				dispose: async () => {}
			};
		}
	}]);
	contexts.activate( "tab" );
	const binding = contexts.prepare( "tab", external( "https://a.test/" ) );
	const command = ( navigationId ) => ({
		...binding,
		navigationId,
		documentId: navigationId,
		entryId: navigationId,
		target: external( "https://a.test/" ),
		mode: "push",
		index: 0
	});
	nested = command( "nested" );
	contexts.execute( command( "first" ), () => {});
	armed = true;
	contexts.execute( command( "outer" ), () => {});
	await contexts.dispose();
	assert.deepEqual( order, [ "stop-enter", "stop-exit", "execute" ]);
});

test("retained document commands reject normal replacing commits and redirects", async () => {
	for ( const route of [ "fragment", "internal" ] ) {
		for ( const redirect of [ false, true ] ) {
			const h = createNavigationHarness();
			const initial = route === "fragment" ? external( "https://a.test/path" ) : {
				kind: "internal",
				page: "settings",
				url: "ddx://settings/"
			};
			const target = route === "fragment" ? external( "https://a.test/path#fragment" ) : {
				kind: "internal",
				page: "settings",
				url: "ddx://settings/appearance"
			};
			h
				.navigation
				.navigate( h.tabId, initial );
			commit( h );
			const documentId = h.latestCommand().documentId;
			const before = structuredClone( h.tabs.get( h.tabId ) );
			h.navigation.navigate( h.tabId, target );
			const retained = h.latestCommand();
			assert.equal( retained.documentId, documentId );
			commit(
				h,
				"Replacement",
				redirect ? external( "https://different.test/replaced-document" ) : target
			);
			assert.deepEqual( h.tabs.get( h.tabId ), before );
			assert.equal(
				h.navigation.snapshot( h.tabId ).error.code,
				"DOCUMENT_REPLACEMENT_REQUIRES_NEW_TRANSACTION"
			);
			assert.equal( h.navigation.snapshot( h.tabId ).loading, false );
			assert.equal( h.signals.at( -1 ).aborted, true );
			h.emit({
				...retained,
				type: "same-document",
				target,
				title: "late"
			});
			assert.deepEqual( h.tabs.get( h.tabId ), before );
			h.navigation.navigate( h.tabId, target );
			assert.notEqual( h.latestCommand().documentId, documentId );
			commit(
				h,
				"Fresh replacement",
				redirect ? external( "https://different.test/replaced-document" ) : target
			);
			assert.equal(
				h.navigation.snapshot( h.tabId ).committed.title,
				"Fresh replacement"
			);
			await h.navigation.dispose();
		}
	}
});
