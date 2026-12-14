// Simulates Razorpay calling our webhook, so you can test WITHOUT a public URL.
// Usage: npm run webhook:test            (uses your newest booking in .data/bookings.json)
// It sends a signed "payment.captured" event TWICE with the same event id,
// so you can see the duplicate being ignored.
import fs from "node:fs";
import crypto from "node:crypto";

function loadEnv() {
  const env = {};
  try {
    for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch { console.error("Could not read .env.local"); process.exit(1); }
  return env;
}

const env = loadEnv();
const secret = env.PAYMENT_WEBHOOK_SECRET;
if (!secret) { console.error("PAYMENT_WEBHOOK_SECRET is not set in .env.local"); process.exit(1); }

let db;
try { db = JSON.parse(fs.readFileSync(".data/bookings.json", "utf8")); }
catch { console.error("No bookings yet. Click Pay now once to create one."); process.exit(1); }
const latest = Object.values(db.bookings).sort((a, b) => b.createdAt - a.createdAt)[0];
if (!latest) { console.error("No bookings yet."); process.exit(1); }

const base = process.env.APP_URL ?? "http://localhost:3000";
const body = JSON.stringify({
  event: "payment.captured",
  payload: { payment: { entity: { id: "pay_TEST" + Date.now(), order_id: latest.orderId, amount: latest.amountPaise, status: "captured" } } },
});
const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");
const eventId = "evt_test_" + Date.now();

async function send(label, sig) {
  const res = await fetch(`${base}/api/payments/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-razorpay-signature": sig, "x-razorpay-event-id": eventId },
    body,
  });
  console.log(label.padEnd(34), res.status, await res.text());
}

console.log(`Booking ${latest.reference} (order ${latest.orderId}), status before: ${latest.status}`);
await send("1. bad signature (should be 401)", "0".repeat(64));
await send("2. valid event (should be received)", signature);
await send("3. same event again (duplicate)", signature);
console.log("Now open the booking page: it should say paid.");
