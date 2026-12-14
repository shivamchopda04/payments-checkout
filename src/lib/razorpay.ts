import crypto from "node:crypto";
import { getConfig } from "./config";

export interface ProviderOrder { id: string; amount: number; currency: string }

/** Create an order at Razorpay. Amount is in paise (1 rupee = 100 paise). */
export async function createProviderOrder(input: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<ProviderOrder> {
  const { keyId, keySecret, apiBase } = getConfig();
  const res = await fetch(`${apiBase}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64"),
    },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: "INR",
      receipt: input.receipt,
      notes: input.notes ?? {},
    }),
  });
  if (!res.ok) throw new Error(`Provider order failed (${res.status}): ${await res.text()}`);
  return (await res.json()) as ProviderOrder;
}

function hmac(secret: string, data: string) {
  return crypto.createHmac("sha256", secret).update(data).digest("hex");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/**
 * Checkout signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret).
 * We recompute it and compare. A success screen proves nothing; this does.
 */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string) {
  const { keySecret } = getConfig();
  return safeEqual(hmac(keySecret, `${orderId}|${paymentId}`), signature);
}

/** Webhook signature = HMAC_SHA256(raw request body, webhook_secret). Must use the RAW body. */
export function verifyWebhookSignature(rawBody: string, signature: string) {
  const { webhookSecret } = getConfig();
  if (!webhookSecret) return false;
  return safeEqual(hmac(webhookSecret, rawBody), signature);
}
