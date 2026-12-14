import { NextResponse } from "next/server";
import { getBooking, setStatus } from "@/lib/store";

/**
 * Browser tells us the customer failed or closed the payment window.
 * This is only a HINT (anyone can send it), so it can never mark a booking paid
 * and can never undo a paid booking. The webhook is the trusted source.
 */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const bookingId = typeof b?.bookingId === "string" ? b.bookingId : "";
  const outcome = b?.outcome;
  if (outcome !== "failed" && outcome !== "cancelled") {
    return NextResponse.json({ error: "Invalid outcome" }, { status: 400 });
  }
  const booking = getBooking(bookingId);
  if (!booking) return NextResponse.json({ error: "Unknown booking" }, { status: 404 });
  const updated = setStatus(booking.id, outcome);
  return NextResponse.json({ status: updated?.status });
}
