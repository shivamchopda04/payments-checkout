"use client";
import { useState } from "react";
import { loadCheckoutScript } from "@/lib/loadCheckout";
import type { Hotel } from "@/data/hotels";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare global { interface Window { Razorpay?: any } }

export default function CheckoutClient({ hotel }: { hotel: Hotel }) {
  const [nights, setNights] = useState(2);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function pay() {
    setBusy(true);
    setMessage("");
    // 1. Ask OUR server to create the order. We send ids and quantities, never an amount.
    const res = await fetch("/api/checkout/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hotelId: hotel.id, nights }),
    });
    const order = await res.json();
    if (!res.ok) { setMessage(order.error ?? "Could not start payment"); setBusy(false); return; }

    // 2. Open the provider's hosted checkout with the order id.
    if (!(await loadCheckoutScript())) { setMessage("Could not load the payment window"); setBusy(false); return; }
    const rzp = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: "Trips Hotels",
      description: `${order.hotelName}, ${order.nights} night(s)`,
      handler: () => { setMessage("Payment window completed. Verification comes in Task B."); setBusy(false); },
      modal: { ondismiss: () => { setMessage("Payment window closed."); setBusy(false); } },
    });
    rzp.open();
  }

  return (
    <div className="card">
      <h1>{hotel.name}, {hotel.city}</h1>
      <p>Rs {hotel.pricePerNight.toLocaleString("en-IN")} per night</p>
      <label>Nights{" "}
        <input type="number" min={1} max={30} value={nights} onChange={(e) => setNights(Number(e.target.value))} />
      </label>
      <p className="muted">The final amount is calculated on our server.</p>
      <button onClick={pay} disabled={busy}>{busy ? "Processing..." : "Pay now"}</button>
      {message && <p>{message}</p>}
    </div>
  );
}
