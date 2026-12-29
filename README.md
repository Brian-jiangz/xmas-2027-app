# XMAS MEL 2027 App Download

Static GitHub Pages frontend and GitHub Releases host for the XMAS MEL 2027
Android app.

- Download page: <https://brian-jiangz.github.io/xmas-2027-app/>
- Repository: <https://github.com/Brian-jiangz/xmas-2027-app>
- Releases: <https://github.com/Brian-jiangz/xmas-2027-app/releases>
- Printable QR code: `qr-code.png` and `qr-code.svg`

## Current release

| Field | Value |
| --- | --- |
| Version | `2.0.3` |
| Build | `47` |
| Release tag | `android-v2.0.3-47` |
| Asset | `XMAS-2027-Android-2.0.3.apk` |
| Size | `22,283,984` bytes (21.3 MB) |
| Minimum Android | `8.0` (API 26) |
| Package | `com.codexbrian.xmascompanion` |
| SHA-256 | `7ce12444e15354c8fdffd7fdf25e80f9860937e1786d500b9b2b0776579039a4` |

Direct download (same origin as the download page):
<https://brian-jiangz.github.io/xmas-2027-app/downloads/XMAS-2027-Android-2.0.3.apk>

GitHub Release mirror:
<https://github.com/Brian-jiangz/xmas-2027-app/releases/download/android-v2.0.3-47/XMAS-2027-Android-2.0.3.apk>

The APK is the signed release from
`xmas-ios/build-android/XMAS-2027-Android-2.0.3-build47.apk`.

## Hosting model

- **GitHub Pages** serves both the lightweight static page and the signed APK
  from `site/`. The download button uses the same-origin path
  `downloads/XMAS-2027-Android-2.0.3.apk`, so mobile browsers do not have to
  follow a redirect through `github.com` and
  `release-assets.githubusercontent.com`.
- **GitHub Releases** keeps an immutable versioned copy of the same APK.
- The page has no analytics, cookies, third-party scripts, external fonts or
  ads. When a WeChat, Weibo, QQ or similar in-app browser is detected, the page
  shows a short notice explaining how to reopen it in the system browser if
  the download does not start.
- The QR code points to the stable GitHub Pages address, so updating the app
  does not require reprinting the QR code.

GitHub can be slower or intermittently unavailable from mainland China. The
existing Pgyer listing can remain as an alternative China mirror; this page
does not link to or load anything from Pgyer.

## Interface

- Follows the system light or dark appearance through
  `prefers-color-scheme`; there is no separate in-page theme switch.
- Uses the Apple system font stack and a `rem`-based type scale, so browser
  text enlargement scales the layout. The page is verified at 200% text on a
  390 px viewport without horizontal overflow.
- Uses a centered product lockup and short feature copy for a calm first
  view. Installation steps, release facts and SHA-256 verification stay
  available in a native, collapsed-by-default disclosure below.
- Uses a translucent sticky toolbar material over the content layer, with a
  solid fallback for reduced transparency and browsers without
  `backdrop-filter`.
- Keeps every navigation, footer, download and copy control at least
  44 by 44 CSS px.
- Respects reduced motion and increased contrast preferences.
- All 38 checked text/background pairs across light and dark mode pass the
  skill's stricter 4.5:1 text contrast floor; the lowest measured pair is
  4.86:1. Focus indicators pass 3:1.

## Updating the Android release

1. Build and verify the new signed APK in `xmas-ios`.
2. Copy it into `site/downloads/` under a versioned filename and create a
   GitHub release with the same file, for example:

   ```sh
   gh release create android-v2.0.3-47 \
     /path/to/XMAS-2027-Android-2.0.3.apk \
     --repo Brian-jiangz/xmas-2027-app \
     --title "XMAS MEL 2027 2.0.3 (47) for Android" \
     --notes-file /path/to/release-notes.md
   ```

3. Update the relative download URL, version, build, date, size and SHA-256 in
   `site/index.html`, then remove the previous APK from `site/downloads/` to
   keep the Pages artifact small.
4. Run `npm test` and review `previews/`.
5. Commit and push to `main`. The `pages.yml` workflow redeploys the page.

The QR code stays pointed at the same Pages URL. Run `npm run generate:qr`
only if that URL changes or the QR artwork needs to be regenerated.

## Local verification

```sh
npm install
npm run generate:qr
npm run serve
npm test
```

`npm test` checks color contrast, desktop, tablet and mobile layouts in light
and dark mode, first-screen download visibility, 44 px hit areas, 200% text,
reduced motion, same-origin assets, responsive overflow, checksum copying, the
actual APK download hash and the in-app browser notice.

## Notes

- Android still shows its standard confirmation when an app is installed
  outside Google Play. This is separate from the Pgyer advertising page.
- The APK requests only `POST_NOTIFICATIONS` and has no Internet permission.
- App icon and official conference banner are copied from the XMAS app asset
  catalog. Lucide icon paths are inlined under the ISC license.
