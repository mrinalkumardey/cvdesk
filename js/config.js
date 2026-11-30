/**
 * CVDesk — central configuration.
 *
 * Everything that changes between a local demo and production lives here so the
 * feature modules stay untouched when you plug in real keys.
 */

export const CONFIG = Object.freeze({
  appName: 'CVDesk',
  siteUrl: 'https://cvdesk.in',
  currency: 'INR',
  currencySymbol: '₹',

  /**
   * DEMO_MODE = true  → initiatePayment() simulates a successful payment after
   *                     ~1.2s and returns a fake DEMO-… payment id.
   * DEMO_MODE = false → the real Razorpay Checkout flow in app.js is used
   *                     (requires CONFIG.supabase + CONFIG.razorpay).
   */
  demoMode: true,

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
   * The anon key is safe to ship in a static app when RLS + RPCs are set up
   * exactly as documented in README.md.
   */
  supabase: {
    url: '',
    anonKey: '',
    recordsTable: 'cv_records',
    pdfBucket: 'cv-pdfs'
  },

  /** Razorpay keys + Supabase Edge Functions that create/verify orders. */
  razorpay: {
    keyId: '',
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

  /** Watermark baked into the pre-payment raster preview. */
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
  return Boolean(CONFIG.supabase.url && CONFIG.supabase.anonKey);
}

export function isRazorpayConfigured() {
  return Boolean(!CONFIG.demoMode && CONFIG.razorpay.keyId && isSupabaseConfigured());
}
