import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import test from "node:test";
import { startFrontendFixture } from "../fixtures/frontend-server.mjs";

test(
	"image themes keep glass behind the chrome in both tab layouts",
	{ timeout: 60000 },
	async () => {
		const fixture = await startFrontendFixture();
		const browser = await chromium.launch();
		try {
			const page = await browser.newPage({ reducedMotion: "reduce" });
			const errors = [];
			page.on( "pageerror", ( error ) => errors.push( error.message ) );
			await page.addInitScript(() =>
				localStorage.setItem( "daydream:onboarding:v2", "{\"status\":\"completed\"}" )
			);
			await page.goto( fixture.url );
			const frame = page.frameLocator( ".focused-pane iframe" );
			const checkChrome = async () => {
				await expect
					.poll(() =>
						page.evaluate(() => {
							const bar = document
								.querySelector( ".toolbar" )
								.getBoundingClientRect();
							const paint = document
								.querySelector( ".toolbar-background" )
								.getBoundingClientRect();
							return Math.abs( bar.top - paint.top );
						})
					)
					.toBe( 0 );
				const state = await page.evaluate(() => {
					const toolbar = document.querySelector( ".toolbar" );
					const background = document.querySelector( ".toolbar-background" );
					const tabs = document.querySelector( ".tabbar-background" );
					const rect = toolbar.getBoundingClientRect(),
						paint = background.getBoundingClientRect();
					return {
						top: rect.top,
						paintTop: paint.top,
						height: rect.height,
						paintHeight: paint.height,
						tabsHeight: tabs.getBoundingClientRect().height,
						vertical: document.querySelector( ".browser-shell" ).classList.contains(
							"vertical-layout"
						),
						position: getComputedStyle( background ).position,
						toolbarImage: getComputedStyle( toolbar ).backgroundImage,
						toolbarColor: getComputedStyle( toolbar ).backgroundColor,
						foreground: +getComputedStyle( toolbar ).zIndex,
						background: +getComputedStyle( background ).zIndex,
						image: getComputedStyle( document
							.querySelector( ".browser-shell" ) )
							.backgroundImage
					};
				});
				assert.equal( state.position, "absolute" );
				assert.equal( state.paintTop, state.top );
				assert.equal( state.paintHeight, state.height );
				assert.equal( state.tabsHeight, state.vertical ? 0 : state.height );
				assert.equal( state.toolbarImage, "none" );
				assert.equal( state.toolbarColor, "rgba(0, 0, 0, 0)" );
				assert.ok( state.foreground > state.background );
				assert.match( state.image, /^url\(/ );
				await page.evaluate( async () => {
					const value = getComputedStyle( document
						.querySelector( ".browser-shell" ) )
						.backgroundImage;
					const image = new Image();
					image.src = JSON.parse( value.slice( 4, -1 ) );
					await image.decode();
				});
			};
			for (
				const theme of [
					"Amplify",
					"Terbium",
					"crllect_02",
					"Link Archive",
					"MeeMaw",
					"Miku"
				]
			) {
				await frame.getByRole( "button", { name: "Personalize", exact: true }).click();
				await page.getByRole( "button", { name: theme, exact: true }).click();
				await page.locator( ".customization-done" ).click();
				await expect( page.locator( ".toolbar-customization" ) ).toHaveCount( 0 );
				await checkChrome();
				await page
					.getByRole( "button", { name: "Use vertical tabs", exact: true })
					.click();
				await checkChrome();
				await page
					.getByRole( "button", { name: "Use horizontal tabs", exact: true })
					.click();
			}
			await frame.getByRole( "button", { name: "Personalize", exact: true }).click();
			await page.getByRole( "button", { name: "Custom", exact: true }).click();
			await page.getByLabel( "Upload background image", { exact: true }).setInputFiles(
				"src/assets/themes/bluehour.avif"
			);
			await expect( page.getByRole( "button", { name: "Remove image", exact: true }) )
				.toBeVisible();
			await page.locator( ".customization-done" ).click();
			await checkChrome();
			await frame.getByRole( "button", { name: "Personalize", exact: true }).click();
			await page.getByRole( "button", { name: "Light", exact: true }).click();
			await expect( page.locator( "html" ) ).not.toHaveAttribute( "data-theme-background" );
			assert.equal(
				await page.locator( ".browser-shell" ).evaluate(( el ) =>
					getComputedStyle( el ).backgroundImage
				),
				"none"
			);
			assert.deepEqual( errors, [] );
		} finally {
			await browser.close();
			await fixture.close();
		}
	}
);
