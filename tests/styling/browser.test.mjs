import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
import { analyzeCss } from "./analyzeStyles.mjs";
import { assertIconPaint, nextPaint, openBrowser, personalize, productionFixture, setLayout, setTheme, setToggle, visitPage } from "./browserFixture.mjs";
import { runtimeMetrics } from "./policy.mjs";

const representativeThemes = [ "Default", "Light", "Amplify", "crllect_02" ];

const chromeGeometry = ( page ) =>
	page.evaluate(() => {
		const root = window.testBrowserRoot;
		const shell = root.querySelector( ".browser-shell" );
		const toolbar = shell.querySelector( ".toolbar" );
		const corner = shell.querySelector( ".browser-corner" );
		const button = shell.querySelector(
			".tabbar .new-tab-button, .sidebar > .new-tab-button"
		);
		const svg = button.querySelector( "svg" );
		const rect = ( node ) => {
			const box = node.getBoundingClientRect();
			return {
				x: box.x,
				y: box.y,
				width: box.width,
				height: box.height,
				right: box.right,
				bottom: box.bottom
			};
		};
		const center = rect( button );
		const hit = root.elementFromPoint(
			center.x + center.width / 2,
			center.y + center.height / 2
		);
		return {
			shell: rect( shell ),
			toolbar: rect( toolbar ),
			address: rect( shell.querySelector( ".address-bar" ) ),
			button: rect( button ),
			icon: rect( svg ),
			iconVisible: getComputedStyle( svg ).visibility === "visible"
				&& getComputedStyle( svg ).opacity === "1",
			buttonHit: hit === button || button.contains( hit ),
			tabbarPosition: shell.querySelector( ".tabbar" )
				? getComputedStyle( shell.querySelector( ".tabbar" ) ).position
				: null,
			cornerBackground: getComputedStyle( corner ).backgroundColor,
			cornerImage: getComputedStyle( corner ).backgroundImage,
			toolbarClip: getComputedStyle( toolbar ).clipPath,
			backgroundTop: parseFloat(
				getComputedStyle( shell.querySelector( ".toolbar-background" ) )
					.top
			),
			backgroundHeight: shell
				.querySelector( ".tabbar-background" )
				.getBoundingClientRect()
				.height,
			vertical: shell.classList.contains( "vertical-layout" )
		};
	});

