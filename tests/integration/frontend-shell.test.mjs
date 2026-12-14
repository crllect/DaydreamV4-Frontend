import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import test from "node:test";
import { startFrontendFixture } from "../fixtures/frontend-server.mjs";

test( "frontend works without a proxy or browser backend", { timeout: 60000 }, async () => {
	const fixture = await startFrontendFixture();
	const browser = await chromium.launch({ headless: true });
	try {
		const page = await browser.newPage({ reducedMotion: "reduce" });
		const errors = [], requests = [], workers = [];
		page.on( "pageerror", ( error ) => errors.push( error.message ) );
		page.on( "request", ( request ) => requests.push( request.url() ) );
		page.on( "worker", ( worker ) => workers.push( worker.url() ) );
		await page.goto( fixture.url );
		await expect( page.locator( ".onboarding-dialog[open]" ) ).toBeVisible();
		await page.getByRole( "button", { name: "Close tour", exact: true }).click();
		const frame = page.frameLocator( ".focused-pane iframe" );
		await expect( frame.locator( ".new-tab-page" ) ).toBeVisible();
		const address = page.locator( ".address-bar input" );
		await address.fill( "ddx://settings/" );
		await address.press( "Enter" );
		await expect( frame.locator( ".settings-page" ) ).toBeVisible();
		await page.locator( ".tabbar .new-tab-button" ).click();
		await expect( frame.locator( ".new-tab-page" ) ).toBeVisible();
		await expect( page.locator( ".tabbar .browser-tab" ) ).toHaveCount( 2 );
		await page.waitForFunction(() =>
			JSON
				.parse( localStorage.getItem( "delete-ts-later-pls-remember-its-temporary" ) )
				?.tabs
				.length === 2
		);
		await page.reload();
		await expect( frame.locator( ".new-tab-page" ) ).toBeVisible();
		await expect( page.locator( ".tabbar .browser-tab" ) ).toHaveCount( 2 );
		await address.fill( "https://example.com/" );
		await address.press( "Enter" );
		await expect( page.getByRole( "alert" ) ).toContainText(
			"No runtime supports this target"
		);
		assert.equal( requests.some(( url ) => url.startsWith( "https://example.com/" ) ), false );
		assert.deepEqual( workers, [] );
		assert.deepEqual( errors, [] );
	} finally {
		await browser.close();
		await fixture.close();
	}
});

test(
	"tour replay and internal navigation keep working without blank frames",
	{ timeout: 60000 },
	async () => {
		const fixture = await startFrontendFixture();
		const browser = await chromium.launch({ headless: true });
		let releasePage;
		const lazyPage = new Promise(( resolve ) => {
			releasePage = resolve;
		});
		try {
			const page = await browser.newPage({ reducedMotion: "reduce" });
			const errors = [];
			page.on( "pageerror", ( error ) => errors.push( error.message ) );
			let requestedPage = false;
			await page.route( "**/src/components/frame/InternalPage.tsx*", async ( route ) => {
				if ( route.request().frame().parentFrame() ) {
					requestedPage = true;
					await lazyPage;
				}
				await route.continue();
			});
			await page.goto( fixture.url );
			const tour = page.locator( ".onboarding-dialog" );
			await expect( tour ).toBeVisible();
			await tour.getByRole( "button", { name: "Get started", exact: true }).click();
			for (
				const feature of [
					"tabs",
					"vertical-tabs",
					"themes",
					"buttons",
					"tools",
					"layout",
					"apps",
					"extensions"
				]
			) {
				await expect( tour.locator( ".onboarding-feature" ) ).toHaveAttribute(
					"data-feature",
					feature
				);
				await tour.getByRole( "button", { name: "Next", exact: true }).click();
			}
			await tour.getByRole( "button", { name: "Start browsing", exact: true }).click();
			await expect( tour ).not.toBeVisible();
			assert.equal(
				await page.evaluate(() =>
					JSON.parse( localStorage.getItem( "daydream:onboarding:v2" ) ).status
				),
				"completed"
			);

			const iframe = page.locator( ".focused-pane iframe" );
			const frame = page.frameLocator( ".focused-pane iframe" );
			await expect( frame.locator( ".new-tab-page" ) ).toBeVisible();
			await page.evaluate(() => {
				window.originalDocument = document
					.querySelector( ".focused-pane iframe" )
					.contentDocument;
				window.hiddenFrames = 0;
				const frame = document.querySelector( ".focused-pane iframe" );
				window.frameObserver = new MutationObserver(() => {
					if ( getComputedStyle( frame ).visibility === "hidden" ) window.hiddenFrames++;
				});
				window.frameObserver.observe( frame, { attributes: true });
			});
			const address = page.locator( ".address-bar input" );
			await address.fill( "ddx://settings/help" );
			await address.press( "Enter" );
			await expect.poll(() => requestedPage ).toBe( true );
			await expect( iframe ).toHaveCSS( "visibility", "visible" );
			await expect( frame.locator( ".new-tab-page" ) ).toBeVisible();
			releasePage();
			const replay = frame.getByRole( "button", { name: "Take a quick tour", exact: true });
			await expect( replay ).toBeVisible();
			for ( let attempt = 0; attempt < 2; attempt++ ) {
				await replay.click();
				await expect( tour ).toBeVisible();
				await expect( tour.locator( ".onboarding-highlight" ) ).toHaveAttribute(
					"data-highlight",
					"welcome"
				);
				await tour.getByRole( "button", { name: "Get started", exact: true }).click();
				await tour.getByRole( "button", { name: "Close tour", exact: true }).click();
				await expect( replay ).toBeFocused();
			}
			await frame.getByRole( "button", { name: "Privacy & security", exact: true }).click();
			await expect( address ).toHaveValue( "ddx://settings/privacy" );
			await address.fill( "ddx://history/" );
			await address.press( "Enter" );
			await expect( frame.getByRole( "textbox", { name: "Search history", exact: true }) )
				.toBeVisible();
			await page.getByRole( "button", { name: "Back", exact: true }).click();
			await expect( frame.getByRole( "button", { name: "Privacy & security", exact: true }) )
				.toHaveAttribute( "aria-current", "page" );
			await page.getByRole( "button", { name: "Forward", exact: true }).click();
			await expect( frame.getByRole( "textbox", { name: "Search history", exact: true }) )
				.toBeVisible();
			assert.deepEqual(
				await page.evaluate(() => ({
					sameDocument: window.originalDocument === document
						.querySelector( ".focused-pane iframe" )
						.contentDocument,
					hiddenFrames: window.hiddenFrames
				})),
				{ sameDocument: true, hiddenFrames: 0 }
			);
			assert.deepEqual( errors, [] );
		} finally {
			releasePage();
			await browser.close();
			await fixture.close();
		}
	}
);

