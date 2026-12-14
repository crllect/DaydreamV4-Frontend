import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import test from "node:test";
import { startFrontendFixture } from "../fixtures/frontend-server.mjs";

for ( const reducedMotion of [ "reduce", "no-preference" ] ) {
	test( `corner drags compose adjacent panels and roll back both axes (${reducedMotion})`, {
		timeout: 60000
	}, async () => {
		const fixture = await startFrontendFixture();
		const browser = await chromium.launch({ headless: true });
		try {
			const page = await browser.newPage({
				viewport: { width: 1280, height: 900 },
				reducedMotion
			});
			const shell = page.locator( "main.browser-shell" );
			const errors = [];
			page.on( "pageerror", ( error ) => errors.push( error.message ) );
			await page.addInitScript(() =>
				localStorage.setItem( "daydream:onboarding:v2", "{\"status\":\"completed\"}" )
			);
			await page.goto( fixture.url );
			await expect(
				page
					.frameLocator( ".focused-pane iframe" )
					.locator( ".new-tab-page" )
			)
				.toBeVisible();
			const sidebar = page.getByRole( "separator", { name: "Resize tab sidebar" });
			const tools = page.getByRole( "separator", { name: "Resize DevTools" });
			const bookmarks = shell.locator( ".bookmarks-bar" );
			const customization = page.getByRole( "separator", {
				name: "Resize toolbar customization"
			});
			const drag = async ( vertical, horizontal, dx, dy, cancel = false ) => {
				await page.evaluate(() =>
					new Promise(( resolve ) =>
						requestAnimationFrame(() => requestAnimationFrame( resolve ) )
					)
				);
				const v = shell.locator( vertical ), h = shell.locator( horizontal );
				let a = await v.boundingBox(), b = await h.boundingBox();
				await page.mouse.move( a.x + a.width / 2, b.y + b.height / 2 );
				await expect( v ).toHaveAttribute( "data-corner-hover", "" );
				await expect( h ).toHaveAttribute( "data-corner-hover", "" );
				// Hover expands both adjoining gaps before capture.
				await expect.poll( async () => ( await h.boundingBox() ).height ).toBe( 12 );
				a = await v.boundingBox();
				b = await h.boundingBox();
				const x = a.x + a.width / 2, y = b.y + b.height / 2;
				await page.mouse.move( x, y );
				await page.mouse.down();
				await expect( shell ).toHaveClass(
					/is-corner-resizing/
				);
				await page.mouse.move( x + dx, y + dy, { steps: 10 });
				if ( cancel ) await page.keyboard.press( "Escape" );
				await page.mouse.up();
				await expect( shell ).not.toHaveClass(
					/is-corner-resizing/
				);
			};
			await drag( ".workspace-edge-handle-left", ".devtools-edge-handle", 200, -180 );
			await expect( sidebar ).toHaveAttribute( "aria-valuenow", "200" );
			await expect( tools ).toHaveAttribute( "aria-valuenow", "180" );
			await page.frameLocator( ".focused-pane iframe" ).locator( ".new-tab-page" ).hover();
			await expect( shell.locator( "[data-corner-hover]" ) ).toHaveCount( 0 );
			await drag( ".sidebar-resizer", ".devtools-resizer", 80, -100 );
			await expect( sidebar ).toHaveAttribute( "aria-valuenow", "280" );
			await expect( tools ).toHaveAttribute( "aria-valuenow", "280" );
			await drag( ".sidebar-resizer", ".devtools-resizer", 60, -70, true );
			await expect( sidebar ).toHaveAttribute( "aria-valuenow", "280" );
			await expect( tools ).toHaveAttribute( "aria-valuenow", "280" );
			await page.getByRole( "button", { name: "Close DevTools" }).click();
			await drag( ".sidebar-resizer", ".bookmarks-bar-divider-top", 80, 40 );
			await expect( sidebar ).toHaveAttribute( "aria-valuenow", "360" );
			await expect( bookmarks ).toHaveCSS( "height", "32px" );
			await drag(
				".sidebar-resizer",
				".bookmarks-bar-divider:not(.bookmarks-bar-divider-top)",
				-40,
				-40
			);
			await expect( sidebar ).toHaveAttribute( "aria-valuenow", "320" );
			await expect( bookmarks ).not.toBeVisible();
			await drag( ".sidebar-resizer", ".bookmarks-bar-divider-top", 40, 40, true );
			await expect( sidebar ).toHaveAttribute( "aria-valuenow", "320" );
			await expect( bookmarks ).not.toBeVisible();
			await drag( ".workspace-edge-handle-right", ".bookmarks-bar-divider-top", -300, 40 );
			await expect( customization )
				.toHaveAttribute( "aria-valuenow", "300" );
			await expect( bookmarks )
				.toHaveCSS( "height", "32px" );
			await drag( ".customization-resizer", ".devtools-edge-handle", -50, -200 );
			await expect( customization )
				.toHaveAttribute( "aria-valuenow", "350" );
			await expect( tools )
				.toHaveAttribute( "aria-valuenow", "200" );
			await page.getByRole( "button", { name: "Close customization" }).click();
			await shell.locator( ".sidebar > .new-tab-button" ).click();
			await shell.locator( ".sidebar .browser-tab" ).first().click({ button: "right" });
			await shell
				.locator( ".tab-menu" )
				.getByRole( "button", { name: "Split with other tab", exact: true })
				.click();
			const ratio = () =>
				shell.locator( ".page-area" ).evaluate(( el ) =>
					parseFloat( el.style.getPropertyValue( "--splitRatio" ) )
				);
			await drag( ".split-divider", ".devtools-resizer", 60, -40 );
			assert.ok( await ratio() > 50 );
			await expect( tools ).toHaveAttribute( "aria-valuenow", "240" );
			const originalRatio = await ratio();
			await drag( ".split-divider", ".devtools-resizer", -60, -40, true );
			assert.equal( await ratio(), originalRatio );
			await expect( tools ).toHaveAttribute( "aria-valuenow", "240" );
			await drag(
				".split-divider",
				".bookmarks-bar-divider:not(.bookmarks-bar-divider-top)",
				-50,
				-40
			);
			assert.ok( await ratio() < originalRatio );
			await expect( bookmarks ).not.toBeVisible();
			assert.deepEqual( errors, [] );
		} finally {
			await browser.close();
			await fixture.close();
		}
	});
}
