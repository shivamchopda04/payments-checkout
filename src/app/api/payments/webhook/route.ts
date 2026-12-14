import { NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { claimEvent, getBookingByOrderId, setStatus } from "@/lib/store";
import crypto from "node:crypto";

/**
 * Provider -> our server, even if the customer closed the tab.
 * 1) verify the signature on the RAW body, 2) ignore duplicates, 3) update the booking.
 */
export async function POST(req: Request) {
  const raw = await req.text(); // raw text, because the signature is computed over the exact bytes
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, signature)) {
    console.warn("[webhook] rejected: bad signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // Razorpay sends the same event id on every retry. Fall back to a body hash if it is missing.
  const eventId =
    req.headers.get("x-razorpay-event-id") ?? "body_" + crypto.createHash("sha256").update(raw).digest("hex");
  if (!claimEvent(eventId)) {
    return NextResponse.json({ received: true, duplicate: true }); // 200, so the provider stops retrying
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let evt: any;
  try { evt = JSON.parse(raw); } catch { return NextResponse.json({ error: "Bad JSON" }, { status: 400 }); }

  const payment = evt?.payload?.payment?.entity;
  const orderId: string | undefined = payment?.order_id ?? evt?.payload?.order?.entity?.id;
  const booking = orderId ? getBookingByOrderId(orderId) : null;
  if (!booking) {
    console.warn(`[webhook] ${evt?.event}: no booking for order ${orderId}`);
    return NextResponse.json({ received: true, ignored: true });
  }

  switch (evt.event) {
    case "payment.captured":
    case "order.paid": {
      // Safety net: the money received must equal the amount WE calculated.
      if (payment?.amount !== undefined && payment.amount !== booking.amountPaise) {
        console.error(`[webhook] amount mismatch for ${booking.id}: got ${payment.amount}, expected ${booking.amountPaise}`);
        return NextResponse.json({ received: true, ignored: true });
      }
      setStatus(booking.id, "paid", { paymentId: payment?.id });
      break;
    }
    case "payment.failed":
      setStatus(booking.id, "failed"); // never downgrades a paid booking
      break;
    default:
      break; // other events are ignored on purpose
  }
  return NextResponse.json({ received: true });
}
