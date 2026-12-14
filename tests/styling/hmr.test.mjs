import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, resolve } from "node:path";
import test from "node:test";
import { createServer } from "vite";
import { projectRoot } from "./analyzeStyles.mjs";
import { launchBrowser, openBrowser, personalize, visitPage } from "./browserFixture.mjs";

const isolatedDevelopment = async ( t ) => {
	const directory = await mkdtemp( resolve( tmpdir(), "ddx-style-hmr-" ) );
	const resources = {};
	t.after( async () => {
		await resources.browser?.close();
		await resources.server?.close();
		await rm( directory, { recursive: true, force: true });
	});
	await Promise.all(
		[
			"src",
			"pages",
			"index.html",
			"package.json",
			"tsconfig.json",
			"vite.config.ts"
		]
			.map(( path ) =>
				cp( resolve( projectRoot, path ), resolve( directory, path ), {
					recursive: true,
					filter: ( source ) =>
						basename( source ) !== "node_modules"
						&& !existsSync( resolve( source, ".git" ) )
				})
			)
	);
	await symlink(
		resolve( projectRoot, "node_modules" ),
		resolve( directory, "node_modules" ),
		"dir"
	);
	await mkdir( resolve( directory, "cache" ) );
	resources.server = await createServer({
		root: directory,
		configFile: resolve( directory, "vite.config.ts" ),
		cacheDir: resolve( directory, "cache" ),
		optimizeDeps: { noDiscovery: true, include: [] },
		server: { host: "127.0.0.1", port: 0 }
	});
	await resources.server.listen();
	resources.browser = await launchBrowser();
	return {
		directory,
		browser: resources.browser,
		url: `http://127.0.0.1:${resources.server.httpServer.address().port}/`
	};
};

