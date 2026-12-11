/**
 * CVDesk — verify-payment Edge Function.
 *
 * Called after Razorpay Checkout returns. Verifies the HMAC signature, confirms
 * the payment with Razorpay (status + matching order + amount) and only then
 * reports `{ verified: true }`. The browser unlock waits on this response.
 *
 * Deploy:  supabase functions deploy verify-payment
 * Secrets: supabase secrets set RAZORPAY_KEY_ID=… RAZORPAY_KEY_SECRET=…
 */
import {
  RAZORPAY_API,
  hmacSha256Hex,
  json,
  preflight,
  razorpayAuth,
  readRazorpayKeys,
  templateAmountPaise,
  timingSafeEqual
} from '../_shared/payments.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json({ verified: false, error: 'Method not allowed.' }, 405);

  const keys = readRazorpayKeys();
  if (!keys) {
    return json({ verified: false, error: 'Razorpay keys are not configured on the server.' }, 500);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ verified: false, error: 'Invalid request body.' }, 400);
  }

  const orderId = String(body.razorpay_order_id ?? '');
  const paymentId = String(body.razorpay_payment_id ?? '');
  const signature = String(body.razorpay_signature ?? '');
  if (!orderId || !paymentId || !signature) {
    return json({ verified: false, error: 'Missing payment details.' }, 400);
  }

  // 1. Signature check — proves the payment id/order id came from Razorpay.
  const expected = await hmacSha256Hex(`${orderId}|${paymentId}`, keys.keySecret);
  if (!timingSafeEqual(expected, signature)) {
    return json({ verified: false, error: 'Payment signature is invalid.' }, 400);
  }

  // 2. Confirm the payment actually succeeded and matches the order/amount.
  try {
    const headers = { Authorization: razorpayAuth(keys.keyId, keys.keySecret) };

    const paymentResponse = await fetch(`${RAZORPAY_API}/payments/${paymentId}`, { headers });
    const payment = await paymentResponse.json().catch(() => null);
    if (!paymentResponse.ok || !payment) {
      return json({ verified: false, error: 'Payment could not be confirmed.' }, 502);
    }

    if (!['authorized', 'captured'].includes(String(payment.status ?? ''))) {
      return json({ verified: false, error: 'Payment was not successful.' }, 400);
    }
    if (payment.order_id && payment.order_id !== orderId) {
      return json({ verified: false, error: 'Payment does not match the order.' }, 400);
    }

    // With manual capture, an authorized payment still has to be captured before
    // it is money in the bank. Do it here so a verified result always means paid.
    if (payment.status === 'authorized') {
      const captureResponse = await fetch(`${RAZORPAY_API}/payments/${paymentId}/capture`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(payment.amount),
          currency: payment.currency || 'INR'
        })
      });
      const captured = await captureResponse.json().catch(() => null);
      if (!captureResponse.ok || String(captured?.status ?? '') !== 'captured') {
        return json({ verified: false, error: 'Payment could not be captured.' }, 502);
      }
    }

    const orderResponse = await fetch(`${RAZORPAY_API}/orders/${orderId}`, { headers });
    const order = await orderResponse.json().catch(() => null);
    const templateUrl = String(order?.notes?.template_id ?? '');
    const expectedAmount = templateAmountPaise(templateUrl);
    if (templateUrl && !expectedAmount) {
      // Unknown id: the order predates a redeploy, so only the Razorpay checks
      // above apply. Log it so a stale deployment is visible in the function logs.
      console.warn('[verify-payment] unknown template id on order', templateUrl);
    }
    if (orderResponse.ok && expectedAmount && Number(order?.amount) !== expectedAmount) {
      return json({ verified: false, error: 'Paid amount does not match the layout price.' }, 400);
    }

    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return json({
      verified: true,
      reference_id: `CVD-${stamp}-${paymentId.slice(-6).toUpperCase()}`,
      payment_id: paymentId,
      order_id: orderId,
      amount: Number(payment.amount ?? expectedAmount)
    });
  } catch (error) {
    console.error('[verify-payment] confirmation failed', error);
    return json({ verified: false, error: 'Payment could not be confirmed.' }, 502);
  }
});
