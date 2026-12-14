// Reads keys from .env.local. Server-side only: never import this in a client component.
export function getConfig() {
  const keyId = process.env.PAYMENT_KEY_ID;
  const keySecret = process.env.PAYMENT_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error("PAYMENT_KEY_ID / PAYMENT_KEY_SECRET missing. Copy .env.example to .env.local and fill them in.");
  }
  return {
    keyId,
    keySecret,
    webhookSecret: process.env.PAYMENT_WEBHOOK_SECRET ?? "",
    apiBase: process.env.PAYMENT_API_BASE ?? "https://api.razorpay.com/v1",
  };
}
