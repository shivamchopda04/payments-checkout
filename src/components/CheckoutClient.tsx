"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { loadCheckoutScript } from "@/lib/loadCheckout";
import type { Hotel } from "@/data/hotels";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare global { interface Window { Razorpay?: any } }

type UiState = "ready" | "processing" | "success" | "failed" | "cancelled" | "pending";

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export default function CheckoutClient({ hotel }: { hotel: Hotel }) {
  const [nights, setNights] = useState(2);
  const [state, setState] = useState<UiState>("ready");
  const [message, setMessage] = useState("");
  const [reference, setReference] = useState("");
  const [bookingId, setBookingId] = useState("");
  const completed = useRef(false); // payment handler already ran
  const failedInside = useRef(false); // provider reported a failed attempt

  const estimate = hotel.pricePerNight * (Number.isFinite(nights) ? nights : 0);

  async function pay() {
    if (state === "processing") return; // Pay is disabled while processing (no double charge)
    setState("processing");
    setMessage("");
    completed.current = false;
    failedInside.current = false;

    // 1. Server creates the order. Each click makes a FRESH order, so "Try again" is safe.
    let order;
    try {
      const res = await post("/api/checkout/order", { hotelId: hotel.id, nights });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not start payment");
      order = data;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not start payment");
      setState("failed");
      return;
    }
    setBookingId(order.bookingId);

    // 2. Open the provider's hosted checkout.
    if (!(await loadCheckoutScript()) || !window.Razorpay) {
      await post("/api/payments/report", { bookingId: order.bookingId, outcome: "failed" });
      setMessage("The payment window could not be loaded.");
      setState("failed");
      return;
    }
    const rzp = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: "Trips Hotels",
      description: `${order.hotelName}, ${order.nights} night(s)`,
      theme: { color: "#0284c7" },
      handler: (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
        onPaid(order.bookingId, r),
      modal: { ondismiss: () => onDismiss(order.bookingId) },
    });
    rzp.on("payment.failed", () => { failedInside.current = true; });
    rzp.open();
  }

  // 3. Browser sends the result + signature. The SERVER decides if it is real.
  async function onPaid(id: string, r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
    completed.current = true;
    setState("processing");
    try {
      const res = await post("/api/payments/verify", r);
      const data = await res.json();
      if (res.ok && data.status === "paid") {
        setReference(data.reference);
        setState("success");
      } else if (res.status === 400) {
        setMessage("We could not verify this payment. If money was deducted, it will be handled by our team.");
        setState("failed");
      } else {
        throw new Error("verify unavailable");
      }
    } catch {
      // Network problem or server error after paying: do NOT say failed. Show pending and poll.
      setState("pending");
      void poll(id);
    }
  }

  async function onDismiss(id: string) {
    if (completed.current) return;
    const outcome = failedInside.current ? "failed" : "cancelled";
    await post("/api/payments/report", { bookingId: id, outcome }).catch(() => {});
    setMessage("");
    setState(outcome);
  }

  // Pending: the webhook may confirm it a moment later.
  async function poll(id: string) {
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      try {
        const b = await (await fetch(`/api/bookings/${id}`)).json();
        if (b.status === "paid") { setReference(b.reference); setState("success"); return; }
        if (b.status === "failed") { setState("failed"); return; }
      } catch { /* keep trying */ }
    }
  }

  if (state === "success") {
    return (
      <div className="card state">
        <p className="big">&#10003;</p>
        <h2>Booking confirmed</h2>
        <p>Your reference number is <b>{reference}</b></p>
        {bookingId && <Link className="btn" href={`/booking/${bookingId}`}>View booking</Link>}
      </div>
    );
  }
  if (state === "failed") {
    return (
      <div className="card state">
        <p className="big">&#10007;</p>
        <h2>Payment did not go through</h2>
        {message && <p className="muted">{message}</p>}
        <button onClick={() => { setState("ready"); setMessage(""); }}>Try again</button>
      </div>
    );
  }
  if (state === "cancelled") {
    return (
      <div className="card state">
        <h2>You closed the payment</h2>
        <p className="muted">No money was taken.</p>
        <button className="secondary" onClick={() => setState("ready")}>Back to cart</button>
      </div>
    );
  }
  if (state === "pending") {
    return (
      <div className="card state">
        <h2>Payment pending</h2>
        <p>Confirming payment. Do not pay again. We will email you.</p>
        {bookingId && <Link className="btn secondary" href={`/booking/${bookingId}`}>Check booking status</Link>}
      </div>
    );
  }

  return (
    <div className="card">
      <h1>{hotel.name}, {hotel.city}</h1>
      <p>Rs {hotel.pricePerNight.toLocaleString("en-IN")} per night</p>
      <label>Nights{" "}
        <input type="number" min={1} max={30} value={nights} disabled={state === "processing"}
          onChange={(e) => setNights(Number(e.target.value))} />
      </label>
      <p>Estimated total: <b>Rs {estimate.toLocaleString("en-IN")}</b></p>
      <p className="muted">Display only. The final amount is calculated on our server.</p>
      <button onClick={pay} disabled={state === "processing"}>
        {state === "processing" ? "Processing..." : "Pay now"}
      </button>
    </div>
  );
}
