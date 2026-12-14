import assert from "node:assert/strict";
import test from "node:test";
import { chromium, expect } from "@playwright/test";
import { startFrontendFixture } from "../fixtures/frontend-server.mjs";

test("frontend works without a proxy or browser backend", { timeout: 60000 }, async () => {
 const fixture = await startFrontendFixture();
 const browser = await chromium.launch({ headless: true });
 try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const errors = [], requests = [], workers = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => requests.push(request.url()));
  page.on("worker", worker => workers.push(worker.url()));
  await page.goto(fixture.url);
  await expect(page.locator(".onboarding-dialog[open]")).toBeVisible();
  await page.getByRole("button", { name: "Close tour", exact: true }).click();
  const frame = page.frameLocator(".focused-pane iframe");
  await expect(frame.locator(".new-tab-page")).toBeVisible();
  const address = page.locator(".address-bar input");
  await address.fill("ddx://settings/");
  await address.press("Enter");
  await expect(frame.locator(".settings-page")).toBeVisible();
  await page.locator(".tabbar .new-tab-button").click();
  await expect(frame.locator(".new-tab-page")).toBeVisible();
  await expect(page.locator(".tabbar .browser-tab")).toHaveCount(2);
  await page.waitForFunction(() =>
   JSON.parse(localStorage.getItem("delete-ts-later-pls-remember-its-temporary"))?.tabs.length === 2
  );
  await page.reload();
  await expect(frame.locator(".new-tab-page")).toBeVisible();
  await expect(page.locator(".tabbar .browser-tab")).toHaveCount(2);
  await address.fill("https://example.com/");
  await address.press("Enter");
  await expect(page.getByRole("alert")).toContainText("No runtime supports this target");
  assert.equal(requests.some(url => url.startsWith("https://example.com/")), false);
  assert.deepEqual(workers, []);
  assert.deepEqual(errors, []);
 } finally {
  await browser.close();
  await fixture.close();
 }
});