void test(
	"SCSS HMR preserves the live browser and edits only an isolated project copy",
	{ timeout: 120000 },
	async ( t ) => {
		const fixture = await isolatedDevelopment( t );
		const app = await openBrowser( t, fixture, { onboarding: true });
		await app.page.evaluate(() => {
			window.stylingHmr = {
				shell: window
					.testBrowserRoot
					.querySelector( ".browser-shell" ),
				marker: crypto.randomUUID()
			};
		});
		const marker = await app.page.evaluate(() => window.stylingHmr.marker );
		const navigations = [];
		app.page.on( "framenavigated", ( frame ) => {
			if ( frame === app.page.mainFrame() ) {
				navigations.push( frame.url() );
			}
		});

		const assertPreserved = async () => {
			assert.equal(
				await app.page.evaluate(() => window.stylingHmr?.marker ),
				marker
			);
			assert.equal(
				await app.page.evaluate(() =>
					window.stylingHmr.shell === window
						.testBrowserRoot
						.querySelector( ".browser-shell" )
				),
				true
			);
			assert.deepEqual( navigations, [] );
		};

		const edit = async ( file, selector ) => {
			const path = resolve( fixture.directory, file );
			const original = await readFile( path, "utf8" );
			const start = performance.now();
			try {
				await writeFile(
					path,
					`${original}\n${selector} { --styling-hmr-probe: updated; }\n`
				);
				await expect
					.poll(() =>
						app.chrome.locator( selector ).first().evaluate((
							node
						) => getComputedStyle( node )
							.getPropertyValue(
								"--styling-hmr-probe"
							)
							.trim()
						)
					)
					.toBe( "updated" );
				await assertPreserved();
				t.diagnostic(
					`${file}: ${Math.round( performance.now() - start )}ms to visible update`
				);
			} finally {
				await writeFile( path, original );
			}
			await expect
				.poll(() =>
					app.chrome.locator( selector ).first().evaluate(( node ) =>
						getComputedStyle( node )
							.getPropertyValue(
								"--styling-hmr-probe"
							)
							.trim()
					)
				)
				.toBe( "" );
		};

		await t.test("onboarding and shell partials update without replacing the dialog or shell", async () => {
			await app.page.evaluate(() => {
				window.savedStylingDialog = window
					.testBrowserRoot
					.querySelector( ".onboarding-dialog" );
			});
			await edit(
				"src/browser/onboarding/onboarding.scss",
				".onboarding-dialog"
			);
			assert.equal(
				await app.page.evaluate(() =>
					window.savedStylingDialog === window
						.testBrowserRoot
						.querySelector( ".onboarding-dialog" )
				),
				true
			);
			await edit( "src/styles/_toolbar.scss", ".toolbar" );
		});

		await app
			.chrome
			.getByRole( "button", {
				name: "Skip for now",
				exact: true
			})
			.click();
		await app.frame.locator( ".new-tab-page" ).waitFor();
		const panel = await personalize( app );
		await app.chrome.locator( ".tabbar .new-tab-button" ).click();
		await app.chrome.locator( ".tabbar .new-tab-button" ).click();

		await t.test("lazy theme and toolbar partials retain open customization and tabs", async () => {
			await app.page.evaluate(() => {
				window.savedStylingPanel = window.testBrowserRoot.querySelector(
					".toolbar-customization"
				);
			});
			await edit(
				"src/styles/_themeCustomization.scss",
				".theme-options"
			);
			await edit(
				"src/styles/_toolbarCustomization.scss",
				".toolbar-customization"
			);
			assert.equal(
				await app.page.evaluate(() =>
					window.savedStylingPanel === window
						.testBrowserRoot
						.querySelector( ".toolbar-customization" )
				),
				true
			);
			await expect( app.chrome.locator( ".tabbar .browser-tab" ) )
				.toHaveCount( 3 );
		});

		await t.test("shared tokens refresh shell and iframe consumers without reloading", async () => {
			const path = resolve(
				fixture.directory,
				"src/styles/_tokens.scss"
			);
			const original = await readFile( path, "utf8" );
			try {
				assert.ok( original.includes( "$tooltipOffset: 18px" ) );
				await writeFile(
					path,
					original.replace(
						"$tooltipOffset: 18px",
						"$tooltipOffset: 19px"
					)
				);
				for (
					const node of [
						app.chrome.locator( ".browser-shell" ),
						app.frame.locator( "html" )
					]
				) {
					await expect
						.poll(() =>
							node.evaluate(( element ) =>
								getComputedStyle( element )
									.getPropertyValue(
										"--ui-tooltipOffset"
									)
									.trim()
							)
						)
						.toBe( "19px" );
				}
				await assertPreserved();
			} finally {
				await writeFile( path, original );
			}
			await expect
				.poll(() =>
					app.chrome.locator( ".browser-shell" ).evaluate(( node ) =>
						getComputedStyle( node )
							.getPropertyValue(
								"--ui-tooltipOffset"
							)
							.trim()
					)
				)
				.toBe( "18px" );
		});

		await t.test("lazy page CSS uses native Vite HMR and preserves its document", async () => {
			await panel.locator( ".customization-done" ).click();
			await visitPage( app, "settings", ".settings-page" );
			await app.frame.locator( "html" ).evaluate(() => {
				window.stylingDocumentMarker = crypto.randomUUID();
			});
			const saved = await app.frame.locator( "html" ).evaluate(() =>
				window.stylingDocumentMarker
			);
			const path = resolve(
				fixture.directory,
				"src/styles/_settings.scss"
			);
			const original = await readFile( path, "utf8" );
			try {
				await writeFile(
					path,
					`${original}\n.settings-page { --styling-hmr-probe: updated; }\n`
				);
				await expect
					.poll(() =>
						app.frame.locator( ".settings-page" ).evaluate((
							node
						) => getComputedStyle( node )
							.getPropertyValue(
								"--styling-hmr-probe"
							)
							.trim()
						)
					)
					.toBe( "updated" );
				assert.equal(
					await app.frame.locator( "html" ).evaluate(() =>
						window.stylingDocumentMarker
					),
					saved
				);
				await assertPreserved();
			} finally {
				await writeFile( path, original );
			}
		});
	}
);
