/**
 * CVDesk — central configuration.
 *
 * Everything that changes between a local demo and production lives here so the
 * feature modules stay untouched when you plug in real keys.
 *
 * ── Enabling live Razorpay payments (Executive layout only) ──────────────────
 *  1. Paste your public Razorpay key id in RAZORPAY_KEY_ID below
 *     (rzp_live_… or rzp_test_…). The key SECRET never goes in this file.
 *  2. Paste your Supabase project URL + publishable key in
 *     SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY (sb_publishable_…).
 *  3. Store the secret only on the server:
 *       supabase secrets set RAZORPAY_KEY_ID=… RAZORPAY_KEY_SECRET=…
 *  4. Deploy the `create-order` and `verify-payment` functions (see README.md).
 *
 * Until all three public values above are filled, the app stays in safe demo
 * mode automatically — no key, no accidental live charge.
 */

/** Public Razorpay key id. Safe to ship; pair it with the server-side secret. */
const RAZORPAY_KEY_ID = 'rzp_live_U7zR6cEReoY4e3';

/** Supabase project that hosts the payment functions + CV records. */
const SUPABASE_URL = 'https://mgasugatgngrlqkcmkuv.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_v1jmZ2e9n1btoStWEDn4fw_0hjImNA2';

/**
 * Live checkout turns on automatically once the three values above are filled.
 * Force demo mode with `true` if you want to keep simulating payments even when
 * the project is configured (useful for staging).
 *
 * ── LIVE CHECKOUT (current state) ────────────────────────────────────────────
 * `FORCE_DEMO_MODE` is `false`, so real Razorpay Checkout runs for the paid
 * layouts. The live key id above must be paired with its secret, which lives
 * only in the Supabase function environment:
 *     supabase secrets set RAZORPAY_KEY_ID=… RAZORPAY_KEY_SECRET=…
 * Keep `create-order` and `verify-payment` deployed. Set this back to `true`
 * only for staging/demos — that simulates the payment and charges nothing.
 */
const FORCE_DEMO_MODE = false;
const LIVE_PAYMENTS_READY = Boolean(RAZORPAY_KEY_ID && SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

export const CONFIG = Object.freeze({
  appName: 'CVDesk',
  siteUrl: 'https://cvdesk.in',
  currency: 'INR',
  currencySymbol: '₹',

  /**
   * demoMode: true  → initiatePayment() simulates a success and returns DEMO-… ids.
   * demoMode: false → the real Razorpay Checkout + server verification run.
   *
   * This is derived: it is only false when the Razorpay key id + Supabase URL +
   * publishable key are all present and FORCE_DEMO_MODE is off.
   */
  demoMode: FORCE_DEMO_MODE || !LIVE_PAYMENTS_READY,

  defaultTemplateId: 'fresher_clean',

  /** Content caps that keep typical CVs on a single A4 page. */
  limits: {
    experience: 4,
    projects: 3,
    education: 5,
    bullets: 6,
    bulletChars: 160,
    skills: 12,
    languages: 6
  },

  declarationText:
    'I hereby declare that the information furnished above is true to the best of my knowledge and belief.',

  /** CDN assets — loaded lazily, never on first paint. */
  cdn: {
    html2canvas: 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
    jsPdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
    razorpay: 'https://checkout.razorpay.com/v1/checkout.js'
  },

  /**
   * Supabase project settings (PostgreSQL JSON + Storage bucket).
   * Leave blank to keep the demo fully local (localStorage records).
   * The publishable key (sb_publishable_…) is safe to ship and is sent only in
   * the `apikey` header. RLS + RPCs must be set up as documented in README.md.
   */
  supabase: {
    url: SUPABASE_URL,
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    recordsTable: 'cv_records',
    pdfBucket: 'cv-pdfs'
  },

  /** Public Razorpay key id + the Supabase Edge Functions that create/verify orders. */
  razorpay: {
    keyId: RAZORPAY_KEY_ID,
    createOrderFn: 'create-order',
    verifyFn: 'verify-payment'
  },

  /** PDF export tuning. Internal A4 padding lives in css/templates.css. */
  pdf: {
    scale: 2,
    jpegQuality: 0.98,
    filenameSuffix: '_CV.pdf',
    a4: { widthMm: 210, heightMm: 297 },
    /**
     * Export the sheet at 296.4mm instead of 297mm. The 96dpi pixel grid rounds
     * 297mm up to 1123px, so a 297mm-tall raster can bleed past the page box.
     * 0.6mm inside the 11mm bottom padding is invisible but keeps the image
     * comfortably inside the A4 page.
     */
    exportHeightMm: 296.4
  },

  /** Watermark baked into the paid-layout preview (Executive); free layouts skip it. */
  watermark: {
    text: 'PREVIEW — NOT PAID',
    subtitle: 'CVDESK',
    opacity: 0.12,
    angleDeg: -30,
    /** Horizontal tile step as a fraction of the rendered canvas width. */
    stepRatio: 0.22,
    /** Diagonal watermark lines that should cross the sheet from top to bottom. */
    rows: 4,
    stripLabel: 'WATERMARKED PREVIEW — PAY TO REMOVE'
  },

  storageKeys: {
    draft: 'cvdesk.draft.v1',
    records: 'cvdesk.records.v1'
  },
  /**
   * How long a saved draft lives in this browser, in minutes. The draft is
   * deleted automatically once it has not been written for this long, so a
   * return visit days later starts with a clean form instead of a stale
   * half-filled one. Paid records (Find my CV) are never expired — recovery
   * must keep working.
   */
  draftRetentionMinutes: 30,

  /**
   * Keys written by earlier builds, newest first. They are copied to the
   * current `cvdesk.*` keys once on first load so no saved draft or paid CV is
   * lost across the CVGenie → CVStudio → CVDesk renames.
   */
  legacyStorageKeys: [
    { draft: 'cvstudio.draft.v1', records: 'cvstudio.records.v1' },
    { draft: 'cvgenie.draft.v1', records: 'cvgenie.records.v1' }
  ]
});

export function isSupabaseConfigured() {
  return Boolean(CONFIG.supabase.url && CONFIG.supabase.publishableKey);
}

/**
 * Headers for Supabase REST, RPC and Storage calls.
 *
 * Publishable keys (sb_publishable_…) are opaque and are sent only in the
 * `apikey` header. A legacy JWT-shaped key is additionally sent as a Bearer
 * token so both key formats keep working.
 */
export function supabaseHeaders(extra = {}) {
  const headers = { ...extra, apikey: CONFIG.supabase.publishableKey };
  if (String(CONFIG.supabase.publishableKey).split('.').length === 3) {
    headers.Authorization = `Bearer ${CONFIG.supabase.publishableKey}`;
  }
  return headers;
}

export function isRazorpayConfigured() {
  return Boolean(!CONFIG.demoMode && CONFIG.razorpay.keyId && isSupabaseConfigured());
}
