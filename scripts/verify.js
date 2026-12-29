#!/usr/bin/env node
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");
const { startServer } = require("./serve");

const root = path.resolve(__dirname, "..");
const previews = path.join(root, "previews");
const expectedDownload = "https://github.com/Brian-jiangz/xmas-2027-app/releases/download/android-v2.0.3-47/XMAS-2027-Android-2.0.3.apk";
const expectedHash = "7ce12444e15354c8fdffd7fdf25e80f9860937e1786d500b9b2b0776579039a4";

async function inspectViewport(browser, origin, viewport, name) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: viewport.width < 700,
    hasTouch: viewport.width < 700,
  });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("request", (request) => requests.push(request.url()));

  await page.goto(origin, { waitUntil: "networkidle" });
  await page.waitForFunction(() => Array.from(document.images).every((image) => image.complete && image.naturalWidth > 0));

  assert.equal(await page.title(), "XMAS MEL 2027 | Android App Download");
  assert.equal(await page.locator("h1").textContent(), "XMAS MEL 2027 for Android");
  assert.equal(await page.locator(".download-button").getAttribute("href"), expectedDownload);
  assert.equal(await page.locator(".feature").count(), 4);
  assert.equal(await page.locator("#sha256").textContent(), expectedHash);
  assert.equal(await page.locator(".site-footer").count(), 1);
  assert.equal(await page.locator("a[href*='pgyer.com']").count(), 0);
  assert.equal(await page.locator("script[src^='http'],link[rel='stylesheet'][href^='http'],img[src^='http']").count(), 0);

  const buttonBox = await page.locator(".download-button").boundingBox();
  assert.ok(buttonBox, "download button is visible");
  assert.ok(buttonBox.y + buttonBox.height <= viewport.height, `download button is in the first viewport (${name})`);
  assert.ok(buttonBox.height >= 56, `download button is touch friendly (${name})`);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `no horizontal overflow (${name}, overflow=${overflow})`);

  await page.locator("#copy-hash").click();
  await page.waitForFunction(() => document.querySelector("#copy-status").textContent === "Copied");
  assert.ok(await page.locator("#copy-hash").evaluate((node) => node.classList.contains("is-copied")));
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expectedHash);
  await page.waitForFunction(() => document.querySelector("#copy-status").textContent === "", null, { timeout: 4000 });

  assert.deepEqual(errors, [], `no browser errors (${name})`);
  assert.ok(requests.every((request) => request.startsWith(origin)), "page loads only same-origin assets");

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(previews, `${name}.png`), fullPage: true });
  await page.screenshot({ path: path.join(previews, `${name}-first-screen.png`), fullPage: false });
  await context.close();
  return {
    name,
    viewport,
    overflow,
    button: { width: Math.round(buttonBox.width), height: Math.round(buttonBox.height), bottom: Math.round(buttonBox.y + buttonBox.height) },
  };
}

async function main() {
  fs.mkdirSync(previews, { recursive: true });
  const server = await startServer(0);
  const origin = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
    args: ["--disable-gpu"],
  });
  try {
    const results = [];
    for (const [name, viewport] of [
      ["desktop", { width: 1440, height: 900 }],
      ["tablet", { width: 768, height: 1024 }],
      ["mobile", { width: 390, height: 844 }],
      ["small-mobile", { width: 320, height: 740 }],
    ]) {
      results.push(await inspectViewport(browser, origin, viewport, name));
    }
    console.log(JSON.stringify({ ok: true, results }, null, 2));
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((error) => {
  console.error(error.stack || error);
  process.exit(1);
});
