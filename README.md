# SignLocal

**[Open SignLocal](https://peterkuo.github.io/sign-local/)** · [Public App Directory](https://peterkuo.github.io/webApps/)

SignLocal (`v002 · Beta`) is a free, ad-free, **100% local & offline** document signing and photo-to-transparent stamp web app for phones, tablets, and desktops. All PDF rendering, handwriting smoothing, stamp background removal, and PNG/PDF export run entirely inside your browser — zero uploads, zero accounts.

## Features

- **Photo to Transparent Red Stamp**: Snap or upload a photo of a seal on white paper. A redness-dominance filter (`R - max(G, B)`) with **lighting presets** (Daylight, Warm Light, High Contrast) strips uneven shadows and yellow indoor cast while keeping crisp translucent ink. Includes non-destructive **crop**, blue/dark ink mode, 90° rotation, and grid-line verification.
- **Smooth Handwritten Signature Pad**: Pointer-event Bezier smoothing with black, blue, and stamp-red ink, three stroke widths, undo, sample preview, and automatic transparent trimming.
- **Free Text Notes, Dates & Checkmarks**: Add custom text annotations (name, tax ID, short memo) in black, blue, or stamp-red ink, double-click (or tap `✎`) to edit, drag to position, and resize cleanly with accurate canvas text measurement.
- **Local PDF & Image Signing**: Open multi-page PDF files (via self-hosted `pdfjs-dist` v3.11.174, Apache-2.0) or images (PNG/JPG/WebP), drag and drop directly onto the canvas, place signatures/stamps/text/dates/checkmarks per page, and resize freely.
- **Direct PDF & High-Res PNG Export**: Built-in zero-dependency PDF 1.4 generator bundles all signed pages directly into a downloadable `.pdf` file, alongside high-res PNG export and clean print layout.
- **Saved Stamps Tray**: Keeps up to 6 signatures/stamps in your device's `localStorage` for one-click reuse, with undo support when clearing a page.
- **Instant Demo**: Loads with a sample service agreement containing verification grid lines and a realistic shadowed stamp photo so you can test the extraction immediately.

## Platforms & Add to Home Screen

- **iPhone / iPad (Safari)**: Open the live URL, tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome)**: Open the **⋮** menu, choose **Install** or **Add to Home screen**, and follow the prompts.
- **Desktop**: Use in any modern browser or install via the address bar.

## Offline & Update Behavior

- **Browser / Directory launch**: Checks for updates automatically when online and falls back to the cached copy offline.
- **Installed Home Screen app**: Updates only when you open **?** → **Check for updates and install**.
- **Offline HTML download**: Press **Ctrl+S / ⌘S** or use **?** → **Download offline HTML** to save a standalone single file (`sign-local.html`). The standalone file never updates itself and supports PNG/JPG/WebP images; use the browser or installed app for direct multi-page PDF import.

## Languages

All 18 languages (`en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `es`, `pt`, `fr`, `de`, `it`, `ru`, `tr`, `ar`, `hi`, `bn`, `id`, `vi`, `th`) ship with complete app UI, Help, update, install, and license translations, including automatic primary-language fallback and RTL layout for Arabic. `Beta` remains active until physical mobile camera and Dynamic Island safe-area testing is complete.

## Privacy & Analytics

- Documents, signatures, and stamps **never leave your device**.
- Online visits to `https://peterkuo.github.io/sign-local/` send one anonymous page-view count to `https://taione.goatcounter.com/count` with fixed path `/sign-local/` and title `sign-local` (no URL parameters, no cookies, no document data). Local previews, offline files, and archived versions never send counts.

## Credits & License

Created under the pen name **TaiOne**, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

- App code and documentation: [MIT License](./LICENSE) (© 2026 TaiOne).
- Bundled PDF parser: [`pdfjs-dist` v3.11.174](https://github.com/mozilla/pdf.js) under Apache-2.0 (`./vendor/PDFJS-LICENSE.txt`). Excluded from `offline.html`.

## Development

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/publish.mjs
```
