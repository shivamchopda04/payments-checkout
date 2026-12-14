import { notFound } from "next/navigation";
import { getBooking } from "@/lib/store";

export const dynamic = "force-dynamic"; // always read the latest status

export default function BookingPage({ params }: { params: { id: string } }) {
  const b = getBooking(params.id);
  if (!b) notFound();
  return (
    <div className="card">
      <h1>Booking {b.reference}</h1>
      <p><span className={`badge ${b.status}`}>{b.status}</span></p>
      <p>{b.hotelName}, {b.nights} night(s)</p>
      <p>Amount: Rs {(b.amountPaise / 100).toLocaleString("en-IN")}</p>
    </div>
  );
}