test( "DevTools handle matches panel edge gestures, snapping and keyboard sizing", {
	timeout: 60000
}, async () => {
	const fixture = await startFrontendFixture();
	const browser = await chromium.launch({ headless: true });
	try {
		const page = await browser.newPage({
			viewport: { width: 1280, height: 900 },
			reducedMotion: "reduce"
		});
		const errors = [];
		page.on( "pageerror", ( error ) => errors.push( error.message ) );
		await page.addInitScript(() =>
			localStorage.setItem( "daydream:onboarding:v2", "{\"status\":\"completed\"}" )
		);
		await page.goto( fixture.url );
		await expect( page.frameLocator( ".focused-pane iframe" ).locator( ".new-tab-page" ) )
			.toBeVisible();
		const panel = page.getByRole( "region", { name: "DevTools", exact: true });
		const edge = page.getByRole( "button", { name: "Open DevTools", exact: true });
		const separator = page.getByRole( "separator", { name: "Resize DevTools", exact: true });
		const handle = page.locator( ".devtools-edge-handle, .devtools-resizer" );
		const drag = async ( distance, button = "left" ) => {
			await handle.hover();
			await expect( handle ).toHaveCSS( "height", "12px" );
			const box = await handle.boundingBox();
			const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
			await page.mouse.move( start.x, start.y );
			await page.mouse.down({ button });
			await page.mouse.move( start.x, start.y - distance, { steps: 8 });
			return start;
		};
		await expect( edge ).toHaveCSS( "height", "7px" );
		await drag( 12 );
		await page.mouse.up();
		await expect( panel ).not.toBeVisible();
		// Close and reopen during a single held gesture, just like the side panels.
		const start = await drag( 200 );
		await expect( separator ).toHaveAttribute( "aria-valuenow", "200" );
		await page.mouse.move( start.x, start.y, { steps: 8 });
		await expect( panel ).not.toBeVisible();
		await page.mouse.move( start.x, start.y - 268, { steps: 8 });
		await page.mouse.up();
		await expect( separator ).toHaveAttribute( "aria-valuenow", "260" );
		await expect( panel.locator( "[data-devtools-host]" ) ).toHaveCount( 1 );
		await expect( panel.getByRole( "tab" ) ).toHaveCount( 0 );
		// Right-button dragging bypasses the default-height snap.
		await drag( 9, "right" );
		await page.mouse.up({ button: "right" });
		await expect( separator ).toHaveAttribute( "aria-valuenow", "269" );
		await separator.dblclick();
		await expect( separator ).toHaveAttribute( "aria-valuenow", "260" );
		await page.locator( ".focused-pane iframe" ).focus();
		await drag( 90 );
		await page.keyboard.press( "Escape" );
		await page.mouse.up();
		await expect( separator ).toHaveAttribute( "aria-valuenow", "260" );
		await separator.focus();
		await page.keyboard.press( "ArrowUp" );
		await expect( separator ).toHaveAttribute( "aria-valuenow", "276" );
		await page.keyboard.press( "Shift+ArrowDown" );
		await expect( separator ).toHaveAttribute( "aria-valuenow", "244" );
		await page.keyboard.press( "Home" );
		await expect( separator ).toHaveAttribute( "aria-valuenow", "120" );
		await page.keyboard.press( "End" );
		await expect( separator ).toHaveAttribute(
			"aria-valuenow",
			await separator.getAttribute( "aria-valuemax" )
		);
		await page.keyboard.press( "Enter" );
		await expect( separator ).toHaveAttribute( "aria-valuenow", "260" );
		await drag( -260 );
		await page.mouse.up();
		await expect( panel ).not.toBeVisible();
		await drag( 200 );
		await page.keyboard.press( "Escape" );
		await page.mouse.up();
		await expect( panel ).not.toBeVisible();
		await page
			.locator( ".toolbar" )
			.getByRole( "button", { name: "DevTools", exact: true })
			.click();
		await expect( panel ).toBeVisible();
		await panel.getByRole( "button", { name: "Close DevTools", exact: true }).click();
		await page.getByRole( "button", { name: "Browser Menu", exact: true }).click();
		await page
			.locator( ".popover" )
			.getByRole( "button", { name: "DevTools", exact: true })
			.click();
		await expect( panel ).toBeVisible();
		await panel.getByRole( "button", { name: "Close DevTools", exact: true }).click();
		await edge.focus();
		await page.keyboard.press( "Enter" );
		await expect( panel ).toBeVisible();
		assert.deepEqual( errors, [] );
	} finally {
		await browser.close();
		await fixture.close();
	}
});

