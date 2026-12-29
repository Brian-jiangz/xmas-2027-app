#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const css = fs.readFileSync(path.resolve(__dirname, "..", "site", "styles.css"), "utf8");

function readTokens(block) {
  const tokens = {};
  for (const match of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) {
    tokens[match[1]] = match[2].toUpperCase();
  }
  return tokens;
}

const lightBlock = css.match(/:root\s*\{([^}]+)\}/)[1];
const darkBlock = css.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([^}]+)\}/)[1];
const schemes = {
  light: readTokens(lightBlock),
  dark: readTokens(darkBlock),
};

function luminance(hex) {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = channels.map((value) => (
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  ));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const checks = [
  ["label", "bg-grouped"],
  ["label", "bg-cell"],
  ["label", "bg-elevated"],
  ["label", "signal-soft"],
  ["label", "footer-bg"],
  ["label-2", "bg-grouped"],
  ["label-2", "bg-cell"],
  ["label-2", "bg-elevated"],
  ["label-2", "fill-2"],
  ["label-2", "signal-soft"],
  ["label-2", "footer-bg"],
  ["accent-text", "bg-grouped"],
  ["accent-text", "bg-cell"],
  ["accent-text", "bg-elevated"],
  ["accent-text", "fill-2"],
  ["accent-text", "footer-bg"],
  ["on-accent", "accent-fill"],
  ["on-accent-2", "accent-fill"],
  ["signal-text", "signal-soft"],
];

const failures = [];
const results = [];

for (const [scheme, tokens] of Object.entries(schemes)) {
  for (const [foreground, background] of checks) {
    const ratio = contrast(tokens[foreground], tokens[background]);
    results.push({ scheme, foreground, background, ratio });
    if (ratio < 4.5) {
      failures.push({ scheme, foreground, background, ratio, threshold: 4.5 });
    }
  }
  const focusRatio = contrast(tokens.accent, tokens["bg-grouped"]);
  results.push({ scheme, foreground: "accent (focus ring)", background: "bg-grouped", ratio: focusRatio });
  if (focusRatio < 3) {
    failures.push({ scheme, foreground: "accent (focus ring)", background: "bg-grouped", ratio: focusRatio, threshold: 3 });
  }
}

if (failures.length) {
  console.error(JSON.stringify({ ok: false, failures }, null, 2));
  process.exit(1);
}

const lowestText = results
  .filter((item) => !item.foreground.startsWith("accent ("))
  .sort((a, b) => a.ratio - b.ratio)[0];

console.log(JSON.stringify({
  ok: true,
  textPairsChecked: results.length - 2,
  minimumTextContrast: Number(lowestText.ratio.toFixed(2)),
  minimumPair: `${lowestText.scheme}: ${lowestText.foreground} on ${lowestText.background}`,
  allTextPairsPass45: true,
  focusRingsPass3: true,
}, null, 2));
