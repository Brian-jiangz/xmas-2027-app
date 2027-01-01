#!/usr/bin/env node
"use strict";

const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");
const { startServer } = require("./serve");

const root = path.resolve(__dirname, "..");
const previews = path.join(root, "previews");
const expectedDownload = "downloads/XMAS-2027-Android-2.0.5.apk";
const expectedHash = "9f1b59bb3761c03c405a4980b0382c35798bf43ecdc039215baeaa7f685fefd6";
const pgyerUrl = "https://www.pgyer.com/xmas-android";

function sha256File(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

async function inspectViewport(browser, origin, viewport, name, colorScheme = "light") {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: viewport.width < 700,
    hasTouch: viewport.width < 700,
    colorScheme,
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
  assert.equal(await page.locator("a[href*='pgyer.com']").count(), 1);
  assert.equal(await page.locator(".backup-download").getAttribute("href"), pgyerUrl);
  assert.equal(await page.locator(".backup-download").getAttribute("target"), "_blank");
  const backupQr = await page.locator(".backup-qr").evaluate((image) => ({
    complete: image.complete,
    naturalWidth: image.naturalWidth,
    naturalHeight: image.naturalHeight,
  }));
  assert.equal(backupQr.complete, true, "Pgyer backup QR is loaded");
  assert.ok(backupQr.naturalWidth > 0 && backupQr.naturalHeight > 0, "Pgyer backup QR has image dimensions");
  assert.equal(await page.locator("script[src^='http'],link[rel='stylesheet'][href^='http'],img[src^='http']").count(), 0);
  assert.equal(await page.locator("#browser-note").isVisible(), false);
  assert.equal(await page.locator(".more-details").getAttribute("open"), null, "release details start collapsed");
  assert.equal(await page.locator("#copy-hash").isVisible(), false, "technical details stay out of the first view");
  assert.equal(await page.evaluate((scheme) => matchMedia(`(prefers-color-scheme: ${scheme})`).matches, colorScheme), true);
  const expectedBackground = colorScheme === "dark" ? "rgb(7, 19, 31)" : "rgb(242, 247, 251)";
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), expectedBackground);

  const buttonBox = await page.locator(".download-button").boundingBox();
  assert.ok(buttonBox, "download button is visible");
  assert.ok(buttonBox.y + buttonBox.height <= viewport.height, `download button is in the first viewport (${name})`);
  assert.ok(buttonBox.height >= 56, `download button is touch friendly (${name})`);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `no horizontal overflow (${name}, overflow=${overflow})`);

  for (const selector of [".brand", ".site-nav a", ".backup-download", ".more-details summary", ".footer-nav a"]) {
    const boxes = await page.locator(selector).evaluateAll((nodes) => nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return { width: box.width, height: box.height };
    }));
    assert.ok(boxes.length > 0, `${selector} exists`);
    for (const box of boxes) {
      assert.ok(box.width >= 44 && box.height >= 44, `${selector} has a 44px hit area (${name}, ${Math.round(box.width)}x${Math.round(box.height)})`);
    }
  }

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(previews, `${name}.png`), fullPage: true });
  await page.screenshot({ path: path.join(previews, `${name}-first-screen.png`), fullPage: false });

  await page.locator(".more-details summary").click();
  assert.equal(await page.locator(".more-details").getAttribute("open"), "", "release details expand");
  assert.equal(await page.locator("#copy-hash").isVisible(), true, "checksum copy control appears when expanded");
  const copyButtonBox = await page.locator("#copy-hash").boundingBox();
  assert.ok(copyButtonBox.width >= 44 && copyButtonBox.height >= 44, "copy button has a 44px hit area");

  await page.locator("#copy-hash").click();
  await page.waitForFunction(() => document.querySelector("#copy-status").textContent === "Copied");
  assert.ok(await page.locator("#copy-hash").evaluate((node) => node.classList.contains("is-copied")));
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expectedHash);
  await page.waitForFunction(() => document.querySelector("#copy-status").textContent === "", null, { timeout: 4000 });

  if (name === "desktop" || name === "mobile") {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(previews, `${name}-details-open.png`), fullPage: true });
  }
  await page.locator(".more-details summary").click();
  assert.equal(await page.locator(".more-details").getAttribute("open"), null, "release details collapse again");

  assert.deepEqual(errors, [], `no browser errors (${name})`);
  assert.ok(requests.every((request) => request.startsWith(origin)), "page loads only same-origin assets");

  await context.close();
  return {
    name,
    viewport,
    colorScheme,
    overflow,
    button: { width: Math.round(buttonBox.width), height: Math.round(buttonBox.height), bottom: Math.round(buttonBox.y + buttonBox.height) },
  };
}

