#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const QRCode = require("qrcode");

const url = process.env.QR_URL || "https://brian-jiangz.github.io/xmas-2027-app/";
const root = path.resolve(__dirname, "..");
const options = {
  errorCorrectionLevel: "H",
  margin: 4,
  color: {
    dark: "#0B2E50",
    light: "#FFFFFF",
  },
};

async function main() {
  await QRCode.toFile(path.join(root, "qr-code.png"), url, {
    ...options,
    width: 960,
  });
  const svg = await QRCode.toString(url, {
    ...options,
    type: "svg",
  });
  fs.writeFileSync(path.join(root, "qr-code.svg"), svg, "utf8");
  console.log(JSON.stringify({
    url,
    png: "qr-code.png",
    svg: "qr-code.svg",
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
