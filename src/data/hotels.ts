export interface Hotel { id: string; name: string; city: string; pricePerNight: number } // price in rupees

// The server is the ONLY place that knows prices. The browser sends ids, never amounts.
export const hotels: Hotel[] = [
  { id: "h1", name: "Seaside Resort", city: "Goa", pricePerNight: 4500 },
  { id: "h2", name: "Business Inn", city: "Pune", pricePerNight: 3200 },
  { id: "h3", name: "Himalaya Retreat", city: "Manali", pricePerNight: 6000 },
];

export const findHotel = (id: string) => hotels.find((h) => h.id === id);
