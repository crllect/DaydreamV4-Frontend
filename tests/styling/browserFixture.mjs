import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { preview } from "vite";
import { exposeBrowserRoot } from "../fixtures/browser-root.mjs";
import { projectRoot } from "./analyzeStyles.mjs";

export const launchBrowser = () =>
	chromium.launch({
		executablePath: process.env.STYLING_CHROMIUM_EXECUTABLE_PATH
			?? process.env.RPC_CHROMIUM_EXECUTABLE_PATH,
		headless: true
	});

export const productionFixture = async ( t ) => {
	const directory = await mkdtemp( resolve( tmpdir(), "ddx-styling-" ) );
	const resources = {};
	t.after( async () => {
		await resources.browser?.close();
		if ( resources.server ) {
			await new Promise(( done, reject ) =>
				resources.server.httpServer.close(( error ) => error ? reject( error ) : done() )
			);
		}
		await rm( directory, { recursive: true, force: true });
	});
	const result = spawnSync( process.execPath, [
		resolve( projectRoot, "node_modules/vite/bin/vite.js" ),
		"build",
		"--base=/styling/",
		`--outDir=${directory}`
	], { cwd: projectRoot, encoding: "utf8", timeout: 90000 });
	assert.equal( result.status, 0, result.stderr || result.stdout );
	const manifest = JSON.parse(
		await readFile( resolve( directory, ".vite/manifest.json" ), "utf8" )
	);
	resources.server = await preview({
		root: projectRoot,
		base: "/styling/",
		build: { outDir: directory },
		preview: { host: "127.0.0.1", port: 0 }
	});
	resources.browser = await launchBrowser();
	return {
		browser: resources.browser,
		manifest,
		directory,
		url: `http://127.0.0.1:${resources.server.httpServer.address().port}/styling/`
	};
};

export const nextPaint = ( page ) =>
	page.evaluate(() =>
		new Promise(( done ) => requestAnimationFrame(() => requestAnimationFrame( done ) ) )
	);

export const openBrowser = async (
	t,
	fixture,
	{ onboarding = false, motion = "reduce", width = 1280 } = {}
) => {
	const context = await fixture.browser.newContext({
		viewport: { width, height: 900 },
		reducedMotion: motion
	});
	context.setDefaultTimeout( 5000 );
	const page = await context.newPage();
	const errors = [];
	const requests = new Set();
	page.on( "request", ( request ) => requests.add( request.url() ) );
	page.on( "pageerror", ( error ) => errors.push( error.message ) );
	t.after( async () => {
		try {
			assert.deepEqual( errors, [] );
		} finally {
			await context.close();
		}
	});
	await page.clock.setFixedTime( new Date( "2026-10-20T18:30:00Z" ) );
	if ( !onboarding ) {
		await page.addInitScript(() =>
			localStorage.setItem(
				"daydream:onboarding:v2",
				"{\"status\":\"completed\"}"
			)
		);
	}
	await page.goto( fixture.url );
	await exposeBrowserRoot( page );
	const chrome = page.locator( "browser=.ui-body" );
	const frame = chrome.frameLocator( ".focused-pane iframe" );
	if ( onboarding ) {
		await chrome.locator( ".onboarding-dialog[open]" ).waitFor();
	} else await frame.locator( ".new-tab-page" ).waitFor();
	return { page, chrome, frame, requests };
};

export const personalize = async ({ chrome, frame }) => {
	await frame
		.getByRole( "button", { name: "Personalize", exact: true })
		.click();
	const panel = chrome.locator( ".toolbar-customization" );
	await panel
		.getByRole( "button", { name: "Default", exact: true })
		.waitFor();
	return panel;
};

export const setToggle = async ( panel, name, checked ) => {
	const input = panel.getByRole( "checkbox", { name, exact: true });
	if ( await input.isChecked() !== checked ) {
		await panel
			.getByText( name, { exact: true })
			.click();
	}
	await expect( input ).toBeChecked({ checked });
};

export const setTheme = async ( panel, name ) => {
	const button = panel.getByRole( "button", { name, exact: true });
	await button.click();
	await expect( button ).toHaveAttribute( "aria-pressed", "true" );
};

export const setLayout = async ( panel, layout ) => {
	await panel
		.getByRole( "button", {
			name: layout === "horizontal" ? "Horizontal" : "Vertical",
			exact: true
		})
		.click();
	if ( layout !== "horizontal" ) {
		await setToggle( panel, "Compact sidebar", layout === "compact" );
	}
};

export const visitPage = async ({ page, chrome, frame }, id, selector ) => {
	const input = chrome.locator( ".address-bar input" );
	await input.fill( `ddx://${id}${id.includes( "/" ) ? "" : "/"}` );
	await input.press( "Enter" );
	await expect( frame.locator( selector ).first() ).toBeVisible();
	await page.waitForFunction(() =>
		window
			.testBrowserRoot
			.querySelector( ".focused-pane .page-frame" )
			?.getAttribute( "aria-busy" ) === "false"
	);
	await nextPaint( page );
};

export const assertIconPaint = async ( page, button ) => {
	const svg = button.locator( ":scope > svg" );
	await expect( svg ).toBeVisible();
	await page.mouse.move( 1275, 895 );
	const visible = await button.screenshot({ animations: "disabled" });
	const stable = await button.screenshot({ animations: "disabled" });
	assert.ok(
		visible.equals( stable ),
		"icon reference must be stable before measuring glyph paint"
	);
	const previous = await svg.getAttribute( "style" );
	try {
		await svg.evaluate(( node ) => {
			node.style.visibility = "hidden";
		});
		const hidden = await button.screenshot({ animations: "disabled" });
		assert.ok(
			!visible.equals( hidden ),
			"button is clickable but its glyph paint is covered or missing"
		);
	} finally {
		await svg.evaluate(
			( node, value ) =>
				value === null
					? node.removeAttribute( "style" )
					: node.setAttribute( "style", value ),
			previous
		);
	}
};
