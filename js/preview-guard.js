/**
 * CVDesk — preview guard.
 *
 * Rasterises the off-screen A4 template into an HTML5 canvas and bakes tiled
 * diagonal watermarks into the pixels, so a paid preview cannot be cleaned up by
 * deleting a DOM node in DevTools. Free layouts (Fresher Clean) skip the
 * watermark and render clean.
 *
 * Honest limitation: this is a deterrent, not DRM. The renderer is public JS,
 * so a determined user could re-render their own data. Real protection needs
 * server-side PDF generation after a verified payment (see README.md).
 */
import { CONFIG } from './config.js';

const FONT_STACK = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const A4_WIDTH_PX = Math.round((CONFIG.pdf.a4.widthMm / 25.4) * 96);
const A4_HEIGHT_PX = Math.round((CONFIG.pdf.a4.heightMm / 25.4) * 96);
// -1px tolerance absorbs sub-pixel rounding between mm and CSS px.
const FIT_TOLERANCE_PX = 1;
// A CV shorter than 80% of the sheet gets a comfort pass before rasterising.
const FILL_TRIGGER_RATIO = 0.8;
// Extra white space kept below the last line, on top of the sheet padding.
const FILL_HEADROOM_PX = Math.round((4 / 25.4) * 96);
const DENSITY_CLASSES = ['cv--d1', 'cv--d2', 'cv--d3'];
const FILL_CLASSES = ['cv--f1', 'cv--f2'];
const loaders = new Map();

/** Injects a script once and caches the promise for later calls. */
export function loadScript(src) {
  if (loaders.has(src)) return loaders.get(src);

  const promise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error(`Could not load ${src}`)));
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve();
    script.onerror = () => {
      loaders.delete(src);
      reject(new Error('Could not load the rendering engine. Check your connection and retry.'));
    };
    document.head.appendChild(script);
  });

  loaders.set(src, promise);
  return promise;
}

export async function loadHtml2Canvas() {
  if (typeof window.html2canvas === 'function') return window.html2canvas;
  await loadScript(CONFIG.cdn.html2canvas);
  if (typeof window.html2canvas !== 'function') {
    throw new Error('The preview engine failed to initialise.');
  }
  return window.html2canvas;
}

/** Waits for fonts + images inside the mounted page before rasterising. */
async function waitForAssets(root) {
  try {
    if (document.fonts?.ready) await document.fonts.ready;
  } catch {
    /* Font loading API is best-effort. */
  }

  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        })
    )
  );

  await new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

/** Mounts a rendered template inside an off-screen host and returns the page. */
export async function mountTemplate(html, host) {
  host.innerHTML = html;
  const page = host.querySelector('.cv-page');
  if (!page) {
    host.innerHTML = '';
    throw new Error('Template could not be rendered.');
  }
  await waitForAssets(page);
  return page;
}

/**
 * Reads the sheet's real content height (padding included) with the pinned A4
 * min-heights temporarily removed. The measuring class is dropped in `finally`
 * before the browser can paint, so it never reaches the preview or the PDF.
 */
function measureContentHeight(page) {
  page.classList.add('cv--measure');
  try {
    return page.scrollHeight;
  } finally {
    page.classList.remove('cv--measure');
  }
}

/**
 * Balances a CV on exactly one A4 page.
 *
 * Over-full content is shrunk through the existing `cv--d1…d3` steps. Short
 * content is gently expanded through `cv--f1…f2`, keeping the fullest state
 * that still leaves natural breathing room at the bottom of the sheet.
 *
 * Both the watermarked preview and the paid PDF reach this through
 * `preparePage()`, so the two outputs always use the same classes.
 *
 * @returns {{ fits: boolean, overflowPx: number, density: number, fill: number, contentPx: number }}
 */
export function fitToOnePage(page) {
  page.classList.remove(...FILL_CLASSES, ...DENSITY_CLASSES);

  let contentPx = measureContentHeight(page);

  // Over-full: shrink one step at a time until it fits. Every density class
  // overrides the full comfort token set, so test them from the base state and
  // keep only the chosen class.
  if (contentPx > A4_HEIGHT_PX + FIT_TOLERANCE_PX) {
    let density = 0;

    for (let index = 0; index < DENSITY_CLASSES.length; index += 1) {
      page.classList.add(DENSITY_CLASSES[index]);
      contentPx = measureContentHeight(page);
      page.classList.remove(DENSITY_CLASSES[index]);
      density = index + 1;
      if (contentPx <= A4_HEIGHT_PX + FIT_TOLERANCE_PX) break;
    }

    if (density) page.classList.add(DENSITY_CLASSES[density - 1]);

    return {
      fits: contentPx <= A4_HEIGHT_PX + FIT_TOLERANCE_PX,
      overflowPx: Math.max(0, contentPx - A4_HEIGHT_PX),
      density,
      fill: 0,
      contentPx
    };
  }

  // Under-filled: test the comfort steps from the base state and keep the
  // fullest one that stays inside the headroom. Growth is monotonic, so the
  // first overshoot means every later step would be too tall as well.
  let fill = 0;
  if (contentPx < A4_HEIGHT_PX * FILL_TRIGGER_RATIO) {
    const ceilingPx = A4_HEIGHT_PX - FILL_HEADROOM_PX;

    for (let index = 0; index < FILL_CLASSES.length; index += 1) {
      page.classList.add(FILL_CLASSES[index]);
      const nextPx = measureContentHeight(page);
      page.classList.remove(FILL_CLASSES[index]);
      if (nextPx > ceilingPx) break;
      fill = index + 1;
      contentPx = nextPx;
    }

    if (fill) page.classList.add(FILL_CLASSES[fill - 1]);
  }

  return { fits: true, overflowPx: 0, density: 0, fill, contentPx };
}

