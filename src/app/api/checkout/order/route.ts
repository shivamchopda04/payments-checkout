import { NextResponse } from "next/server";
import { findHotel } from "@/data/hotels";
import { getConfig } from "@/lib/config";
import { createProviderOrder } from "@/lib/razorpay";
import { attachOrder, createBooking, newBookingId } from "@/lib/store";

/**
 * Create order. The browser sends ONLY { hotelId, nights }.
 * Any "amount" the browser might send is ignored: the server calculates the price.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const hotelId = typeof body?.hotelId === "string" ? body.hotelId : "";
  const nights = body?.nights;

  const hotel = findHotel(hotelId);
  if (!hotel) return NextResponse.json({ error: "Unknown hotel" }, { status: 400 });
  if (!Number.isInteger(nights) || nights < 1 || nights > 30) {
    return NextResponse.json({ error: "Nights must be a whole number from 1 to 30" }, { status: 400 });
  }

  const amountPaise = hotel.pricePerNight * nights * 100; // e.g. 4500 x 3 x 100 = 1,350,000 paise = Rs 13,500
  const bookingId = newBookingId();

  try {
    const order = await createProviderOrder({
      amountPaise,
      receipt: bookingId,
      notes: { hotelId: hotel.id, nights: String(nights) },
    });
    createBooking({
      id: bookingId, hotelId: hotel.id, hotelName: hotel.name, nights,
      amountPaise, currency: order.currency, orderId: order.id,
    });
    attachOrder(bookingId, order.id);
    return NextResponse.json({
      bookingId,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: getConfig().keyId, // public key id only. The secret never leaves the server.
      hotelName: hotel.name,
      nights,
    });
  } catch (err) {
    console.error("[order] failed:", err); // details stay in the server log
    return NextResponse.json({ error: "Could not start the payment. Please try again." }, { status: 502 });
  }
}
