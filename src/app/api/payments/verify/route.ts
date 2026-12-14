import { NextResponse } from "next/server";
import { verifyPaymentSignature } from "@/lib/razorpay";
import { getBookingByOrderId, setStatus } from "@/lib/store";

/**
 * Browser calls this after the checkout window says "success".
 * The success screen is NOT proof. Only a matching signature is.
 */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const orderId = b?.razorpay_order_id;
  const paymentId = b?.razorpay_payment_id;
  const signature = b?.razorpay_signature;
  if (![orderId, paymentId, signature].every((v) => typeof v === "string" && v.length > 0)) {
    return NextResponse.json({ error: "Missing payment details" }, { status: 400 });
  }

  const booking = getBookingByOrderId(orderId);
  if (!booking) return NextResponse.json({ error: "Unknown order" }, { status: 404 });

  // Already paid (e.g. the webhook got there first): safe to answer again. Idempotent.
  if (booking.status === "paid") {
    return NextResponse.json({ status: "paid", reference: booking.reference });
  }

  if (!verifyPaymentSignature(orderId, paymentId, signature)) {
    console.warn(`[verify] BAD signature for order ${orderId}`);
    return NextResponse.json({ error: "Payment could not be verified" }, { status: 400 });
  }

  const updated = setStatus(booking.id, "paid", { paymentId });
  return NextResponse.json({ status: updated?.status, reference: updated?.reference });
}