void test(
	"production browser styling integrity",
	{ timeout: 180000 },
	async ( t ) => {
		const fixture = await productionFixture( t );

		await t.test("the production CSS parses in Chromium and new tabs load only their small entry", async ( t ) => {
			const app = await openBrowser( t, fixture );
			const resources = [ ...app.requests ];
			const internal = Object.values( fixture.manifest ).find((
				entry
			) => entry.name === "internalPage" );
			assert.equal( internal.css.length, 1 );
			const css = await readFile(
				resolve( fixture.directory, internal.css[0]),
				"utf8"
			);
			assert.ok( Buffer.byteLength( css ) < 15000 );
			assert.doesNotMatch(
				css,
				/\.settings-page|\.bookmarks-page|\.toolbar-customization|\.browser-shell/
			);
			assert.ok(
				resources.some(( url ) => url.endsWith( internal.css[0]) )
			);
			assert.ok(
				!resources.some(( url ) => /\/InternalPage-.*\.(?:css|js)$/.test( url ) )
			);
			const declarations = [];
			for ( const entry of Object.values( fixture.manifest ) ) {
				for ( const file of entry.css ?? [] ) {
					const source = await readFile(
						resolve( fixture.directory, file ),
						"utf8"
					);
					analyzeCss( source ).root.walkDecls(( decl ) => {
						if ( decl.parent.type === "rule" ) {
							declarations.push([
								decl.prop,
								decl.value,
								decl.prop.startsWith( "-webkit-" )
								&& decl.parent.nodes.some(( peer ) =>
									peer.prop === decl.prop.slice( 8 ) && peer
											.value === decl.value
								)
							]);
						}
					});
				}
			}
			const unsupported = await app.page.evaluate(
				( values ) =>
					values.filter(([ property, value, fallback ]) =>
						!CSS.supports( property, value )
						&& !( fallback && CSS
							.supports( property.slice( 8 ), value ) )
					),
				declarations
			);
			assert.deepEqual( unsupported, [] );
		});

		await t.test("every available theme keeps visible controls and synchronizes iframe tokens", async ( t ) => {
			const app = await openBrowser( t, fixture );
			const panel = await personalize( app );
			const names = await panel
				.locator( ".theme-option .theme-label" )
				.allTextContents();
			assert.ok( names.length >= representativeThemes.length );
			for ( const name of names ) {
				await t.test( name.trim(), async () => {
					await setTheme( panel, name.trim() );
					const colors = await app
						.chrome
						.locator( ".browser-shell" )
						.evaluate(( node ) => {
							const style = getComputedStyle( node );
							return Object.fromEntries(
								[ "--accent", "--text", "--subtext", "--base" ]
									.map(( name ) => [
										name,
										style.getPropertyValue( name ).trim()
									])
							);
						});
					for (
						const [ name, color ] of Object.entries( colors )
					) assert.ok( color.length > 0, name );
					assert.notEqual( colors["--text"], colors["--base"]);
					await expect
						.poll(() =>
							app.frame.locator( "html" ).evaluate(( node ) =>
								getComputedStyle( node )
									.getPropertyValue( "--accent" )
									.trim()
							)
						)
						.toBe( colors["--accent"]);
					const sample = await chromeGeometry( app.page );
					assert.ok( sample.iconVisible && sample.buttonHit );
					const metrics = await app
						.chrome
						.locator( ".browser-shell" )
						.evaluate(( node, names ) =>
							Object.fromEntries(
								names.map((
									name
								) => [
									name,
									getComputedStyle( node )
										.getPropertyValue( `--ui-${name}` )
										.trim()
								])
							), Object.keys( runtimeMetrics ) );
					for (
						const [ key, expected ] of Object.entries(
							runtimeMetrics
						)
					) {
						if ( expected.endsWith( "ms" ) ) {
							const actual = parseFloat( metrics[key])
								* ( metrics[key].endsWith( "ms" ) ? 1 : 1000 );
							assert.ok(
								Math.abs( actual - parseFloat( expected ) )
									< 0.0001,
								`${key}: ${metrics[key]}`
							);
						} else assert.equal( metrics[key], expected, key );
					}
				});
			}
		});

		for ( const theme of representativeThemes ) {
			await t.test(`${theme}: layout, corner placement, and new-tab placement`, async ( t ) => {
				const app = await openBrowser( t, fixture );
				const panel = await personalize( app );
				await setTheme( panel, theme );
				for ( const pinned of [ false, true ] ) {
					for ( const edge of [ false, true ] ) {
						for (
							const layout of [
								"horizontal",
								"vertical",
								"compact"
							]
						) {
							await t.test(`${layout}, corner=${pinned}, new-tab-edge=${edge}`, async () => {
								await setLayout( panel, layout );
								await setToggle(
									panel,
									"Keep vertical tabs button in top-left corner",
									pinned
								);
								await setToggle(
									panel,
									layout === "horizontal"
										? "Keep new tab button at right edge"
										: "Keep new tab button at bottom",
									edge
								);
								await nextPaint( app.page );
								const sample = await chromeGeometry(
									app.page
								);
								assert.equal( sample.toolbar.height, 44 );
								assert.equal( sample.address.height, 30 );
								assert.equal(
									sample.toolbar.y,
									layout === "horizontal" ? 44 : 0
								);
								assert.equal(
									sample.backgroundTop,
									sample.toolbar.y
								);
								assert.equal(
									sample.backgroundHeight,
									layout === "horizontal" ? 44 : 0
								);
								assert.equal( sample.toolbarClip, "none" );
								assert.equal(
									sample.cornerBackground,
									"rgba(0, 0, 0, 0)"
								);
								assert.equal( sample.cornerImage, "none" );
								assert.equal(
									sample.vertical,
									layout !== "horizontal"
								);
								if ( layout === "horizontal" ) {
									assert.equal(
										sample.tabbarPosition,
										"relative"
									);
								}
								assert.ok(
									sample.icon.width >= 16 && sample
												.icon
												.height >= 16,
									JSON.stringify( sample.icon )
								);
								assert.ok(
									sample.iconVisible && sample.buttonHit,
									"new-tab glyph must remain visible and unobstructed"
								);
								assert.ok(
									sample.button.x >= 0 && sample
												.button
												.right <= sample.shell.right
								);
								assert.ok(
									sample.button.y >= 0 && sample
												.button
												.bottom <= sample.shell.bottom
								);
								if ( !pinned && !edge ) {
									await assertIconPaint(
										app.page,
										app.chrome.locator(
											layout === "horizontal"
												? ".tabbar .new-tab-button"
												: ".sidebar > .new-tab-button"
										)
									);
								}
							});
						}
					}
				}
			});
		}

		await t.test("the paint check detects an invisible but still clickable new-tab button", async ( t ) => {
			const app = await openBrowser( t, fixture );
			const button = app.chrome.locator( ".tabbar .new-tab-button" );
			await app.page.evaluate(() => {
				const sheet = new CSSStyleSheet();
				sheet.replaceSync(
					".tabbar::after{content:\"\";position:absolute;inset:0;background:#000;z-index:50;pointer-events:none}"
				);
				window.testBrowserRoot.adoptedStyleSheets = [
					...window.testBrowserRoot.adoptedStyleSheets,
					sheet
				];
			});
			assert.equal(
				( await chromeGeometry( app.page ) ).buttonHit,
				true
			);
			await assert.rejects(
				() => assertIconPaint( app.page, button ),
				/glyph paint is covered or missing/
			);
		});

		await t.test("address editing, focus, selection, and new-tab hover use their intended styling", async ( t ) => {
			const app = await openBrowser( t, fixture );
			const input = app.chrome.locator( ".address-bar input" );
			await app.chrome.locator( ".toolbar" ).click({
				position: { x: 1, y: 1 }
			});
			const display = app.chrome.locator( ".address-display" );
			await expect( display ).toBeVisible();
			const idle = await display.evaluate(( node ) => ({
				muted: getComputedStyle( node ).color,
				host: getComputedStyle( node.querySelector( ".address-host" ) )
					.color
			}));
			assert.notEqual( idle.muted, idle.host );
			await input.focus();
			await expect( display ).toHaveCount( 0 );
			await expect( input ).toHaveCSS( "color", idle.host );
			const field = app.frame.locator( ".new-tab-search" );
			await app.page.mouse.move( 1275, 895 );
			const border = await field.evaluate(( node ) => getComputedStyle( node ).borderColor );
			await field.hover();
			await expect( field ).toHaveCSS( "border-color", border );
			const query = app.frame.getByRole( "textbox", {
				name: "Search or enter a URL",
				exact: true
			});
			await query.focus();
			await expect( field ).not.toHaveCSS( "border-color", border );
			await expect( query ).toHaveCSS( "user-select", "text" );
			await expect( app.chrome.locator( ".new-tab-button" ) ).toHaveCSS(
				"user-select",
				"none"
			);
			const next = app.chrome.getByRole( "button", {
				name: "Use vertical tabs",
				exact: true
			});
			await input.focus();
			await app.page.keyboard.press( "Shift+Tab" );
			await next.focus();
			await expect( next ).toBeFocused();
			const focus = await next.evaluate(( node ) => ({
				width: getComputedStyle( node ).outlineWidth,
				style: getComputedStyle( node ).outlineStyle
			}));
			assert.equal( focus.width, "2px" );
			assert.equal( focus.style, "solid" );
		});

		await t.test("all internal pages receive deferred styles and keep their desktop geometry", async ( t ) => {
			const app = await openBrowser( t, fixture );
			for (
				const [ id, selector ] of [
					[ "directory", ".internal-page-grid" ],
					[ "settings", ".settings-page" ],
					[ "bookmarks", ".bookmarks-page" ],
					[ "history", ".internal-page-heading h1" ],
					[ "downloads", ".internal-page-heading h1" ],
					[ "newtab", ".new-tab-page" ]
				]
			) {
				await t.test( id, async () => {
					await visitPage( app, id, selector );
					if ([ "history", "downloads" ].includes( id ) ) {
						await expect( app.frame.locator( "h1" ) ).toHaveText(
							id[0].toUpperCase() + id.slice( 1 )
						);
					}
					const main = app.frame.locator(
						id === "newtab" ? ".new-tab-page" : "main"
					);
					await expect( main ).toBeVisible();
					const geometry = await main.evaluate(( node ) => ({
						width: node.getBoundingClientRect().width,
						viewport: innerWidth,
						font: getComputedStyle( node ).fontSize,
						color: getComputedStyle( node ).color
					}));
					assert.ok(
						Math.abs( geometry.width - geometry.viewport ) < 1
					);
					assert.ok( parseFloat( geometry.font ) >= 12 );
					assert.notEqual( geometry.color, "rgba(0, 0, 0, 0)" );
				});
			}
			await visitPage( app, "settings", ".settings-page" );
			const search = app.frame.locator( ".settings-search-header" );
			await expect( search ).toHaveCSS( "position", "sticky" );
			await expect(
				app.frame.locator(
					"link[rel=\"stylesheet\"][href*=\"InternalPage-\"]"
				)
			)
				.toHaveCount( 1 );
		});

		await t.test("bookmarks, Find, and split panes retain their surfaces and animated gutters", async ( t ) => {
			const app = await openBrowser( t, fixture );
			const panel = await personalize( app );
			await setToggle( panel, "Show bookmarks bar", true );
			await panel.locator( ".customization-done" ).click();
			await expect( app.chrome.locator( ".bookmarks-bar" ) ).toHaveCSS(
				"height",
				"32px"
			);
			await app.chrome.locator( ".address-bar input" ).focus();
			await app.page.keyboard.press( "Alt+Shift+KeyF" );
			await expect( app.chrome.locator( ".find-bar" ) ).toBeVisible();
			const surface = app.chrome.locator(
				".page-pane.has-find > .pane-surface"
			);
			await expect
				.poll(() => surface.evaluate(( node ) => getComputedStyle( node ).clipPath ) )
				.not
				.toBe( "none" );
			assert.ok(
				( await app
					.chrome
					.locator( ".find-pane-outline > path" )
					.getAttribute( "d" ) )
					.length > 10
			);
			await app.chrome.locator( ".find-bar input" ).press( "Escape" );
			await expect( app.chrome.locator( ".find-bar" ) ).toHaveCount( 0 );
			await app.chrome.locator( ".tabbar .new-tab-button" ).click();
			await app.chrome.locator( ".tabbar .browser-tab" ).first().click({
				button: "right"
			});
			await app
				.chrome
				.locator( ".tab-menu" )
				.getByRole( "button", {
					name: "Split with other tab",
					exact: true
				})
				.click();
			await expect( app.chrome.locator( ".page-panes" ) ).toHaveClass(
				/split-view/
			);
			const divider = app.chrome.locator( ".split-divider" );
			await expect( divider ).toHaveCSS( "width", "7px" );
			await divider.hover();
			await expect( divider ).toHaveCSS( "width", "12px" );
			await app.page.mouse.move( 1275, 895 );
			await expect( divider ).toHaveCSS( "width", "7px" );
			const panes = await app
				.chrome
				.locator( ".page-pane:not(.background-pane)" )
				.evaluateAll(( nodes ) =>
					nodes.map(( node ) => {
						const box = node.getBoundingClientRect();
						return {
							left: box.left,
							right: box.right,
							height: box.height
						};
					})
				);
			assert.equal( panes.length, 2 );
			const ordered = panes.toSorted(( first, second ) => first.left - second.left );
			assert.equal( ordered[1].left - ordered[0].right, 7 );
			assert.equal( ordered[0].height, ordered[1].height );
		});

		await t.test("desktop resizing keeps controls visible and personalization beside the page", async ( t ) => {
			const app = await openBrowser( t, fixture );
			const panel = await personalize( app );
			for ( const width of [ 1000, 1280, 1600 ] ) {
				await app.page.setViewportSize({ width, height: 900 });
				await nextPaint( app.page );
				const pageArea = await app
					.chrome
					.locator( ".page-panes" )
					.boundingBox();
				const customization = await panel.boundingBox();
				assert.ok( pageArea.width > 300 );
				assert.ok( pageArea.x + pageArea.width <= customization.x );
				assert.ok( customization.x + customization.width <= width );
				const buttons = await app
					.chrome
					.locator(
						".toolbar > .navigation-controls button, .toolbar-actions > button"
					)
					.evaluateAll(( nodes ) =>
						nodes.map(( node ) => {
							const box = node.getBoundingClientRect();
							return {
								left: box.left,
								right: box.right,
								height: box.height
							};
						})
					);
				assert.ok( buttons.length > 4 );
				for ( const button of buttons ) {
					assert.ok(
						button.left >= 0 && button
									.right <= width && button
									.height === 30
					);
				}
				await expect( app.chrome.locator( ".browser-shell" ) )
					.toHaveClass( /horizontal-layout/ );
			}
		});

		await t.test("menus and omnibox retain their shared glass, disabled feedback, and viewport bounds", async ( t ) => {
			const app = await openBrowser( t, fixture, { width: 1000 });
			await app
				.chrome
				.getByRole( "button", { name: "Browser Menu", exact: true })
				.click();
			const popup = app.chrome.locator( ".popover:visible" ).first();
			await expect( popup ).toBeVisible();
			await expect
				.poll(() =>
					popup.evaluate(( node ) => {
						const box = node.getBoundingClientRect();
						return box.x >= 0
							&& box.right <= innerWidth
							&& box.bottom <= innerHeight;
					})
				)
				.toBe( true );
			const menu = await popup.evaluate(( node ) => {
				const s = getComputedStyle( node ),
					r = node.getBoundingClientRect();
				return {
					filter: s.backdropFilter,
					radius: s.borderRadius,
					x: r.x,
					right: r.right,
					bottom: r.bottom,
					width: innerWidth,
					height: innerHeight
				};
			});
			assert.equal( menu.filter, "blur(4.8px) saturate(1.15)" );
			assert.equal( menu.radius, "8px" );
			assert.ok(
				menu.x >= 0 && menu
							.right <= menu.width && menu
							.bottom <= menu.height,
				JSON.stringify( menu )
			);
			await app.page.keyboard.press( "Escape" );
			await app.chrome.locator( ".address-bar input" ).fill( "settings" );
			const suggestions = app.chrome.locator( ".omnibox-suggestions" );
			await expect( suggestions ).toBeVisible();
			await expect( suggestions ).toHaveCSS(
				"backdrop-filter",
				menu.filter
			);
			await app.page.keyboard.press( "Escape" );
			await app.chrome.locator( ".tabbar .new-tab-button" ).click({
				button: "right"
			});
			const disabled = app
				.chrome
				.locator(
					".new-tab-menu [disabled], .new-tab-menu [aria-disabled=\"true\"]"
				)
				.first();
			await expect( disabled ).toBeVisible();
			const before = await disabled.evaluate(( node ) => ({
				color: getComputedStyle( node ).color,
				shadow: getComputedStyle( node ).boxShadow
			}));
			await disabled.hover();
			await expect( disabled ).toHaveCSS( "color", before.color );
			await expect( disabled ).toHaveCSS( "box-shadow", before.shadow );
		});

		await t.test("onboarding retains all feature surfaces without clipping the dialog", async ( t ) => {
			const app = await openBrowser( t, fixture, { onboarding: true });
			const dialog = app.chrome.locator( ".onboarding-dialog" );
			const assertDialog = async () => {
				const box = await dialog.boundingBox();
				assert.ok(
					box.x >= 0 && box
								.y >= 0 && box
										.x + box.width <= 1280 && box
										.y + box.height <= 900
				);
				await expect( dialog ).toHaveCSS( "display", "flex" );
			};
			await assertDialog();
			await app
				.chrome
				.getByRole( "button", { name: "Get started", exact: true })
				.click();
			const features = new Set();
			for ( let index = 0; index < 8; index++ ) {
				await assertDialog();
				const feature = app.chrome.locator( ".onboarding-feature" );
				await expect( feature ).toBeVisible();
				features.add( await feature.getAttribute( "data-feature" ) );
				const box = await feature.boundingBox();
				assert.ok( box.width > 400 && box.height >= 100 );
				await app
					.chrome
					.getByRole( "button", { name: "Next", exact: true })
					.click();
			}
			assert.deepEqual(
				[ ...features ].toSorted(( first, second ) => first.localeCompare( second ) ),
				[
					"tabs",
					"vertical-tabs",
					"themes",
					"buttons",
					"tools",
					"layout",
					"apps",
					"extensions"
				]
					.toSorted(( first, second ) => first.localeCompare( second ) )
			);
			await assertDialog();
			await app
				.chrome
				.getByRole( "button", { name: "Start browsing", exact: true })
				.click();
			await expect( dialog ).not.toBeVisible();
		});

		await t.test("normal-motion orientation changes keep toolbar buttons opaque and unclipped", async ( t ) => {
			const app = await openBrowser( t, fixture, {
				motion: "no-preference"
			});
			const panel = await personalize( app );
			await setTheme( panel, "crllect_02" );
			for ( const pinned of [ false, true ] ) {
				await setToggle(
					panel,
					"Keep vertical tabs button in top-left corner",
					pinned
				);
				for ( const direction of [ "vertical", "horizontal" ] ) {
					await app.page.evaluate(() => {
						window.stylingSamples = [];
						const start = performance.now();
						window.stylingSampling = new Promise(( done ) => {
							const sample = () => {
								const root = window.testBrowserRoot;
								window.stylingSamples.push(
									[ ...root
										.querySelectorAll(
											".toolbar, .navigation-controls, .layout-controls, .browser-corner, .logo, .layout-controls button"
										) ]
										.map(( node ) => ({
											selector: node.className,
											opacity: getComputedStyle( node )
												.opacity,
											clip: getComputedStyle( node )
												.clipPath,
											visibility: getComputedStyle( node )
												.visibility
										}))
								);
								if ( performance.now() - start < 450 ) {
									requestAnimationFrame( sample );
								} else done();
							};
							requestAnimationFrame( sample );
						});
					});
					await app
						.chrome
						.getByRole( "button", {
							name: direction === "vertical"
								? "Use vertical tabs"
								: "Use horizontal tabs",
							exact: true
						})
						.click();
					await app.page.evaluate(() => window.stylingSampling );
					const samples = await app.page.evaluate(() => window.stylingSamples );
					assert.ok( samples.length > 2 );
					for ( const nodes of samples ) {
						for ( const sample of nodes ) {
							assert
								.equal(
									sample.opacity,
									"1",
									JSON.stringify( sample )
								);
							assert.equal(
								sample.clip,
								"none",
								JSON.stringify( sample )
							);
							assert.equal(
								sample.visibility,
								"visible",
								JSON.stringify( sample )
							);
						}
					}
					await expect(
						app.chrome.locator( ".layout-overlay, .layout-spacer" )
					)
						.toHaveCount( 0 );
				}
			}
		});

		await t.test("OS and application reduced motion suppress long animations and preserve final layout", async ( t ) => {
			const app = await openBrowser( t, fixture );
			await app
				.chrome
				.getByRole( "button", {
					name: "Use vertical tabs",
					exact: true
				})
				.click();
			const longAnimations = await app.page.evaluate(() =>
				window
					.testBrowserRoot
					.getAnimations({ subtree: true })
					.filter(( animation ) => Number( animation.effect.getTiming().duration ) > 1 )
					.length
			);
			assert.equal( longAnimations, 0 );
			await expect( app.chrome.locator( ".browser-shell" ) ).toHaveClass(
				/vertical-layout/
			);
			await app.page.emulateMedia({ reducedMotion: "no-preference" });
			await visitPage( app, "settings/accessibility", ".settings-page" );
			await app
				.frame
				.getByRole( "switch", { name: "Reduce motion", exact: true })
				.click();
			await expect( app.page.locator( "html" ) ).toHaveAttribute(
				"data-reduced-motion",
				""
			);
			await app
				.chrome
				.getByRole( "button", {
					name: "Use horizontal tabs",
					exact: true
				})
				.click();
			await nextPaint( app.page );
			const active = await app.page.evaluate(() =>
				window
					.testBrowserRoot
					.getAnimations({ subtree: true })
					.filter(( animation ) => Number( animation.effect.getTiming().duration ) > 1 )
					.length
			);
			assert.equal( active, 0 );
			await expect( app.chrome.locator( ".browser-shell" ) ).toHaveClass(
				/horizontal-layout/
			);
		});
	}
);
