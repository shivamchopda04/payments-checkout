import Link from "next/link";
import { hotels } from "@/data/hotels";

export default function Home() {
  return (
    <>
      <h1>Choose a hotel</h1>
      {hotels.map((h) => (
        <div className="card row" key={h.id}>
          <div>
            <b>{h.name}</b>, {h.city}
            <div className="muted">Rs {h.pricePerNight.toLocaleString("en-IN")} per night</div>
          </div>
          <Link className="btn" href={`/checkout/${h.id}`}>Book</Link>
        </div>
      ))}
      <p className="muted">Sandbox mode: no real money moves. Use Razorpay test cards or UPI IDs.</p>
    </>
  );
}
