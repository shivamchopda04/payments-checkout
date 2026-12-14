# Trips Hotels: Payments (Razorpay sandbox)

Hosted checkout, server-side pricing, signature verification, webhook with duplicate protection and clear payment states. Built with Next.js 14 (App Router) and TypeScript. No card data ever touches our server.

## Setup

1. Create a free Razorpay account and stay in **Test Mode** (toggle at the top of the dashboard).
2. Go to **Account & Settings > API Keys > Generate Test Key**. Copy the Key Id and Key Secret.
3. In this project:

```bash
npm install
cp .env.example .env.local
```

4. Open `.env.local` and fill in `PAYMENT_KEY_ID`, `PAYMENT_KEY_SECRET` and a `PAYMENT_WEBHOOK_SECRET` (any long text you choose).
5. Run `npm run dev` and open http://localhost:3000.

`.env.local` is git-ignored. Only `.env.example` (with fake values) is committed.

## Assignment A: Create order and pay

- `POST /api/checkout/order` takes **only** `{ hotelId, nights }`. The server looks up the price (`src/data/hotels.ts`), computes the amount in paise and creates the order at Razorpay. An `amount` sent by the browser is ignored.
- The checkout page (`/checkout/[hotelId]`) opens Razorpay's hosted checkout with the order id.
- The secret key stays in `.env.local` on the server. Only the public key id is returned to the browser.

## Assignment B: Verify, states and webhook

- `POST /api/payments/verify` recomputes `HMAC_SHA256(order_id|payment_id, key_secret)` and compares it with the signature from the browser. Only a match marks the booking **paid**. A wrong signature gets a 400 and changes nothing.
- `POST /api/payments/webhook` verifies the webhook signature on the raw body, ignores events it has already seen (by event id) and checks the paid amount equals the amount the server calculated.
- Screens: **success** (with reference number), **failed** (Try again), **cancelled** (Back to cart) and **pending** ("Confirming payment. Do not pay again. We will email you."). The Pay button is disabled while processing.

### Payment states

| Status | Meaning | How it gets there | What the customer sees |
|---|---|---|---|
| `pending` | Order created, payment not confirmed yet | Order created, or verify call failed after paying | "Confirming payment. Do not pay again." |
| `paid` | Verified by signature or webhook | Valid signature on `/verify`, or `payment.captured` webhook | "Booking confirmed" and reference number |
| `failed` | Payment attempt failed | Provider `payment.failed` event or failed attempt in the window | "Payment did not go through" and Try again |
| `cancelled` | Customer closed the window | Window dismissed with no payment | "You closed the payment" and Back to cart |
| `expired` | Unpaid for more than 15 minutes | Checked when the booking is read | Shown on the booking page |

`paid` is final. A late `failed` or `cancelled` message can never undo a verified payment. A valid signature or webhook can still move `failed`, `cancelled` or `expired` to `paid`, because the money really arrived.

## Testing in sandbox

Check Razorpay's **Test cards** and **Test UPI** pages for the current values. Typical ones:

| Test | What to use |
|---|---|
| Success (card) | Card 4111 1111 1111 1111, any future expiry, any CVV, any name. Complete the test OTP/success page |
| Success (UPI) | `success@razorpay` |
| Failure (UPI) | `failure@razorpay` |
| Cancel | Click the close (X) button in the payment window |

### Testing the webhook without a public URL

```bash
npm run webhook:test
```

It signs a `payment.captured` event for your newest booking and sends it three times: once with a bad signature (401), once valid (received) and once repeated (ignored as duplicate). Then open `/booking/<id>` to see **paid**.

### Testing the real Razorpay webhook (optional)

Expose your local server with a tunnel (for example ngrok: `ngrok http 3000`). In the dashboard add a webhook with URL `https://<tunnel>/api/payments/webhook`, your `PAYMENT_WEBHOOK_SECRET`, and events `payment.captured`, `payment.failed` and `order.paid`. Pay once, close the tab straight after paying, and the booking should still become **paid**.

## Stretch goals

- Done: retry a failed payment with a fresh order ("Try again" creates a new order).
- Done: unpaid orders expire after 15 minutes (`expired`).
- Not done: simulated refund shown on the booking.

## Going live

Only the keys change: replace the test keys with live keys in the server environment. The code stays the same.