async function main() {
  fs.mkdirSync(previews, { recursive: true });
  const localApk = path.join(root, "site", expectedDownload);
  assert.equal(fs.statSync(localApk).size, 22468518, "local Pages APK has the expected size");
  assert.equal(sha256File(localApk), expectedHash, "local Pages APK has the expected SHA-256");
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
    for (const [name, viewport] of [
      ["dark-desktop", { width: 1440, height: 900 }],
      ["dark-mobile", { width: 390, height: 844 }],
    ]) {
      results.push(await inspectViewport(browser, origin, viewport, name, "dark"));
    }

    const largeTextContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const largeTextPage = await largeTextContext.newPage();
    await largeTextPage.goto(origin, { waitUntil: "networkidle" });
    await largeTextPage.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    const largeTextMetrics = await largeTextPage.evaluate(() => {
      const button = document.querySelector(".download-button").getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        buttonHeight: button.height,
        buttonWidth: button.width,
      };
    });
    assert.ok(largeTextMetrics.overflow <= 1, "layout survives 200% text size without horizontal overflow");
    assert.ok(largeTextMetrics.buttonHeight >= 64 && largeTextMetrics.buttonWidth <= 390);
    await largeTextPage.screenshot({ path: path.join(previews, "mobile-large-text.png"), fullPage: true });
    await largeTextContext.close();

    const motionContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const motionPage = await motionContext.newPage();
    await motionPage.goto(origin, { waitUntil: "networkidle" });
    assert.equal(await motionPage.locator(".download-button").evaluate((node) => getComputedStyle(node).transitionDuration), "0s");
    assert.equal(await motionPage.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), "auto");
    await motionContext.close();

    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      acceptDownloads: true,
      userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    });
    const mobilePage = await mobileContext.newPage();
    await mobilePage.goto(origin, { waitUntil: "networkidle" });
    const [download] = await Promise.all([
      mobilePage.waitForEvent("download", { timeout: 15000 }),
      mobilePage.locator(".download-button").click(),
    ]);
    assert.equal(download.suggestedFilename(), "XMAS-2027-Android-2.0.5.apk");
    assert.equal(await download.failure(), null);
    assert.equal(sha256File(await download.path()), expectedHash, "download button returns the exact signed APK");
    const apkResponse = await fetch(origin + expectedDownload, { method: "HEAD" });
    assert.equal(apkResponse.status, 200);
    assert.equal(apkResponse.headers.get("content-type"), "application/vnd.android.package-archive");
    const backupQrResponse = await fetch(origin + "assets/pgyer-download-qr.svg");
    assert.equal(backupQrResponse.status, 200);
    assert.match(backupQrResponse.headers.get("content-type"), /image\/svg\+xml/);
    assert.equal(mobilePage.url(), origin, "download does not navigate away from the page");
    await mobileContext.close();

    const inAppContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36 MicroMessenger/8.0.50",
    });
    const inAppPage = await inAppContext.newPage();
    await inAppPage.goto(origin, { waitUntil: "networkidle" });
    assert.equal(await inAppPage.locator("#browser-note").isVisible(), true, "in-app browser guidance is visible");
    await inAppPage.screenshot({ path: path.join(previews, "in-app-mobile.png"), fullPage: false });
    await inAppContext.close();

    console.log(JSON.stringify({
      ok: true,
      results,
      sameOriginDownload: true,
      checksumVerified: true,
      backupQr: true,
      inAppBrowserNotice: true,
      darkMode: true,
      minimumHitArea: "44x44",
      largeText200Percent: true,
      reducedMotion: true,
    }, null, 2));
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((error) => {
  console.error(error.stack || error);
  process.exit(1);
});
