import { NextResponse } from "next/server";
import { getBooking, publicView } from "@/lib/store";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const booking = getBooking(params.id);
  if (!booking) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(publicView(booking));
}
