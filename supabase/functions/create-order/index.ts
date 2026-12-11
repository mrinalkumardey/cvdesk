/**
 * CVDesk — create-order Edge Function.
 *
 * Called by the Executive checkout. Creates a Razorpay order with a server-side
 * price so the browser can never tamper with the amount. Free layouts are
 * rejected here.
 *
 * Deploy:  supabase functions deploy create-order
 * Secrets: supabase secrets set RAZORPAY_KEY_ID=… RAZORPAY_KEY_SECRET=…
 */
import {
  RAZORPAY_API,
  json,
  preflight,
  razorpayAuth,
  readRazorpayKeys,
  templatePricing
} from '../_shared/payments.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const keys = readRazorpayKeys();
  if (!keys) {
    return json({ error: 'Razorpay keys are not configured on the server.' }, 500);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  const templateId = String(body.template_id ?? '');
  const pricing = templatePricing(templateId);

  if (pricing.kind === 'free') {
    return json({ error: 'This layout does not require payment.' }, 400);
  }

  // The browser is selling a layout this deployment has never heard of: prices
  // or ids changed without redeploying. Say so instead of pretending it is free.
  if (pricing.kind === 'unknown') {
    console.error('[create-order] unknown template id', templateId);
    return json(
      { error: 'This layout is not available for checkout yet. Please pick another layout.' },
      400
    );
  }

  const amountPaise = pricing.paise;

  // Early tamper check: the client sends the price it showed, but the server
  // amount above is the source of truth.
  const requestedAmount = Number(body.amount);
  if (Number.isFinite(requestedAmount) && requestedAmount !== amountPaise) {
    return json({ error: 'Amount does not match this layout.' }, 400);
  }

  const receipt = `cvdesk_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;

  try {
    const response = await fetch(`${RAZORPAY_API}/orders`, {
      method: 'POST',
      headers: {
        Authorization: razorpayAuth(keys.keyId, keys.keySecret),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: { product: 'CVDesk', template_id: templateId }
      })
    });

    const order = await response.json().catch(() => null);
    if (!response.ok || !order?.id) {
      console.error('[create-order] Razorpay rejected the order', order);
      return json(
        { error: order?.error?.description || 'Could not create the payment order.' },
        502
      );
    }

    return json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt
    });
  } catch (error) {
    console.error('[create-order] request failed', error);
    return json({ error: 'Could not reach the payment gateway.' }, 502);
  }
});
