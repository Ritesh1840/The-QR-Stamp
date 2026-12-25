/* ==========================================================================
   The QR Stamp — Client-Side Studio Application
   HTML5 + CSS3 + Vanilla JS (zero backend, 100% browser-local processing)
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     Constants & Configuration
     ------------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const MODES = [
    { id: 'link', label: 'Link' },
    { id: 'art', label: 'Art' },
    { id: 'dots', label: 'Dots' },
    { id: 'stamp', label: 'Stamp' }
  ];

  const INK_SWATCHES = [
    { hex: '#1d1d2b', name: 'Midnight ink' },
    { hex: '#14325c', name: 'Postage navy' },
    { hex: '#6b1d2f', name: 'Burgundy' },
    { hex: '#164a37', name: 'Forest pine' },
    { hex: '#4a235a', name: 'Plum' },
    { hex: '#8c3b1a', name: 'Terracotta' },
    { hex: '#0f4c5c', name: 'Deep teal' },
    { hex: '#000000', name: 'Classic black' }
  ];

  const PAPER_SWATCHES = [
    { hex: '#fffaf0', name: 'Warm cream' },
    { hex: '#ffffff', name: 'Pure white' },
    { hex: '#f7e8d0', name: 'Kraft parchment' },
    { hex: '#fdecf0', name: 'Blush rose' },
    { hex: '#eaf5ff', name: 'Sky blue' },
    { hex: '#ecf9ee', name: 'Mint leaf' },
    { hex: '#f4eeff', name: 'Soft lavender' },
    { hex: '#fff4d2', name: 'Butter paper' }
  ];

  const DETAIL_MIN_VERSION = {
    auto: 0,
    balanced: 6,
    fine: 8,
    ultra: 10
  };

  // Official ISO/IEC 18004 alignment pattern center coordinates (versions 1..40)
  const ALIGNMENT_TABLE = [
    [],
    [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54],
    [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74],
    [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90],
    [6, 28, 50, 72, 94], [6, 26, 50, 74, 98], [6, 30, 54, 78, 102],
    [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114],
    [6, 34, 62, 90, 118], [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126],
    [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138],
    [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146], [6, 30, 54, 78, 102, 126, 150],
    [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158],
    [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166],
    [6, 30, 58, 86, 114, 142, 170]
  ];

  const PAPER_SIZES_MM = {
    a4: { w: 210, h: 297, label: 'A4' },
    letter: { w: 215.9, h: 279.4, label: 'Letter' }
  };

  const DEFAULT_STATE = {
    mode: 'stamp',
    type: 'text',
    text: 'Enter Text',
    ssid: '',
    pass: '',
    wifiSec: 'WPA',
    wifiHidden: false,
    detail: 'balanced',
    img: -1,
    zoom: 100,
    bright: 100,
    x: 0,
    y: 0,
    contrast: 100,
    pop: 100,
    ink: '#1d1d2b',
    dot: 72,
    safety: 55,
    spot: false,
    sw: 46,
    sh: 46,
    sdot: 35,
    paper: '#fffaf0',
    caption: 'Scan me bestie',
    price: '25₹',
    perf: 14
  };

  const MAX_HISTORY = 60;

  /* ------------------------------------------------------------------------
     Application State
     ------------------------------------------------------------------------ */
  let state = { ...DEFAULT_STATE };
  let history = [JSON.stringify(state)];
  let histIdx = 0;
  let images = []; // [{ src, w, h, name, imgEl }]
  let sampleArtCatalog = [];
  let scanTimer = null;
  let commitTimer = null;
  let toastTimer = null;
  let renderSeq = 0;
  let showSpotGuide = false;
  let spotGuideTimer = null;
  let currentBuild = null;

  // Artwork canvas cache
  const artCache = {
    key: '',
    dataUrl: ''
  };

  /* ------------------------------------------------------------------------
     Feature Detection (Canvas ctx.filter support)
     ------------------------------------------------------------------------ */
  const SUPPORTS_CTX_FILTER = (() => {
    try {
      const c = document.createElement('canvas');
      c.width = 2;
      c.height = 2;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g || typeof g.filter !== 'string') return false;
      g.filter = 'brightness(50%)';
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 2, 2);
      const px = g.getImageData(0, 0, 1, 1).data[0];
      return px < 200;
    } catch (_) {
      return false;
    }
  })();

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const escXml = (str) =>
    String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));

  const wifiEscape = (str) => String(str).replace(/([\\;,:"])/g, '\\$1');

  function hexToRgb(hex) {
    const clean = String(hex || '#000000').replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0');
    return [
      parseInt(full.slice(0, 2), 16) || 0,
      parseInt(full.slice(2, 4), 16) || 0,
      parseInt(full.slice(4, 6), 16) || 0
    ];
  }

  function relLuminance(hex) {
    const [r, g, b] = hexToRgb(hex).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastRatio(hexA, hexB) {
    const l1 = relLuminance(hexA);
    const l2 = relLuminance(hexB);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function getPayload() {
    if (state.type === 'wifi') {
      const ssid = state.ssid.trim();
      if (!ssid) return '';
      const sec = state.wifiSec || 'WPA';
      const pass = sec === 'nopass' ? '' : state.pass;
      const hidden = state.wifiHidden ? 'H:true;' : '';
      return `WIFI:T:${sec};S:${wifiEscape(ssid)};P:${wifiEscape(pass)};${hidden};`;
    }
    return state.text.trim();
  }

  function showToast(msg, duration = 2600) {
    const el = $('#toast');
    if (!el) return;
    clearTimeout(toastTimer);
    el.textContent = msg;
    el.hidden = false;
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, duration);
  }

  function setStatus(stateKind, message) {
    const bar = $('#status-bar');
    const txt = $('#status');
    if (bar) bar.dataset.state = stateKind;
    if (txt) txt.textContent = message;
  }

  /* ------------------------------------------------------------------------
     QR Matrix Engine
     ------------------------------------------------------------------------ */
  function buildMatrix(payload, detailKey) {
    if (typeof window.qrcode !== 'function') {
      return { error: 'QR engine did not load. Check your internet connection and refresh.' };
    }
    if (!payload) {
      return { error: 'empty' };
    }

    window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
    const minVer = DETAIL_MIN_VERSION[detailKey] ?? 6;
    const tryVersions = minVer > 0 ? [minVer, 0] : [0];
    const eccLevels = ['H', 'Q', 'M', 'L'];

    for (const ecc of eccLevels) {
      for (const ver of tryVersions) {
        try {
          const qr = window.qrcode(ver, ecc);
          qr.addData(payload, 'Byte');
          qr.make();
          const n = qr.getModuleCount();
          return { qr, ecc, n, version: Math.round((n - 17) / 4) };
        } catch (_) {
          // Payload too large for this version/ECC; try next
        }
      }
    }

    return { error: 'That content is too long for a QR code. Try shortening the link or text.' };
  }

  function getFixedPatternMask(n) {
    const v = Math.round((n - 17) / 4);
    const centers = ALIGNMENT_TABLE[v - 1] || [];
    const alignPairs = [];
    for (let i = 0; i < centers.length; i++) {
      for (let j = 0; j < centers.length; j++) {
        const a = centers[i];
        const b = centers[j];
        const overlapsFinder =
          (a < 9 && b < 9) ||
          (a < 9 && b > n - 9) ||
          (a > n - 9 && b < 9);
        if (!overlapsFinder) alignPairs.push([a, b]);
      }
    }

    return (r, k) => {
      // Three 7x7 finder patterns + 1-module quiet separator (8x8 corners)
      if ((r <= 7 && k <= 7) || (r <= 7 && k >= n - 8) || (r >= n - 8 && k <= 7)) {
        return 'finder';
      }
      // Timing patterns
      if (r === 6 || k === 6) return 'fixed';
      // Format info + dark module at (n - 8, 8)
      if (r === 8 && (k <= 8 || k >= n - 8)) return 'fixed';
      if (k === 8 && (r <= 8 || r >= n - 8)) return 'fixed';
      // Version info (v >= 7)
      if (v >= 7) {
        if (r < 6 && k >= n - 11 && k <= n - 9) return 'fixed';
        if (k < 6 && r >= n - 11 && r <= n - 9) return 'fixed';
      }
      // Alignment patterns (v >= 2)
      for (let i = 0; i < alignPairs.length; i++) {
        const [a, b] = alignPairs[i];
        if (Math.abs(r - a) <= 2 && Math.abs(k - b) <= 2) return 'fixed';
      }
      return '';
    };
  }

  /* ------------------------------------------------------------------------
     Local Artwork Processing (Aspect-Preserving, Zero Distortion)
     ------------------------------------------------------------------------ */
  function processArtwork(im, s, targetPx) {
    const key = [
      s.img, s.zoom, s.bright, s.contrast, s.pop, s.x, s.y, s.paper, targetPx
    ].join('|');
    if (artCache.key === key && artCache.dataUrl) {
      return artCache.dataUrl;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetPx;
    canvas.height = targetPx;
    const ctx = canvas.getContext('2d', { willReadFrequently: !SUPPORTS_CTX_FILTER });

    // Paper background prevents edge gaps when panning at 100% zoom
    ctx.fillStyle = s.paper;
    ctx.fillRect(0, 0, targetPx, targetPx);

    // Cover scaling: never stretches or distorts portrait/landscape photos
    const baseScale = Math.max(targetPx / im.w, targetPx / im.h);
    const scale = baseScale * (s.zoom / 100);
    const drawW = im.w * scale;
    const drawH = im.h * scale;
    const drawX = (targetPx - drawW) / 2 + (s.x / 100) * targetPx;
    const drawY = (targetPx - drawH) / 2 + (s.y / 100) * targetPx;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const needsFilter = s.bright !== 100 || s.contrast !== 100 || s.pop !== 100;

    if (needsFilter && SUPPORTS_CTX_FILTER) {
      ctx.filter = `brightness(${s.bright}%) contrast(${s.contrast}%) saturate(${s.pop}%)`;
      ctx.drawImage(im.imgEl, drawX, drawY, drawW, drawH);
      ctx.filter = 'none';
    } else {
      ctx.drawImage(im.imgEl, drawX, drawY, drawW, drawH);
      if (needsFilter) {
        applyPixelAdjustments(ctx, targetPx, targetPx, s.bright / 100, s.contrast / 100, s.pop / 100);
      }
    }

    const dataUrl = canvas.toDataURL('image/png');
    artCache.key = key;
    artCache.dataUrl = dataUrl;
    return dataUrl;
  }

  function applyPixelAdjustments(ctx, w, h, bright, contrast, sat) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i] * bright;
      let g = d[i + 1] * bright;
      let b = d[i + 2] * bright;

      r = (r - 128) * contrast + 128;
      g = (g - 128) * contrast + 128;
      b = (b - 128) * contrast + 128;

      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = lum + (r - lum) * sat;
      g = lum + (g - lum) * sat;
      b = lum + (b - lum) * sat;

      d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  /* ------------------------------------------------------------------------
     Built-in Procedural Sample Artworks (100% Local Canvas)
     ------------------------------------------------------------------------ */
  function createSampleArtCatalog() {
    const specs = [
      {
        id: 'sunset',
        label: 'Sunset',
        draw(ctx, s) {
          const sky = ctx.createLinearGradient(0, 0, 0, s);
          sky.addColorStop(0, '#f9c784');
          sky.addColorStop(0.55, '#f28f6b');
          sky.addColorStop(1, '#c85a53');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, s, s);

          // Sun disc
          ctx.fillStyle = '#fff3cf';
          ctx.beginPath();
          ctx.arc(s * 0.5, s * 0.44, s * 0.19, 0, Math.PI * 2);
          ctx.fill();

          // Layered warm hills
          ctx.fillStyle = '#b44d4e';
          ctx.beginPath();
          ctx.moveTo(0, s * 0.72);
          ctx.quadraticCurveTo(s * 0.3, s * 0.54, s * 0.62, s * 0.68);
          ctx.quadraticCurveTo(s * 0.84, s * 0.76, s, s * 0.62);
          ctx.lineTo(s, s);
          ctx.lineTo(0, s);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#6c2e48';
          ctx.beginPath();
          ctx.moveTo(0, s * 0.84);
          ctx.quadraticCurveTo(s * 0.35, s * 0.66, s * 0.72, s * 0.82);
          ctx.quadraticCurveTo(s * 0.88, s * 0.88, s, s * 0.78);
          ctx.lineTo(s, s);
          ctx.lineTo(0, s);
          ctx.closePath();
          ctx.fill();
        }
      },
      {
        id: 'botanical',
        label: 'Bloom',
        draw(ctx, s) {
          ctx.fillStyle = '#f5ede0';
          ctx.fillRect(0, 0, s, s);

          // Soft blush circle
          ctx.fillStyle = '#f3d2c1';
          ctx.beginPath();
          ctx.arc(s * 0.5, s * 0.5, s * 0.36, 0, Math.PI * 2);
          ctx.fill();

          // Petals around center
          const cx = s * 0.5;
          const cy = s * 0.5;
          const colors = ['#d95d39', '#e37b56', '#3d7068', '#528c80'];
          for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI) / 4;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(ang);
            ctx.fillStyle = colors[i % colors.length];
            ctx.beginPath();
            ctx.ellipse(0, -s * 0.2, s * 0.085, s * 0.17, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = '#f6bd60';
          ctx.beginPath();
          ctx.arc(cx, cy, s * 0.11, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      {
        id: 'wave',
        label: 'Wave',
        draw(ctx, s) {
          const g = ctx.createLinearGradient(0, 0, s, s);
          g.addColorStop(0, '#cfe8ef');
          g.addColorStop(1, '#79b4c9');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, s, s);

          ctx.fillStyle = '#fff5d6';
          ctx.beginPath();
          ctx.arc(s * 0.72, s * 0.28, s * 0.14, 0, Math.PI * 2);
          ctx.fill();

          const layers = [
            { y: 0.54, col: '#2f6f8f', amp: 0.09 },
            { y: 0.67, col: '#1f4e6d', amp: 0.08 },
            { y: 0.80, col: '#13314a', amp: 0.07 }
          ];
          layers.forEach((l, idx) => {
            ctx.fillStyle = l.col;
            ctx.beginPath();
            ctx.moveTo(0, s);
            for (let x = 0; x <= s; x += 8) {
              const t = (x / s) * Math.PI * 2.2 + idx * 1.4;
              const y = s * l.y + Math.sin(t) * s * l.amp;
              ctx.lineTo(x, y);
            }
            ctx.lineTo(s, s);
            ctx.closePath();
            ctx.fill();
          });
        }
      },
      {
        id: 'retro',
        label: 'Retro',
        draw(ctx, s) {
          ctx.fillStyle = '#f8f0dc';
          ctx.fillRect(0, 0, s, s);
          const stripes = ['#e05a47', '#f09d51', '#f3c969', '#4f9d69', '#3b6ea5'];
          const band = s / 10;
          stripes.forEach((col, i) => {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(s * 0.5, s * 0.64, s * 0.48 - i * band * 0.72, Math.PI, 0);
            ctx.lineTo(s * 0.5 + s * 0.48 - i * band * 0.72, s);
            ctx.lineTo(s * 0.5 - (s * 0.48 - i * band * 0.72), s);
            ctx.closePath();
            ctx.fill();
          });
        }
      }
    ];

    return specs.map((spec) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      spec.draw(c.getContext('2d'), 512);
      const src = c.toDataURL('image/png');
      const imgEl = new Image();
      imgEl.src = src;
      return { id: spec.id, label: spec.label, src, w: 512, h: 512, imgEl };
    });
  }

  /* ------------------------------------------------------------------------
     SVG & Postage Stamp Builder
     ------------------------------------------------------------------------ */
  function renderFinderSvg(ox, oy, ink, paper, rounded) {
    if (!rounded) {
      return (
        `<rect x="${ox}" y="${oy}" width="7" height="7" fill="${ink}"/>` +
        `<rect x="${ox + 1}" y="${oy + 1}" width="5" height="5" fill="${paper}"/>` +
        `<rect x="${ox + 2}" y="${oy + 2}" width="3" height="3" fill="${ink}"/>`
      );
    }
    return (
      `<rect x="${ox}" y="${oy}" width="7" height="7" rx="1.45" fill="${ink}"/>` +
      `<rect x="${ox + 1}" y="${oy + 1}" width="5" height="5" rx="0.95" fill="${paper}"/>` +
      `<rect x="${ox + 2}" y="${oy + 2}" width="3" height="3" rx="0.7" fill="${ink}"/>`
    );
  }

  function buildGraphic(s, opts = {}) {
    const payload = getPayload();
    const res = buildMatrix(payload, s.detail);
    if (res.error) return res;

    const { qr, ecc, n, version } = res;
    const Q_PAD = 4;
    const Q = n + Q_PAD * 2;
    const isStamp = s.mode === 'stamp';
    const isLink = s.mode === 'link';
    const hasArt = (s.mode === 'art' || isStamp) && s.img >= 0 && images[s.img];
    const ink = s.ink;
    const paper = s.paper;
    const fixedType = getFixedPatternMask(n);

    const artPx = opts.exportHiRes ? 1024 : 560;
    const parts = [];

    // Quiet-zone background
    parts.push(`<rect width="${Q}" height="${Q}" fill="${paper}"/>`);

    // Artwork layer (clipped strictly to n x n QR area)
    if (hasArt) {
      const im = images[s.img];
      const processedUrl = processArtwork(im, s, artPx);
      const clipId = 'qr-art-clip';
      parts.push(
        `<defs><clipPath id="${clipId}"><rect x="${Q_PAD}" y="${Q_PAD}" width="${n}" height="${n}" rx="0.6"/></clipPath></defs>` +
        `<image href="${processedUrl}" x="${Q_PAD}" y="${Q_PAD}" width="${n}" height="${n}" clip-path="url(#${clipId})" preserveAspectRatio="none"/>`
      );
    }

    // Crisp separator backing boxes for all three 7x7 finder patterns (essential over artwork)
    if (hasArt) {
      parts.push(`<rect x="${Q_PAD - 0.5}" y="${Q_PAD - 0.5}" width="8.5" height="8.5" rx="1.2" fill="${paper}"/>`);
      parts.push(`<rect x="${Q_PAD + n - 8}" y="${Q_PAD - 0.5}" width="8.5" height="8.5" rx="1.2" fill="${paper}"/>`);
      parts.push(`<rect x="${Q_PAD - 0.5}" y="${Q_PAD + n - 8}" width="8.5" height="8.5" rx="1.2" fill="${paper}"/>`);
    }

    // Draw the three finder markers cleanly
    const roundedFinders = !isLink;
    parts.push(renderFinderSvg(Q_PAD, Q_PAD, ink, paper, roundedFinders));
    parts.push(renderFinderSvg(Q_PAD + n - 7, Q_PAD, ink, paper, roundedFinders));
    parts.push(renderFinderSvg(Q_PAD, Q_PAD + n - 7, ink, paper, roundedFinders));

    // Draw remaining functional modules & data modules
    const safetyRatio = clamp(s.safety, 0, 100) / 100;
    const baseDotFrac = clamp(s.dot, 35, 100) / 100;
    const spotDotFrac = clamp(s.sdot, 0, 100) / 100;
    const halfN = n / 2;
    const spotRx = Math.max(0.01, (n * s.sw) / 200);
    const spotRy = Math.max(0.01, (n * s.sh) / 200);

    for (let r = 0; r < n; r++) {
      for (let k = 0; k < n; k++) {
        const fType = fixedType(r, k);
        if (fType === 'finder') continue;

        const isDark = qr.isDark(r, k);
        const x = k + Q_PAD;
        const y = r + Q_PAD;

        // Functional patterns (timing, alignment, format/version info)
        if (fType === 'fixed') {
          if (hasArt) {
            // Solid contrast modules for tracking & format decoding reliability
            if (isLink) {
              parts.push(`<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${isDark ? ink : paper}"/>`);
            } else {
              const rad = clamp(0.36 + safetyRatio * 0.12, 0.36, 0.48);
              parts.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="${rad.toFixed(3)}" fill="${isDark ? ink : paper}"/>`);
            }
          } else if (isDark) {
            if (isLink) {
              parts.push(`<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${ink}"/>`);
            } else {
              const rad = clamp(Math.max(baseDotFrac, 0.52 + safetyRatio * 0.25) / 2, 0.26, 0.49);
              parts.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="${rad.toFixed(3)}" fill="${ink}"/>`);
            }
          }
          continue;
        }

        // Data modules
        if (isLink) {
          if (isDark) {
            parts.push(`<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${ink}"/>`);
          }
          continue;
        }

        const inSpot =
          s.spot &&
          Math.pow((k + 0.5 - halfN) / spotRx, 2) + Math.pow((r + 0.5 - halfN) / spotRy, 2) < 1;

        if (!hasArt) {
          // Dots mode (or Stamp without art): draw dark dots on paper background
          if (!isDark) continue;
          let diam = inSpot ? spotDotFrac : baseDotFrac;
          if (!inSpot) {
            diam = Math.max(diam, 0.42 + safetyRatio * 0.38);
          }
          if (diam <= 0.02) continue;
          const rad = clamp(diam / 2, 0.04, 0.5);
          parts.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="${rad.toFixed(3)}" fill="${ink}"/>`);
        } else {
          // Art / Stamp-with-Art mode: draw both dark (ink) and light (paper) dots over photo
          let diam;
          if (inSpot) {
            diam = spotDotFrac;
            if (diam > 0 && safetyRatio > 0.78) {
              diam = Math.max(diam, (safetyRatio - 0.78) * 1.4);
            }
          } else {
            const minSafe = 0.26 + safetyRatio * 0.52;
            diam = Math.max(baseDotFrac * 0.78, minSafe);
          }
          if (diam <= 0.02) continue;
          const col = isDark ? ink : paper;
          const rad = clamp(diam / 2, 0.04, 0.48);

          // At very high safety (> 75%) outside spotlight, slightly square-round modules boost phone lock-on
          if (!inSpot && safetyRatio > 0.75) {
            const side = clamp(diam, 0.55, 0.88);
            const off = (1 - side) / 2;
            const corner = side * (0.48 - (safetyRatio - 0.75) * 0.9);
            parts.push(
              `<rect x="${(x + off).toFixed(3)}" y="${(y + off).toFixed(3)}" width="${side.toFixed(3)}" height="${side.toFixed(3)}" rx="${Math.max(0.12, corner).toFixed(3)}" fill="${col}"/>`
            );
          } else {
            parts.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="${rad.toFixed(3)}" fill="${col}"/>`);
          }
        }
      }
    }

    // Optional transient spotlight boundary preview while dragging spotlight sliders
    if (opts.includeSpotGuide && s.spot && !isLink) {
      parts.push(
        `<ellipse cx="${Q_PAD + halfN}" cy="${Q_PAD + halfN}" rx="${spotRx.toFixed(2)}" ry="${spotRy.toFixed(2)}" fill="none" stroke="#d94e3b" stroke-width="${(n * 0.012).toFixed(2)}" stroke-dasharray="${(n * 0.03).toFixed(2)} ${(n * 0.02).toFixed(2)}" opacity="0.85"/>`
      );
    }

    const qrBody = parts.join('');
    const pxPerUnit = opts.exportHiRes ? 34 : 20;

    if (!isStamp) {
      const svg = wrapSvg(Q, Q, qrBody, pxPerUnit);
      return { qr, ecc, n, version, w: Q, h: Q, svg };
    }

    // Postage Stamp Frame Geometry
    const padX = Math.max(4.4, Q * 0.105);
    const padTop = Math.max(4.4, Q * 0.105);
    const padBot = Math.max(9.6, Q * 0.215);
    const W = +(Q + padX * 2).toFixed(2);
    const H = +(Q + padTop + padBot).toFixed(2);

    // Symmetrical scalloped perforation notches (corners preserved cleanly)
    let holeCircles = '';
    if (s.perf > 0) {
      const r = (s.perf / 24) * (W * 0.024);
      const targetPitch = Math.max(r * 3.05, W / 18);
      const nx = Math.max(6, Math.round(W / targetPitch));
      const ny = Math.max(7, Math.round(H / targetPitch));
      const pitchX = W / nx;
      const pitchY = H / ny;

      for (let i = 0; i < nx; i++) {
        const cx = ((i + 0.5) * pitchX).toFixed(2);
        holeCircles += `<circle cx="${cx}" cy="0" r="${r.toFixed(2)}"/>`;
        holeCircles += `<circle cx="${cx}" cy="${H}" r="${r.toFixed(2)}"/>`;
      }
      for (let j = 0; j < ny; j++) {
        const cy = ((j + 0.5) * pitchY).toFixed(2);
        holeCircles += `<circle cx="0" cy="${cy}" r="${r.toFixed(2)}"/>`;
        holeCircles += `<circle cx="${W}" cy="${cy}" r="${r.toFixed(2)}"/>`;
      }
    }

    const frameInset = Math.max(2.3, padX * 0.56);
    const strokeW = Math.max(0.24, W * 0.0046);
    const captionRaw = (s.caption || '').trim().slice(0, 40);
    const priceRaw = (s.price || '').trim().slice(0, 10);

    const textY = +(Q + padTop + padBot * 0.56).toFixed(2);
    const innerLeft = +(frameInset + 1.4).toFixed(2);
    const innerRight = +(W - frameInset - 1.4).toFixed(2);
    const innerSpan = innerRight - innerLeft;

    const priceSize = +(Math.min(padBot * 0.37, 3.8)).toFixed(2);
    const priceWidthEst = priceRaw ? priceRaw.length * priceSize * 0.65 + 2.2 : 0;
    const capAvail = Math.max(8, innerSpan - priceWidthEst);
    const capSize = +(Math.min(padBot * 0.4, capAvail / Math.max(1, captionRaw.length * 0.56))).toFixed(2);

    const fontSerif = `font-family="Fraunces, Georgia, 'Times New Roman', serif"`;
    const fontMono = `font-family="'JetBrains Mono', Georgia, serif"`;

    let textMarkup = '';
    if (captionRaw && priceRaw) {
      textMarkup =
        `<text x="${innerLeft}" y="${textY}" text-anchor="start" dominant-baseline="central" font-size="${capSize}" font-weight="600" fill="${ink}" ${fontSerif}>${escXml(captionRaw)}</text>` +
        `<text x="${innerRight}" y="${textY}" text-anchor="end" dominant-baseline="central" font-size="${priceSize}" font-weight="700" fill="${ink}" opacity="0.88" ${fontMono}>${escXml(priceRaw)}</text>`;
    } else if (captionRaw) {
      textMarkup =
        `<text x="${(W / 2).toFixed(2)}" y="${textY}" text-anchor="middle" dominant-baseline="central" font-size="${capSize}" font-weight="600" fill="${ink}" ${fontSerif}>${escXml(captionRaw)}</text>`;
    } else if (priceRaw) {
      textMarkup =
        `<text x="${innerRight}" y="${textY}" text-anchor="end" dominant-baseline="central" font-size="${priceSize}" font-weight="700" fill="${ink}" opacity="0.88" ${fontMono}>${escXml(priceRaw)}</text>`;
    }

    const maskAttr = holeCircles ? ` mask="url(#stamp-perf)"` : '';
    const maskDef = holeCircles
      ? `<defs><mask id="stamp-perf"><rect width="${W}" height="${H}" fill="#fff"/>${holeCircles}</mask></defs>`
      : '';

    const stampBody =
      `${maskDef}` +
      `<g${maskAttr}>` +
      `<rect width="${W}" height="${H}" fill="${paper}"/>` +
      `<rect x="${frameInset.toFixed(2)}" y="${frameInset.toFixed(2)}" width="${(W - frameInset * 2).toFixed(2)}" height="${(H - frameInset * 2).toFixed(2)}" rx="0.8" fill="none" stroke="${ink}" stroke-opacity="0.32" stroke-width="${strokeW.toFixed(2)}"/>` +
      `<g transform="translate(${padX.toFixed(2)} ${padTop.toFixed(2)})">${qrBody}</g>` +
      `${textMarkup}` +
      `</g>`;

    const svg = wrapSvg(W, H, stampBody, pxPerUnit);
    return { qr, ecc, n, version, w: W, h: H, svg };
  }

  function wrapSvg(w, h, body, pxPerUnit = 20) {
    const outW = Math.round(w * pxPerUnit);
    const outH = Math.round(h * pxPerUnit);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${outW}" height="${outH}">${body}</svg>`;
  }

  function rasterizeSvg(buildObj, targetWidthPx, bgColor = null) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const w = targetWidthPx || Math.round(buildObj.w * 28);
        const h = Math.round((w * buildObj.h) / buildObj.w);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (bgColor) {
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas);
      };
      img.onerror = () => reject(new Error('Could not rasterize SVG preview.'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(buildObj.svg);
    });
  }

  /* ------------------------------------------------------------------------
     Live Preview & Real-Time Scan Validation
     ------------------------------------------------------------------------ */
  function renderPreview() {
    const seq = ++renderSeq;
    clearTimeout(scanTimer);

    const previewEl = $('#preview');
    const emptyEl = $('#preview-empty');
    const exportBtns = ['png', 'svg', 'copy', 'print'].map((id) => $('#' + id));

    const built = buildGraphic(state, { includeSpotGuide: showSpotGuide, exportHiRes: false });

    if (!built || built.error) {
      currentBuild = null;
      previewEl.innerHTML = '';
      emptyEl.hidden = false;
      exportBtns.forEach((b) => { if (b) b.disabled = true; });
      if (built && built.error === 'empty') {
        setStatus('idle', state.type === 'wifi'
          ? 'Enter your Wi-Fi network name (SSID) to generate a QR stamp.'
          : 'Enter a website URL, social link, or message to generate your QR.');
      } else {
        setStatus('err', built ? built.error : 'Could not build QR code.');
      }
      return;
    }

    currentBuild = built;
    emptyEl.hidden = true;
    previewEl.innerHTML = built.svg;
    exportBtns.forEach((b) => { if (b) b.disabled = false; });

    const ratio = contrastRatio(state.ink, state.paper);
    const lowContrast = ratio < 2.8;
    const gridLabel = `${built.n} × ${built.n} (ECC ${built.ecc})`;

    setStatus('checking', `${gridLabel} · Checking scan…`);

    scanTimer = setTimeout(async () => {
      if (seq !== renderSeq) return;
      if (typeof window.jsQR !== 'function') {
        setStatus(lowContrast ? 'warn' : 'ok',
          lowContrast
            ? `${gridLabel} · Low ink/paper contrast (${ratio.toFixed(1)}:1). Test with your phone.`
            : `${gridLabel} · Ready (live scanner unavailable offline — test with your phone).`
        );
        return;
      }

      try {
        // Render clean scan copy without dashed spotlight guide
        const cleanBuilt = showSpotGuide
          ? buildGraphic(state, { includeSpotGuide: false, exportHiRes: false })
          : built;
        const canvas = await rasterizeSvg(cleanBuilt, 640, '#ffffff');
        if (seq !== renderSeq) return;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = window.jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: 'dontInvert'
        });

        const expected = getPayload();
        const decodedText = decoded
          ? new TextDecoder().decode(new Uint8Array(decoded.binaryData))
          : '';

        if (decoded && decodedText === expected) {
          if (lowContrast) {
            setStatus('warn', `${gridLabel} · Scan passed, but ink/paper contrast is low (${ratio.toFixed(1)}:1).`);
          } else {
            setStatus('ok', `${gridLabel} · Scan check passed ✓`);
          }
        } else {
          const hint = lowContrast
            ? 'Darken ink or lighten paper colour.'
            : state.spot && state.sdot < 20
              ? 'Reduce spotlight size or raise dots inside spotlight.'
              : 'Raise Scan safety or adjust image contrast.';
          setStatus('warn', `${gridLabel} · Scan check failed. ${hint}`);
        }
      } catch (_) {
        if (seq === renderSeq) {
          setStatus('warn', `${gridLabel} · Could not run scan check. Test with your phone.`);
        }
      }
    }, 220);
  }

  /* ------------------------------------------------------------------------
     State Sync & Undo/Redo History
     ------------------------------------------------------------------------ */
  function formatOutput(key, val) {
    if (key === 'perf') return String(val);
    if (key === 'x' || key === 'y') return (val > 0 ? `+${val}%` : `${val}%`);
    return `${val}%`;
  }

  function syncUI() {
    // Sync all data-k controls
    $$('[data-k]').forEach((el) => {
      const k = el.dataset.k;
      const v = state[k];
      if (el.type === 'checkbox') {
        el.checked = Boolean(v);
      } else if (String(el.value) !== String(v)) {
        el.value = v;
      }
      const out = $(`output[data-out="${k}"]`);
      if (out) out.textContent = formatOutput(k, v);
    });

    // Mode buttons
    $$('#modes .mode-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.m === state.mode));
    });

    // Content type segmented toggle
    $$('.seg-btn[data-type]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.type === state.type));
    });
    $('#text-fields').hidden = state.type !== 'text';
    $('#wifi-fields').hidden = state.type !== 'wifi';
    $('#wifi-pass-wrap').hidden = state.wifiSec === 'nopass';
    $('#char-count').textContent = `${state.text.trim().length} chars`;

    // Artwork UI
    const hasImg = state.img >= 0 && Boolean(images[state.img]);
    $('#dropzone-empty').hidden = hasImg;
    $('#dropzone-filled').hidden = !hasImg;
    $('#art-sliders').classList.toggle('is-dimmed', !hasImg);
    const photoModified =
      state.zoom !== 100 || state.bright !== 100 || state.contrast !== 100 ||
      state.pop !== 100 || state.x !== 0 || state.y !== 0;
    $('#art-reset-row').hidden = !(hasImg && photoModified);

    if (hasImg) {
      const im = images[state.img];
      $('#art-thumb').src = im.src;
      $('#art-name').textContent = im.name || 'Uploaded picture';
      $('#art-dims').textContent = `${im.w} × ${im.h} px`;
    }

    // Swatch states & Hex readouts
    $('#ink-hex').textContent = state.ink.toUpperCase();
    $('#paper-hex').textContent = state.paper.toUpperCase();
    $$('#ink-swatches .swatch').forEach((sw) => {
      sw.setAttribute('aria-pressed', String(sw.dataset.hex.toLowerCase() === state.ink.toLowerCase()));
    });
    $$('#paper-swatches .swatch').forEach((sw) => {
      sw.setAttribute('aria-pressed', String(sw.dataset.hex.toLowerCase() === state.paper.toLowerCase()));
    });

    // Spotlight sub-panel
    $('#spotlight-controls').hidden = !state.spot;

    // Undo / Redo buttons
    $('#undo').disabled = histIdx <= 0;
    $('#redo').disabled = histIdx >= history.length - 1;

    renderPreview();
  }

  function commitHistory() {
    clearTimeout(commitTimer);
    const snap = JSON.stringify(state);
    if (snap === history[histIdx]) {
      syncUI();
      return;
    }
    history = history.slice(0, histIdx + 1);
    history.push(snap);
    if (history.length > MAX_HISTORY) {
      history.shift();
    } else {
      histIdx++;
    }
    syncUI();
  }

  function scheduleTextCommit() {
    clearTimeout(commitTimer);
    commitTimer = setTimeout(() => {
      const snap = JSON.stringify(state);
      if (snap !== history[histIdx]) {
        history = history.slice(0, histIdx + 1);
        history.push(snap);
        if (history.length > MAX_HISTORY) history.shift();
        else histIdx++;
        $('#undo').disabled = histIdx <= 0;
        $('#redo').disabled = histIdx >= history.length - 1;
      }
    }, 450);
  }

  function stepHistory(delta) {
    const next = histIdx + delta;
    if (next < 0 || next >= history.length) return;
    histIdx = next;
    state = JSON.parse(history[histIdx]);
    // Guard against stale image index if reset occurred
    if (state.img >= images.length) state.img = -1;
    syncUI();
  }

  /* ------------------------------------------------------------------------
     Image Loading (Upload / Drag-Drop / Clipboard Paste / Sample Art)
     ------------------------------------------------------------------------ */
  function loadImageFile(file) {
    if (!file) return;
    const validType = /^image\/(png|jpeg|jpg|webp)$/i.test(file.type) ||
      /\.(png|jpe?g|webp)$/i.test(file.name || '');
    if (!validType) {
      setStatus('err', 'Unsupported image format. Please use PNG, JPG, or WebP.');
      showToast('Please use PNG, JPG, or WebP');
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);

      const src = c.toDataURL('image/png');
      const cachedEl = new Image();
      cachedEl.onload = () => {
        const idx = images.push({
          src,
          w,
          h,
          name: file.name || 'Pasted picture',
          imgEl: cachedEl
        }) - 1;
        state.img = idx;
        state.zoom = 100;
        state.x = 0;
        state.y = 0;
        if (state.mode === 'link' || state.mode === 'dots') {
          state.mode = 'art';
        }
        artCache.key = '';
        commitHistory();
        showToast('Picture loaded locally!');
      };
      cachedEl.src = src;
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus('err', 'That picture could not be decoded. Try another image.');
    };
    img.src = url;
  }

  function applySampleArt(sample) {
    const finish = () => {
      const idx = images.push({
        src: sample.src,
        w: sample.w,
        h: sample.h,
        name: `${sample.label} (sample art)`,
        imgEl: sample.imgEl
      }) - 1;
      state.img = idx;
      state.zoom = 100;
      state.x = 0;
      state.y = 0;
      state.bright = 100;
      state.contrast = 100;
      state.pop = 100;
      if (state.mode === 'link' || state.mode === 'dots') {
        state.mode = 'stamp';
      }
      artCache.key = '';
      commitHistory();
      showToast(`Loaded "${sample.label}" sample art`);
    };
    if (sample.imgEl.complete && sample.imgEl.naturalWidth > 0) {
      finish();
    } else {
      sample.imgEl.addEventListener('load', finish, { once: true });
    }
  }

  /* ------------------------------------------------------------------------
     Exports: PNG, SVG, Copy to Clipboard
     ------------------------------------------------------------------------ */
  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function buildPngBlob(targetPx = 1800, bgColor = null) {
    const built = buildGraphic(state, { includeSpotGuide: false, exportHiRes: true });
    if (!built || built.error) throw new Error(built?.error || 'Cannot export empty QR');
    const canvas = await rasterizeSvg(built, targetPx, bgColor);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG export failed.'));
      }, 'image/png');
    });
  }

  async function exportPng() {
    try {
      const blob = await buildPngBlob(1800, null);
      triggerDownload(blob, `qr-${state.mode}.png`);
      showToast('Saved high-res PNG!');
    } catch (err) {
      setStatus('err', err.message || 'Could not export PNG.');
    }
  }

  function exportSvg() {
    const built = buildGraphic(state, { includeSpotGuide: false, exportHiRes: true });
    if (!built || built.error) {
      setStatus('err', built?.error || 'Could not export SVG.');
      return;
    }
    const xmlSvg = `<?xml version="1.0" encoding="UTF-8"?>\n${built.svg}`;
    const blob = new Blob([xmlSvg], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `qr-${state.mode}.svg`);
    showToast('Saved SVG vector!');
  }

  async function copyImage() {
    if (!navigator.clipboard || typeof window.ClipboardItem === 'undefined') {
      showToast('Clipboard image copy is unavailable in this browser — use Save PNG.');
      setStatus('warn', 'Clipboard image copy requires HTTPS and a supported browser. Use Save PNG instead.');
      return;
    }
    try {
      // Pass a Promise inside ClipboardItem (works on Safari & modern Chrome/Edge)
      const item = new window.ClipboardItem({
        'image/png': buildPngBlob(1400, null)
      });
      await navigator.clipboard.write([item]);
      showToast('Copied PNG to clipboard!');
    } catch (_) {
      try {
        // Fallback: resolve blob first for older Chromium implementations
        const blob = await buildPngBlob(1400, null);
        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
        showToast('Copied PNG to clipboard!');
      } catch (err2) {
        showToast('Copy blocked by browser — use Save PNG instead.');
        setStatus('warn', 'Clipboard write was blocked or unsupported here. Use Save PNG instead.');
      }
    }
  }

  /* ------------------------------------------------------------------------
     Print Sheet Layout Engine & PDF Generator (jsPDF + Pure-JS Fallback)
     ------------------------------------------------------------------------ */
  function computeSheetLayout(layoutVal, paperKey, stampWmm, aspectHOverW, withCuts) {
    const paper = PAPER_SIZES_MM[paperKey] || PAPER_SIZES_MM.a4;
    const W = paper.w;
    const H = paper.h;
    const w = Number(stampWmm);

    if (!Number.isFinite(w) || w < 25 || w > 190) {
      return { ok: false, error: 'Stamp width must be between 25 mm and 190 mm.' };
    }

    const h = w * aspectHOverW;
    const margin = 10;
    const gap = withCuts ? 8 : 6;

    const maxCols = Math.floor((W - 2 * margin + gap) / (w + gap));
    const maxRows = Math.floor((H - 2 * margin + gap) / (h + gap));

    if (maxCols < 1 || maxRows < 1) {
      return { ok: false, error: 'That stamp width is too large to fit on the selected paper.' };
    }

    const want = Number(layoutVal);
    let cols;
    let rows;
    let total;

    if (want === 0) {
      cols = maxCols;
      rows = maxRows;
      total = cols * rows;
    } else {
      // Explicit balanced grid pairings so stamps never overlap
      const preferredPairs = {
        1: [[1, 1]],
        2: [[2, 1], [1, 2]],
        4: [[2, 2], [1, 4]],
        6: [[2, 3], [3, 2]],
        9: [[3, 3]],
        12: [[3, 4], [4, 3]],
        16: [[4, 4]]
      };
      const candidates = preferredPairs[want] || [[Math.min(maxCols, Math.ceil(Math.sqrt(want))), Math.ceil(want / Math.min(maxCols, Math.ceil(Math.sqrt(want))))]];
      const fit = candidates.find(([c, r]) => c <= maxCols && r <= maxRows);
      if (!fit) {
        return {
          ok: false,
          error: `${want} stamps at ${w} mm wide will not fit on ${paper.label}. Maximum fit is ${maxCols * maxRows} stamps — reduce width or choose fewer stamps.`
        };
      }
      [cols, rows] = fit;
      total = want;
    }

    const gridW = cols * w + (cols - 1) * gap;
    const gridH = rows * h + (rows - 1) * gap;
    const x0 = (W - gridW) / 2;
    const y0 = (H - gridH) / 2;

    const items = [];
    for (let i = 0; i < total; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      items.push({
        x: x0 + col * (w + gap),
        y: y0 + row * (h + gap),
        w,
        h
      });
    }

    return { ok: true, paper, W, H, w, h, cols, rows, total, items };
  }

  function updateSheetPreview() {
    if (!currentBuild) return;
    const aspect = currentBuild.h / currentBuild.w;
    const layout = computeSheetLayout(
      $('#layout').value,
      $('#size').value,
      $('#mm').value,
      aspect,
      $('#cuts').checked
    );

    const errEl = $('#err');
    const summaryEl = $('#sheet-summary');
    const previewEl = $('#sheet-preview');
    const pdfBtn = $('#pdf');

    if (!layout.ok) {
      errEl.textContent = layout.error;
      errEl.hidden = false;
      pdfBtn.disabled = true;
      summaryEl.textContent = 'Adjust width or layout to fit page';
      previewEl.innerHTML = '';
      return;
    }

    errEl.hidden = true;
    pdfBtn.disabled = false;
    summaryEl.textContent = `${layout.total} stamp${layout.total > 1 ? 's' : ''} (${layout.cols} × ${layout.rows}) · ${layout.w.toFixed(0)} × ${layout.h.toFixed(1)} mm on ${layout.paper.label}`;

    const cuts = $('#cuts').checked;
    let rects = '';
    layout.items.forEach((it) => {
      rects += `<rect x="${it.x.toFixed(2)}" y="${it.y.toFixed(2)}" width="${it.w.toFixed(2)}" height="${it.h.toFixed(2)}" rx="1.2" fill="${escXml(state.paper)}" stroke="${escXml(state.ink)}" stroke-width="0.9"/>`;
      if (cuts) {
        const off = 1.2;
        const len = 3.5;
        const corners = [
          [it.x, it.y, -1, -1],
          [it.x + it.w, it.y, 1, -1],
          [it.x, it.y + it.h, -1, 1],
          [it.x + it.w, it.y + it.h, 1, 1]
        ];
        corners.forEach(([cx, cy, dx, dy]) => {
          rects += `<line x1="${(cx + dx * off).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(cx + dx * (off + len)).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="#888" stroke-width="0.6"/>`;
          rects += `<line x1="${cx.toFixed(2)}" y1="${(cy + dy * off).toFixed(2)}" x2="${cx.toFixed(2)}" y2="${(cy + dy * (off + len)).toFixed(2)}" stroke="#888" stroke-width="0.6"/>`;
        });
      }
    });

    previewEl.innerHTML =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.W} ${layout.H}">` +
      `<rect width="${layout.W}" height="${layout.H}" rx="4" fill="#ffffff" stroke="#d3cab9" stroke-width="1.5"/>` +
      `${rects}</svg>`;
  }

  // Minimal pure-JS PDF 1.4 fallback with embedded JPEG image + vector cut marks
  function buildFallbackPdf(layout, jpegDataUrl, imgPxW, imgPxH, withCuts) {
    const mmToPt = (mm) => mm * (72 / 25.4);
    const b64 = jpegDataUrl.split(',')[1];
    const binStr = atob(b64);
    const jpegBytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) jpegBytes[i] = binStr.charCodeAt(i);

    const pageW = mmToPt(layout.W);
    const pageH = mmToPt(layout.H);

    const cmds = [];
    layout.items.forEach((it) => {
      const x = mmToPt(it.x);
      const w = mmToPt(it.w);
      const h = mmToPt(it.h);
      const y = pageH - mmToPt(it.y) - h;
      cmds.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`);

      if (withCuts) {
        const off = mmToPt(1.0);
        const len = mmToPt(3.5);
        cmds.push('0.55 0.55 0.55 RG 0.55 w');
        const corners = [
          [x, y + h, -1, 1],
          [x + w, y + h, 1, 1],
          [x, y, -1, -1],
          [x + w, y, 1, -1]
        ];
        corners.forEach(([cx, cy, dx, dy]) => {
          cmds.push(`${(cx + dx * off).toFixed(2)} ${cy.toFixed(2)} m ${(cx + dx * (off + len)).toFixed(2)} ${cy.toFixed(2)} l S`);
          cmds.push(`${cx.toFixed(2)} ${(cy + dy * off).toFixed(2)} m ${cx.toFixed(2)} ${(cy + dy * (off + len)).toFixed(2)} l S`);
        });
      }
    });

    const contentStr = cmds.join('\n');
    const enc = new TextEncoder();
    const chunks = [];
    const offsets = [0];
    let bytePos = 0;

    const pushBytes = (u8) => { chunks.push(u8); bytePos += u8.length; };
    const pushStr = (s) => pushBytes(enc.encode(s));

    pushStr('%PDF-1.4\n');
    pushBytes(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

    const startObj = (num) => {
      offsets[num] = bytePos;
      pushStr(`${num} 0 obj\n`);
    };

    startObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    startObj(2);
    pushStr('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    startObj(3);
    pushStr(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);

    startObj(4);
    pushStr(`<< /Type /XObject /Subtype /Image /Width ${imgPxW} /Height ${imgPxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);
    pushBytes(jpegBytes);
    pushStr('\nendstream\nendobj\n');

    const contentBytes = enc.encode(contentStr);
    startObj(5);
    pushStr(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('\nendstream\nendobj\n');

    const xrefPos = bytePos;
    pushStr('xref\n0 6\n0000000000 65535 f \n');
    for (let i = 1; i <= 5; i++) {
      pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

    return new Blob(chunks, { type: 'application/pdf' });
  }

  async function generatePdfSheet() {
    const errEl = $('#err');
    const built = buildGraphic(state, { includeSpotGuide: false, exportHiRes: true });
    if (!built || built.error) {
      errEl.textContent = built?.error || 'Generate a valid QR code first.';
      errEl.hidden = false;
      return;
    }

    const paperKey = $('#size').value;
    const withCuts = $('#cuts').checked;
    const layout = computeSheetLayout(
      $('#layout').value,
      paperKey,
      $('#mm').value,
      built.h / built.w,
      withCuts
    );

    if (!layout.ok) {
      errEl.textContent = layout.error;
      errEl.hidden = false;
      return;
    }

    const pdfBtn = $('#pdf');
    pdfBtn.disabled = true;
    pdfBtn.textContent = 'Building PDF…';

    try {
      // 300 DPI equivalent target width, clamped nicely for crisp print quality
      const targetPx = clamp(Math.round((layout.w / 25.4) * 320), 900, 1800);
      const canvas = await rasterizeSvg(built, targetPx, '#ffffff');

      if (window.jspdf && typeof window.jspdf.jsPDF === 'function') {
        const pdf = new window.jspdf.jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: paperKey
        });
        const pngData = canvas.toDataURL('image/png');

        layout.items.forEach((it) => {
          pdf.addImage(pngData, 'PNG', it.x, it.y, it.w, it.h, 'stamp-art', 'FAST');
          if (withCuts) {
            pdf.setDrawColor(135, 135, 135);
            pdf.setLineWidth(0.2);
            const off = 1.0;
            const len = 3.5;
            const corners = [
              [it.x, it.y, -1, -1],
              [it.x + it.w, it.y, 1, -1],
              [it.x, it.y + it.h, -1, 1],
              [it.x + it.w, it.y + it.h, 1, 1]
            ];
            corners.forEach(([cx, cy, dx, dy]) => {
              pdf.line(cx + dx * off, cy, cx + dx * (off + len), cy);
              pdf.line(cx, cy + dy * off, cx, cy + dy * (off + len));
            });
          }
        });

        pdf.save(`qr-stamp-sheet-${paperKey}.pdf`);
      } else {
        // Offline / CDN fallback PDF writer
        const jpegData = canvas.toDataURL('image/jpeg', 0.94);
        const blob = buildFallbackPdf(layout, jpegData, canvas.width, canvas.height, withCuts);
        triggerDownload(blob, `qr-stamp-sheet-${paperKey}.pdf`);
      }

      $('#sheet').close();
      showToast(`Saved ${layout.total}-stamp ${layout.paper.label} PDF sheet!`);
    } catch (err) {
      errEl.textContent = err.message || 'Could not generate PDF sheet.';
      errEl.hidden = false;
    } finally {
      pdfBtn.disabled = false;
      pdfBtn.textContent = 'Save PDF';
    }
  }

  /* ------------------------------------------------------------------------
     Surprise Me Generator
     ------------------------------------------------------------------------ */
  function surpriseMe() {
    const palettes = [
      { ink: '#1d1d2b', paper: '#fffaf0' },
      { ink: '#14325c', paper: '#eaf5ff' },
      { ink: '#6b1d2f', paper: '#fdecf0' },
      { ink: '#164a37', paper: '#ecf9ee' },
      { ink: '#4a235a', paper: '#f4eeff' },
      { ink: '#8c3b1a', paper: '#f7e8d0' },
      { ink: '#0f4c5c', paper: '#fff4d2' },
      { ink: '#2b193d', paper: '#ffffff' }
    ];

    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const randInt = (lo, hi) => Math.floor(lo + Math.random() * (hi - lo + 1));

    // Guarantee a genuinely different palette from the current one
    const candidates = palettes.filter((p) => p.ink !== state.ink || p.paper !== state.paper);
    const pal = pick(candidates.length ? candidates : palettes);

    const hasImg = state.img >= 0 && images[state.img];
    const modePool = hasImg ? ['stamp', 'stamp', 'art'] : ['stamp', 'dots'];

    state.ink = pal.ink;
    state.paper = pal.paper;
    state.dot = randInt(58, 92);
    state.safety = randInt(48, 78);
    state.perf = randInt(8, 22);
    state.mode = pick(modePool);

    if (hasImg) {
      state.pop = randInt(85, 165);
      state.contrast = randInt(95, 130);
      state.spot = Math.random() < 0.45;
      if (state.spot) {
        state.sw = randInt(34, 52);
        state.sh = randInt(34, 52);
        state.sdot = randInt(25, 45);
      }
      artCache.key = '';
    }

    commitHistory();
    showToast('Fresh stamp style applied!');
  }

  /* ------------------------------------------------------------------------
     DOM Initialization & Event Wiring
     ------------------------------------------------------------------------ */
  function initUI() {
    // Mode selector buttons
    const modesWrap = $('#modes');
    MODES.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mode-btn';
      btn.dataset.m = m.id;
      btn.textContent = m.label;
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => {
        if (state.mode === m.id) return;
        state.mode = m.id;
        commitHistory();
        if (m.id === 'art' && state.img < 0) {
          showToast('Upload a pic or tap a sample art to fill Art mode!');
        }
      });
      modesWrap.appendChild(btn);
    });

    // Ink & paper swatches
    const buildSwatches = (containerSel, list, key) => {
      const wrap = $(containerSel);
      list.forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'swatch';
        btn.style.backgroundColor = item.hex;
        btn.dataset.hex = item.hex;
        btn.title = item.name;
        btn.setAttribute('aria-label', item.name);
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', () => {
          state[key] = item.hex;
          artCache.key = '';
          commitHistory();
        });
        wrap.appendChild(btn);
      });
    };
    buildSwatches('#ink-swatches', INK_SWATCHES, 'ink');
    buildSwatches('#paper-swatches', PAPER_SWATCHES, 'paper');

    // Sample art pills
    sampleArtCatalog = createSampleArtCatalog();
    const sampleWrap = $('#sample-art-list');
    sampleArtCatalog.forEach((sample) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sample-btn';
      btn.innerHTML = `<img src="${sample.src}" alt=""><span>${escXml(sample.label)}</span>`;
      btn.addEventListener('click', () => applySampleArt(sample));
      sampleWrap.appendChild(btn);
    });

    // Content type segmented toggle
    $$('.seg-btn[data-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextType = btn.dataset.type;
        if (state.type === nextType) return;
        state.type = nextType;
        commitHistory();
      });
    });

    // Wi-Fi password show/hide toggle
    $('#toggle-pass').addEventListener('click', () => {
      const passEl = $('#pass');
      const isHidden = passEl.type === 'password';
      passEl.type = isHidden ? 'text' : 'password';
      $('#toggle-pass').textContent = isHidden ? 'Hide' : 'Show';
    });

    // All [data-k] controls
    $$('[data-k]').forEach((el) => {
      const key = el.dataset.k;
      const isText = el.type === 'text' || el.type === 'password';
      const isRange = el.type === 'range';
      const isCheck = el.type === 'checkbox';
      const isSpotlightSlider = key === 'sw' || key === 'sh' || key === 'sdot';
      const isStampOnly = key === 'caption' || key === 'price' || key === 'perf';
      const isArtParam = ['zoom', 'bright', 'contrast', 'pop', 'x', 'y', 'paper'].includes(key);

      const applyVal = () => {
        state[key] = isCheck ? el.checked : isRange ? Number(el.value) : el.value;
        if (isStampOnly && state.mode !== 'stamp') {
          state.mode = 'stamp';
        }
        if (isArtParam) artCache.key = '';
      };

      el.addEventListener('input', () => {
        applyVal();
        if (isSpotlightSlider) {
          showSpotGuide = true;
          clearTimeout(spotGuideTimer);
          spotGuideTimer = setTimeout(() => {
            showSpotGuide = false;
            renderPreview();
          }, 900);
        }
        syncUI();
        if (isText) scheduleTextCommit();
      });

      el.addEventListener('change', () => {
        applyVal();
        if (isSpotlightSlider) {
          showSpotGuide = false;
        }
        commitHistory();
      });
    });

    // Upload / Dropzone / Replace / Remove / Reset Photo
    const fileInput = $('#file');
    const dropzone = $('#dropzone');

    dropzone.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      fileInput.click();
    });
    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });

    $('#replace-pic').addEventListener('click', (e) => {
      e.stopPropagation();
      fileInput.click();
    });

    $('#remove').addEventListener('click', (e) => {
      e.stopPropagation();
      state.img = -1;
      artCache.key = '';
      commitHistory();
      showToast('Picture removed');
    });

    $('#reset-photo').addEventListener('click', () => {
      state.zoom = 100;
      state.bright = 100;
      state.contrast = 100;
      state.pop = 100;
      state.x = 0;
      state.y = 0;
      artCache.key = '';
      commitHistory();
      showToast('Photo adjustments reset');
    });

    fileInput.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) loadImageFile(f);
      e.target.value = '';
    });

    // Local dropzone highlight + full-window drag & drop
    let dragDepth = 0;
    const overlay = $('#drop-overlay');

    window.addEventListener('dragenter', (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
      e.preventDefault();
      dragDepth++;
      overlay.classList.add('is-active');
      dropzone.classList.add('is-dragover');
    });
    window.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    window.addEventListener('dragleave', (e) => {
      if (dragDepth > 0) dragDepth--;
      if (dragDepth === 0) {
        overlay.classList.remove('is-active');
        dropzone.classList.remove('is-dragover');
      }
    });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      dragDepth = 0;
      overlay.classList.remove('is-active');
      dropzone.classList.remove('is-dragover');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadImageFile(f);
    });

    // Paste image from clipboard anywhere on page
    window.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile();
          if (f) {
            e.preventDefault();
            loadImageFile(f);
            return;
          }
        }
      }
    });

    // Header actions
    $('#undo').addEventListener('click', () => stepHistory(-1));
    $('#redo').addEventListener('click', () => stepHistory(1));
    $('#surprise').addEventListener('click', surpriseMe);

    // Keyboard shortcuts for Undo/Redo
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        stepHistory(-1);
      } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
        e.preventDefault();
        stepHistory(1);
      }
    });

    // Export actions
    $('#png').addEventListener('click', exportPng);
    $('#svg').addEventListener('click', exportSvg);
    $('#copy').addEventListener('click', copyImage);

    // Print Sheet Modal
    const sheetDialog = $('#sheet');
    const mmInput = $('#mm');
    const mmRange = $('#mm-range');
    const mmOut = $('#mm-out');

    const syncMm = (val) => {
      const num = clamp(Number(val) || 50, 25, 190);
      mmInput.value = num;
      mmRange.value = clamp(num, 25, 180);
      mmOut.textContent = `${num} mm`;
      updateSheetPreview();
    };

    $('#print').addEventListener('click', () => {
      if (!currentBuild) return;
      $('#err').hidden = true;
      updateSheetPreview();
      sheetDialog.showModal();
    });
    $('#cancel').addEventListener('click', () => sheetDialog.close());
    $('#close-sheet').addEventListener('click', () => sheetDialog.close());
    $('#layout').addEventListener('change', updateSheetPreview);
    $('#size').addEventListener('change', updateSheetPreview);
    $('#cuts').addEventListener('change', updateSheetPreview);
    mmRange.addEventListener('input', () => syncMm(mmRange.value));
    mmInput.addEventListener('input', () => {
      mmOut.textContent = `${mmInput.value || 0} mm`;
      if (Number(mmInput.value) >= 25 && Number(mmInput.value) <= 180) {
        mmRange.value = mmInput.value;
      }
      updateSheetPreview();
    });
    $('#pdf').addEventListener('click', generatePdfSheet);

    // Start Over Confirmation Modal
    const resetDialog = $('#confirm-reset');
    $('#reset').addEventListener('click', () => resetDialog.showModal());
    $('#cancel-reset').addEventListener('click', () => resetDialog.close());
    $('#close-reset').addEventListener('click', () => resetDialog.close());
    $('#confirm-reset-btn').addEventListener('click', () => {
      state = { ...DEFAULT_STATE };
      history = [JSON.stringify(state)];
      histIdx = 0;
      images = [];
      artCache.key = '';
      resetDialog.close();
      syncUI();
      showToast('Started fresh!');
    });

    // Close dialogs when clicking backdrop
    [sheetDialog, resetDialog].forEach((dlg) => {
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) dlg.close();
      });
    });
  }

  initUI();
  syncUI();
})();
