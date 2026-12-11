/**
 * CVDesk — shared helpers for the Razorpay Edge Functions.
 *
 * These run on Supabase (Deno). The Razorpay key secret is read only here, from
 * the function environment, so it never reaches the browser. The public key id
 * is shipped in js/config.js and is safe to expose.
 */

export const RAZORPAY_API = 'https://api.razorpay.com/v1';

/**
 * Server-side prices in paise (₹1 = 100 paise). The browser can never decide how
 * much to charge: `create-order` and `verify-payment` both read this map, and any
 * layout without an entry here is treated as free and rejected.
 *
 * Must stay in sync with `price` in js/templates.js:
 *   Free            — fresher_clean (no entry, rejected)
 *   ₹15             — modern_grid
 *   ₹25             — executive_corp + the four premium layouts
 */
export const TEMPLATE_PRICES_PAISE: Record<string, number> = {
  modern_grid: 1500, // ₹15
  executive_corp: 2500, // ₹25
  tech_split: 2500, // ₹25
  vanguard_crest: 2500, // ₹25
  executive_navy: 2500, // ₹25
  centered_exec: 2500 // ₹25
};

/** Layouts that never create an order. Kept here so unknown ids can be told apart. */
export const FREE_TEMPLATE_IDS: ReadonlySet<string> = new Set(['fresher_clean']);

/**
 * How a layout is priced on this deployment.
 *
 *  - `paid`    → a Razorpay order is required; `paise` is the authoritative price
 *  - `free`    → download immediately, no order
 *  - `unknown` → the id is not in this function at all, i.e. the client is newer
 *                than the deployed function. Redeploy create-order +
 *                verify-payment after any price or layout change.
 */
export function templatePricing(templateId: string): {
  kind: 'paid' | 'free' | 'unknown';
  paise: number;
} {
  const paise = TEMPLATE_PRICES_PAISE[templateId];
  if (typeof paise === 'number' && paise > 0) return { kind: 'paid', paise };
  if (FREE_TEMPLATE_IDS.has(templateId)) return { kind: 'free', paise: 0 };
  return { kind: 'unknown', paise: 0 };
}

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

/** JSON response with CORS headers. */
export function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

/** CORS preflight response. */
export function preflight(): Response {
  return new Response('ok', { headers: corsHeaders });
}

/** Basic-auth header value Razorpay expects for server-to-server calls. */
export function razorpayAuth(keyId: string, keySecret: string): string {
  return `Basic ${btoa(`${keyId}:${keySecret}`)}`;
}

/** Reads the Razorpay credentials from the function environment. */
export function readRazorpayKeys(): { keyId: string; keySecret: string } | null {
  const keyId = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';
  return keyId && keySecret ? { keyId, keySecret } : null;
}

/** Amount in paise for a layout, or 0 when the layout is free / unknown. */
export function templateAmountPaise(templateId: string): number {
  return TEMPLATE_PRICES_PAISE[templateId] ?? 0;
}

/** HMAC-SHA256 of the Razorpay order|payment string, as a lowercase hex digest. */
export async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** Constant-time string comparison for signatures. */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}
