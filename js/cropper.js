/**
 * CVDesk — lightweight in-place photo cropper & compressor.
 *
 * • The crop surface lives inside the “Personal Info & Photo” panel, so a photo
 *   is cropped right where it is uploaded (no modal round-trip).
 * • Square crop with drag + zoom (mouse, touch, pinch, wheel)
 * • Always exports exactly 300×300 px JPEG
 * • Starts at quality 0.75 and steps down until the file is < 80 KB
 */

const OUTPUT_SIZE = 300;
const MAX_BYTES = 80 * 1024;
const QUALITY_STEPS = [0.75, 0.68, 0.6, 0.52, 0.45, 0.38];
const COMMIT_DELAY_MS = 140;

/**
 * Wires the inline crop surface and returns its controller.
 *
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   zoomInput?: HTMLInputElement|null,
 *   resetButton?: HTMLButtonElement|null,
 *   errorEl?: HTMLElement|null,
 *   onCommit?: (dataUrl: string) => void
 * }} options
 */
export function createCropper({ canvas, zoomInput = null, resetButton = null, errorEl = null, onCommit } = {}) {
  if (!canvas) throw new Error('The crop canvas is missing from index.html.');

  const ctx = canvas.getContext('2d');
  const pointers = new Map();
  let session = null;
  let pinchStart = null;
  let commitTimer = 0;


/** Decodes a File into an ImageBitmap (or <img> fallback). */
async function decodeImage(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file);
    } catch {
      /* HEIC and a few exotic codecs fall through to the <img> path. */
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('decode failed'));
      image.src = url;
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function sourceSize(source) {
  return {
    width: source.width || source.naturalWidth || 0,
    height: source.height || source.naturalHeight || 0
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

  function draw() {
    if (!session || !ctx) return;
    const { source, width, height, minScale, zoom } = session;

    const drawWidth = width * minScale * zoom;
    const drawHeight = height * minScale * zoom;

    session.offsetX = clamp(session.offsetX, OUTPUT_SIZE - drawWidth, 0);
    session.offsetY = clamp(session.offsetY, OUTPUT_SIZE - drawHeight, 0);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, session.offsetX, session.offsetY, drawWidth, drawHeight);

    // Thin rule-of-thirds guide so users can centre their face.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i += 1) {
      const pos = (OUTPUT_SIZE / 3) * i + 0.5;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, OUTPUT_SIZE);
      ctx.moveTo(0, pos);
      ctx.lineTo(OUTPUT_SIZE, pos);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Publishes the current crop to the caller (debounced while dragging). */
  function scheduleCommit() {
    if (typeof onCommit !== 'function') return;
    window.clearTimeout(commitTimer);
    commitTimer = window.setTimeout(() => {
      if (!session) return;
      try {
        onCommit(exportJpeg());
      } catch {
        if (errorEl) errorEl.textContent = 'Could not process this photo. Please try another image.';
      }
    }, COMMIT_DELAY_MS);
  }

  function setZoom(nextZoom) {
    if (!session) return;
    const zoom = clamp(nextZoom, 1, 3);
    const factor = zoom / session.zoom;
    if (factor === 1) return;

    // Keep the visual centre stable while zooming.
    session.offsetX = OUTPUT_SIZE / 2 - (OUTPUT_SIZE / 2 - session.offsetX) * factor;
    session.offsetY = OUTPUT_SIZE / 2 - (OUTPUT_SIZE / 2 - session.offsetY) * factor;
    session.zoom = zoom;
    if (zoomInput) zoomInput.value = String(zoom);
    draw();
    scheduleCommit();
  }

  function centreImage() {
    if (!session) return;
    const drawWidth = session.width * session.minScale * session.zoom;
    const drawHeight = session.height * session.minScale * session.zoom;
    session.offsetX = (OUTPUT_SIZE - drawWidth) / 2;
    session.offsetY = (OUTPUT_SIZE - drawHeight) / 2;
    draw();
    scheduleCommit();
  }

  function pinchMetrics() {
    const points = Array.from(pointers.values());
    if (points.length < 2) return { distance: 0, zoom: session?.zoom || 1 };
    const [first, second] = points;
    return {
      distance: Math.hypot(first.x - second.x, first.y - second.y),
      zoom: session?.zoom || 1
    };
  }

  function onPointerDown(event) {
    if (!session) return;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer capture is optional. */
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) pinchStart = pinchMetrics();
  }

  function onPointerMove(event) {
    if (!session || !pointers.has(event.pointerId)) return;
    const previous = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size >= 2) {
      if (!pinchStart) {
        pinchStart = pinchMetrics();
        return;
      }
      const metrics = pinchMetrics();
      if (pinchStart.distance > 0 && metrics.distance > 0) {
        setZoom(pinchStart.zoom * (metrics.distance / pinchStart.distance));
      }
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const ratio = rect.width ? OUTPUT_SIZE / rect.width : 1;
    session.offsetX += (event.clientX - previous.x) * ratio;
    session.offsetY += (event.clientY - previous.y) * ratio;
    draw();
    scheduleCommit();
  }

  function onPointerUp(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchStart = null;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  canvas.addEventListener(
    'wheel',
    (event) => {
      if (!session) return;
      event.preventDefault();
      setZoom(session.zoom - event.deltaY * 0.0015);
    },
    { passive: false }
  );

  if (zoomInput) {
    zoomInput.addEventListener('input', () => {
      if (!session) return;
      setZoom(Number(zoomInput.value) || 1);
    });
  }

  if (resetButton) {
    resetButton.addEventListener('click', () => {
      if (!session) return;
      session.zoom = 1;
      if (zoomInput) zoomInput.value = '1';
      centreImage();
    });
  }

  function byteSize(dataUrl) {
    const base64 = dataUrl.split(',')[1] || '';
    return Math.ceil((base64.length * 3) / 4);
  }

  /** Draws the visible 300×300 crop to a fresh canvas and compresses it. */
  function exportJpeg() {
    const out = document.createElement('canvas');
    out.width = OUTPUT_SIZE;
    out.height = OUTPUT_SIZE;
    const outCtx = out.getContext('2d');
    outCtx.fillStyle = '#ffffff';
    outCtx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    outCtx.drawImage(canvas, 0, 0);

    let dataUrl = '';
    for (let index = 0; index < QUALITY_STEPS.length; index += 1) {
      dataUrl = out.toDataURL('image/jpeg', QUALITY_STEPS[index]);
      if (byteSize(dataUrl) <= MAX_BYTES) return dataUrl;
    }
    // Even the lowest quality step came out large: return it rather than fail.
    return dataUrl;
  }

  return {
    /** Loads a file into the crop surface and emits the first crop. */
    async open(file) {
      if (!file) throw new Error('Choose a photo first.');
      const source = await decodeImage(file);
      const { width, height } = sourceSize(source);
      if (!width || !height) {
        throw new Error('That image could not be read. Please try a JPG, PNG or WebP photo.');
      }

      session = {
        source,
        width,
        height,
        minScale: Math.max(OUTPUT_SIZE / width, OUTPUT_SIZE / height),
        zoom: 1,
        offsetX: 0,
        offsetY: 0
      };

      if (zoomInput) zoomInput.value = '1';
      if (errorEl) errorEl.textContent = '';
      centreImage();
      return true;
    },

    /** Clears the surface (used by “Remove photo”). */
    close() {
      window.clearTimeout(commitTimer);
      session = null;
      pointers.clear();
      pinchStart = null;
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    },

    /** Exports the current crop immediately (used by “Use photo”). */
    commit() {
      window.clearTimeout(commitTimer);
      if (!session) return '';
      const dataUrl = exportJpeg();
      if (typeof onCommit === 'function') onCommit(dataUrl);
      return dataUrl;
    },

    isOpen() {
      return Boolean(session);
    }
  };
}