/** Mounts + balances the sheet. Shared by the preview and the PDF exporter. */
async function preparePage(html, host) {
  const page = await mountTemplate(html, host);
  const fit = fitToOnePage(page);
  return { page, fit };
}

/**
 * Renders a raster preview.
 * @param {{ html: string, host: HTMLElement, badgeText?: string, watermark?: boolean,
 *           rasterWidth?: number, watermarkOpacity?: number }} options
 *   `watermark` defaults to true. The comparison grid passes true for the paid
 *   layouts (₹15 / ₹25) and false for the free Fresher Clean card, which renders
 *   clean. The clean full-resolution PDF never goes through this function.
 *   `rasterWidth` (CSS px) downsamples the sheet for thumbnails — 0 keeps the
 *   full preview resolution.
 * @returns {Promise<{ canvas: HTMLCanvasElement, fits: boolean, overflowPx: number, density: number, fill: number, contentPx: number }>}
 */
export async function renderPreview({
  html,
  host,
  badgeText = '',
  watermark = true,
  rasterWidth = 0,
  watermarkOpacity
}) {
  const html2canvas = await loadHtml2Canvas();
  const { page, fit } = await preparePage(html, host);

  // ~1280px wide raster keeps small print legible without a huge canvas; the
  // comparison grid asks for 420–520px thumbnails instead.
  const scale = rasterWidth
    ? Math.min(2, Math.max(0.3, rasterWidth / A4_WIDTH_PX))
    : Math.min(2, Math.max(1.4, 1280 / A4_WIDTH_PX));

  let canvas;
  try {
    canvas = await html2canvas(page, {
      scale,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      imageTimeout: 15000,
      scrollX: 0,
      scrollY: 0,
      windowWidth: A4_WIDTH_PX,
      windowHeight: Math.max(page.scrollHeight, A4_HEIGHT_PX)
    });
  } finally {
    // Clearing the host removes the last easily inspectable copy of the CV.
    host.innerHTML = '';
  }

  if (watermark) applyWatermark(canvas, { badgeText, opacity: watermarkOpacity });
  return { canvas, ...fit };
}

/**
 * Draws the diagonal tiled watermark + footer strip straight into the pixels.
 * Runs after rasterisation, so it cannot be removed with CSS or DevTools.
 */
export function applyWatermark(canvas, { badgeText = '', opacity } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // html2canvas can leave its render scale on the 2D context. Reset it so the
  // watermark is drawn in real canvas pixels instead of scaled off-canvas.
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const { width: W, height: H } = canvas;
  const options = CONFIG.watermark;
  const inkOpacity = Number.isFinite(opacity) ? Number(opacity) : options.opacity;
  const size = Math.max(18, Math.round(W * 0.032));
  const stepX = Math.max(120, Math.round(W * options.stepRatio));
  const reach = Math.ceil(Math.hypot(W, H) / 2) + stepX;

  // The page spans H·cos(θ) + W·|sin(θ)| along the rotated y-axis, so spacing
  // the rows by spanY / rows puts exactly `rows` diagonal lines on the sheet.
  const radians = (options.angleDeg * Math.PI) / 180;
  const spanY = H * Math.abs(Math.cos(radians)) + W * Math.abs(Math.sin(radians));
  const rows = Math.max(2, options.rows || 4);
  const stepY = Math.max(stepX, Math.round(spanY / rows));

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(radians);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgba(15, 23, 42, ${inkOpacity})`;

  for (let x = -reach; x <= reach; x += stepX) {
    for (let y = -reach; y <= reach; y += stepY) {
      ctx.font = `700 ${size}px ${FONT_STACK}`;
      ctx.fillText(options.text, x, y);
      ctx.font = `600 ${Math.round(size * 0.58)}px ${FONT_STACK}`;
      ctx.fillText(options.subtitle, x, y + size * 0.95);
    }
  }
  ctx.restore();

  // Solid footer strip: survives a cropped screenshot of the top of the page.
  const stripHeight = Math.max(26, Math.round(H * 0.032));
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(0, H - stripHeight, W, stripHeight);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 ${Math.round(stripHeight * 0.42)}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(options.stripLabel, W / 2, H - stripHeight / 2);
  ctx.restore();

  // Small template badge in the top-right corner.
  if (badgeText) {
    const fontSize = Math.max(12, Math.round(W * 0.015));
    const pad = Math.round(W * 0.012);
    ctx.save();
    ctx.font = `700 ${fontSize}px ${FONT_STACK}`;
    const label = String(badgeText).toUpperCase();
    const boxWidth = ctx.measureText(label).width + pad * 2;
    const boxHeight = Math.round(fontSize * 1.9);
    ctx.fillStyle = 'rgba(29, 78, 216, 0.92)';
    ctx.fillRect(W - boxWidth - pad, pad, boxWidth, boxHeight);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, W - boxWidth / 2 - pad, pad + boxHeight / 2);
    ctx.restore();
  }

  return canvas;
}

/** Mounts the paid CV off-screen for the jsPDF export (no watermark). */
export async function mountPrintNode(html, host) {
  return preparePage(html, host);
}

/** Empties an off-screen host. */
export function clearHost(host) {
  if (host) host.innerHTML = '';
}