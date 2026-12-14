import { notFound } from "next/navigation";
import { findHotel } from "@/data/hotels";
import CheckoutClient from "@/components/CheckoutClient";

export default function CheckoutPage({ params }: { params: { hotelId: string } }) {
  const hotel = findHotel(params.hotelId);
  if (!hotel) notFound();
  return <CheckoutClient hotel={hotel} />;
}
