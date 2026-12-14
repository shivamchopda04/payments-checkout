import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export type BookingStatus = "pending" | "paid" | "failed" | "cancelled" | "expired";

export interface Booking {
  id: string;
  reference: string; // shown to the customer, e.g. BK-7F3K2A
  hotelId: string;
  hotelName: string;
  nights: number;
  amountPaise: number;
  currency: string;
  orderId: string;
  status: BookingStatus;
  paymentId?: string;
  createdAt: number;
  updatedAt: number;
  paidAt?: number;
}

interface Db { bookings: Record<string, Booking>; events: string[] }

// Tiny JSON-file "database" so the assignment needs no DB setup. Swap for a real DB in production.
const FILE = path.join(process.cwd(), ".data", "bookings.json");
const EXPIRY_MS = 15 * 60 * 1000; // stretch: unpaid orders expire after 15 minutes

function read(): Db {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")) as Db; }
  catch { return { bookings: {}, events: [] }; }
}
function write(db: Db) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}

export function newBookingId() {
  return "bk_" + crypto.randomBytes(6).toString("hex");
}
function newReference() {
  return "BK-" + crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 6);
}

export function createBooking(
  b: Omit<Booking, "reference" | "status" | "createdAt" | "updatedAt" | "orderId"> & { orderId?: string }
): Booking {
  const db = read();
  const now = Date.now();
  const booking: Booking = { ...b, orderId: b.orderId ?? "", reference: newReference(), status: "pending", createdAt: now, updatedAt: now };
  db.bookings[booking.id] = booking;
  write(db);
  return booking;
}

function expireIfNeeded(db: Db, b: Booking): Booking {
  if (b.status === "pending" && Date.now() - b.createdAt > EXPIRY_MS) {
    b.status = "expired";
    b.updatedAt = Date.now();
    write(db);
  }
  return b;
}

export function getBooking(id: string): Booking | null {
  const db = read();
  const b = db.bookings[id];
  return b ? expireIfNeeded(db, b) : null;
}

export function getBookingByOrderId(orderId: string): Booking | null {
  const db = read();
  const b = Object.values(db.bookings).find((x) => x.orderId === orderId);
  return b ? expireIfNeeded(db, b) : null;
}

export function attachOrder(id: string, orderId: string) {
  const db = read();
  if (!db.bookings[id]) return;
  db.bookings[id].orderId = orderId;
  db.bookings[id].updatedAt = Date.now();
  write(db);
}

/**
 * Move a booking to a new status.
 * Rule: "paid" is final. Nothing can downgrade it (a late "failed" message must not undo a verified payment).
 * Only call with next="paid" AFTER a server-side signature check.
 */
export function setStatus(id: string, next: BookingStatus, extra: Partial<Booking> = {}): Booking | null {
  const db = read();
  const b = db.bookings[id];
  if (!b) return null;
  if (b.status === "paid" && next !== "paid") return b;
  b.status = next;
  b.updatedAt = Date.now();
  if (next === "paid" && !b.paidAt) b.paidAt = Date.now();
  Object.assign(b, extra);
  write(db);
  return b;
}

/** Idempotency for webhooks: returns false if this event id was already processed. */
export function claimEvent(eventId: string): boolean {
  const db = read();
  if (db.events.includes(eventId)) return false;
  db.events.push(eventId);
  if (db.events.length > 1000) db.events = db.events.slice(-1000);
  write(db);
  return true;
}

/** Only what the browser needs. No secrets. */
export function publicView(b: Booking) {
  return {
    id: b.id, reference: b.reference, hotelName: b.hotelName, nights: b.nights,
    amountPaise: b.amountPaise, currency: b.currency, status: b.status,
  };
}