test(
	"lock opens page information with keyboard, context-click and dismissal",
	{ timeout: 60000 },
	async () => {
		const fixture = await startFrontendFixture();
		const browser = await chromium.launch({ headless: true });
		try {
			const page = await browser.newPage({ reducedMotion: "reduce" });
			const errors = [];
			page.on( "pageerror", ( error ) => errors.push( error.message ) );
			await page.addInitScript(() =>
				localStorage.setItem( "daydream:onboarding:v2", "{\"status\":\"completed\"}" )
			);
			await page.goto( fixture.url );
			const frame = page.frameLocator( ".focused-pane iframe" );
			await expect( frame.locator( ".new-tab-page" ) ).toBeVisible();
			const lock = page.getByRole( "button", { name: "Site information", exact: true });
			const info = page.getByRole( "dialog", { name: "Site information", exact: true });
			await lock.click();
			await expect( info ).toBeVisible();
			await expect( info ).toContainText( "ddx://newtab/" );
			await expect( info ).toContainText( "Built-in Daydream page" );
			await expect( lock ).toHaveAttribute( "aria-expanded", "true" );
			await expect( info.getByRole( "button", { name: "Close site information" }) )
				.toBeFocused();
			await page.screenshot({ path: "/tmp/daydream-site-info.png" });
			await page.keyboard.press( "Escape" );
			await expect( info ).not.toBeVisible();
			await expect( lock ).toBeFocused();
			await expect( lock ).toHaveAttribute( "aria-expanded", "false" );
			await lock.press( "Enter" );
			await expect( info ).toBeVisible();
			await lock.click();
			await expect( info ).not.toBeVisible();
			await lock.click({ button: "right" });
			await expect( info ).toBeVisible();
			await info.getByRole( "button", { name: "Privacy settings", exact: true }).click();
			await expect( info ).not.toBeVisible();
			await expect( frame.getByRole( "button", { name: "Privacy & security", exact: true }) )
				.toHaveAttribute( "aria-current", "page" );
			await lock.click();
			await expect( info ).toContainText( "ddx://settings/privacy" );
			await page.locator( ".focused-pane .pane-surface" ).click({
				position: { x: 400, y: 300 }
			});
			await expect( info ).not.toBeVisible();
			await frame.getByRole( "button", { name: "Appearance", exact: true }).click();
			await expect( info ).not.toBeVisible();
			await lock.click();
			await page.locator( ".tabbar .new-tab-button" ).click();
			await expect( info ).not.toBeVisible();
			await lock.click();
			await expect( info ).toContainText( "ddx://newtab/" );
			await info.getByRole( "button", { name: "Close site information" }).click();
			await expect( lock ).toBeFocused();
			assert.deepEqual( errors, [] );
		} finally {
			await browser.close();
			await fixture.close();
		}
	}
);
