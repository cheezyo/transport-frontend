// src/types.ts

export type Location = { id: number; name: string; address?: string | null };
export type Customer = {
  id: number;
  name: string;
  orgnr?: string | null;
  invoice_email?: string | null;
};

export type Driver = {
  id: number;
  name: string;
  active?: boolean; // valgfri: backend kan mangle dette feltet
  user?: number | null; // valgfri: hvis du kobler Driver->User
};

export type DriverLite = { id: number; name: string | null };
export type UserLite = { id: number; username: string };

export type TripStatus = "unassigned" | "assigned" | "exception";

export type Trip = {
  id: number;
  date: string;
  start_time: string;
  pax: number;
  price: number | null;
  status: TripStatus;
  origin_location: number;
  destination_location: number;
  stop1_location?: number | null;
  stop2_location?: number | null;
  current_driver?: DriverLite | null;
  flight_number?: string | null;
  po_number?: string | null;
  // Faktura
  invoiced?: boolean; // optional for robusthet
  invoiced_at?: string | null;
  invoiced_by?: UserLite | null;

  // Kunde kan komme som id eller embedded objekt fra backend
  customer?: number | Customer | null;
};

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export function isPaginated<T>(d: any): d is Paginated<T> {
  return (
    d && typeof d === "object" && "results" in d && Array.isArray(d.results)
  );
}
