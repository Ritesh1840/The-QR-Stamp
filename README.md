# The QR Stamp

A complete, client-side web studio that turns plain QR codes into artistic, scannable postage stamps — built with pure HTML5, CSS3, and vanilla JavaScript. Everything runs locally in your browser; uploaded photos never leave your device.

## Project Structure

```
the-qr-stamp/
├── index.html    # Studio layout, controls, print-sheet & reset modals
├── style.css     # Tactile stationery UI & mobile/tablet/desktop responsive styles
├── app.js        # QR matrix engine, artwork processor, stamp renderer, scan check & exports
├── favicon.svg   # Perforated QR stamp icon
└── README.md     # Running, deployment, and verification guide
```

## Run Locally

No build tools, Node.js, or backend required:

```bash
cd the-qr-stamp
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

*(Note: Clipboard image copying via `navigator.clipboard.write` requires a secure context such as `http://localhost` or `https://`.)*

## Deploy (Netlify / Vercel / GitHub Pages)

- **Netlify:** Drag and drop the `the-qr-stamp` folder into [Netlify Drop](https://app.netlify.com/drop).
- **Vercel:** Run `vercel` inside the `the-qr-stamp` folder or import the folder as a static site (no build command; output directory `.`).
- **GitHub Pages:** Push the contents of `the-qr-stamp/` to a repository and enable Pages from the root directory.

## Features Implemented

- **Four Live Modes:** `Link` (classic square modules), `Art` (artwork blended with scannable dots), `Dots` (circular dot QR), and `Stamp` (perforated postage stamp with paper colour, frame, caption, and price tag).
- **QR Content & Dot Detail:** Website URLs, social links, plain text, and full Wi-Fi QR payloads (`WPA/WPA2/WPA3`, `WEP`, `Open`, plus hidden network support), along with `Dot detail` (`Auto`, `Balanced`, `Fine`, `Ultra fine`).
- **Local Artwork Editor:** Click to upload, drag and drop anywhere on the page, paste from clipboard (`Ctrl+V` / `⌘V`), replace, remove, or try 4 built-in locally generated sample artworks. Real-time `Zoom`, `Brightness`, `Slide sideways`, `Contrast`, `Slide up or down`, and `Colour pop` sliders with aspect-preserving `cover` math and cross-browser pixel fallback.
- **Dot Drip & Spotlight:** Ink colour picker + presets, `Dot size`, `Scan safety`, and `Spotlight the middle of the art` with `Spotlight width`, `Spotlight height`, and `Dots inside the spotlight`.
- **Make It a Stamp:** Paper colour picker + presets, editable `Caption`, editable `Price tag`, and adjustable symmetrical `Perforation`.
- **History & Inspiration:** Reliable `Undo` / `Redo` (including `Ctrl+Z` / `Ctrl+Y`), `Surprise me`, and `Start over` confirmation dialog.
- **Live Scan Check:** Real-time `jsQR` scan verification + ink/paper contrast checks.
- **Complete Exports:** High-resolution `Save PNG`, vector `SVG`, `Copy` to clipboard (with graceful fallback notices), and `Print sheet` PDF generator (`A4` & `Letter`, `Fill the page` / `1` / `2` / `4` / `6` / `9` / `12` / `16` layouts, `25–190 mm` stamp width, live sheet preview, optional hairline cut marks, and built-in pure-JS PDF fallback).

## Browser & Device Verification Checklist

External libraries (`qrcode-generator`, `jsQR`, `jsPDF`) load via CDN (with error handling and a pure-JS PDF fallback). Before printing a full sticker sheet, test in your browser and scan exports with your phone camera:

1. URL, plain text, and Wi-Fi QR generation + `Dot detail` switching.
2. Mode switching (`Link`, `Art`, `Dots`, `Stamp`).
3. Upload, replace, remove, drag-and-drop, and clipboard paste (PNG, JPG, WebP).
4. All 6 artwork sliders, Ink/Paper colour pickers, Dot size, Scan safety, Spotlight, Caption, Price, and Perforation.
5. Undo, Redo, Surprise me, and Start over.
6. Save PNG, SVG, Copy, and Print Sheet PDF across A4/Letter, layouts, and cut marks.
7. Real phone camera scanning on exported PNG, SVG, and PDF.
