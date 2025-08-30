// src/pages/Trips.tsx
import React, { useEffect, useMemo, useState } from "react";
import TripForm from "../components/trips/TripForm";
import TripFilters from "../components/trips/TripFilters";
import TripTable from "../components/trips/TripTable";
import { useAuth } from "../auth/AuthProvider";
import { useAuthFetch } from "../auth/useAuthFetch";
import { expectJson } from "../lib/api";
import { useLocations } from "../hooks/useLocations";
import {
  Paper,
  Group,
  Button,
  Text,
  Badge,
  Loader,
  Stack,
  rem,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";

import {
  Location,
  Customer,
  Driver,
  Trip,
  Paginated,
  isPaginated,
} from "../types";

/* Utils */
function buildTripsUrl(params: {
  date?: string;
  status?: "" | "unassigned" | "assigned" | "exception";
  driverId?: string;
  month?: string; // "YYYY-MM"
  week?: string; // "YYYY-W##"
  invoiceFilter?: "" | "invoiced" | "not_invoiced";
}) {
  const qs = new URLSearchParams();
  if (params.date) qs.set("date", params.date);
  if (params.status) qs.set("status", params.status);
  if (params.driverId) qs.set("driver", params.driverId);
  if (params.month) qs.set("month", params.month);
  else if (params.week) qs.set("week", params.week);
  if (params.invoiceFilter === "invoiced") qs.set("invoiced", "true");
  if (params.invoiceFilter === "not_invoiced") qs.set("invoiced", "false");
  const s = qs.toString();
  return `/api/trips/${s ? `?${s}` : ""}`; // trailing slash er viktig
}

/** Gjør absolute DRF-URLer om til relative /api/...  Behold querystring. */
function normalizeApiPath(u: string): string {
  try {
    if (u.startsWith("http://") || u.startsWith("https://")) {
      const url = new URL(u);
      return url.pathname + url.search; // dropp origin
    }
  } catch {}
  return u;
}

const statusBadge = (s: Trip["status"]) =>
  s === "assigned" ? (
    <Badge color="green" variant="light">
      Tildelt
    </Badge>
  ) : s === "exception" ? (
    <Badge color="red" variant="light">
      Avvik
    </Badge>
  ) : (
    <Badge color="yellow" variant="light">
      Ikke tildelt
    </Badge>
  );

export default function TripsPage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);

  // Filtre
  const [date, setDate] = useState<string>("");
  const [status, setStatus] = useState<"" | Trip["status"]>("");
  const [driverId, setDriverId] = useState<string>("");
  const [month, setMonth] = useState<string>(""); // "YYYY-MM"
  const [week, setWeek] = useState<string>(""); // "YYYY-W##"
  const [invoiceFilter, setInvoiceFilter] = useState<
    "" | "invoiced" | "not_invoiced"
  >("");

  // Paginering
  const [count, setCount] = useState<number | null>(null);
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const [prevUrl, setPrevUrl] = useState<string | null>(null);

  // UI
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);

  const authFetch = useAuthFetch();
  const { logout } = useAuth();

  // Lokasjonsnavn via hook
  const { locName } = useLocations();

  const customersById = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of customers ?? []) m.set(c.id, c.name);
    return m;
  }, [customers]);

  // Init: hent støtte-data og første tur-lookup
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [locRes, drRes, cuRes] = await Promise.all([
          authFetch("/api/locations/"),
          authFetch("/api/drivers/"),
          authFetch("/api/customers/"),
        ]);
        if ([locRes.status, drRes.status, cuRes.status].includes(401))
          return logout();

        const [locJson, drJson, cuJson] = await Promise.all([
          expectJson(locRes),
          expectJson(drRes),
          expectJson(cuRes),
        ]);

        setLocations(
          isPaginated<Location>(locJson) ? locJson.results : locJson,
        );
        setDrivers(
          (isPaginated<Driver>(drJson) ? drJson.results : drJson).filter(
            (d) => d.active !== false,
          ),
        );
        setCustomers(isPaginated<Customer>(cuJson) ? cuJson.results : cuJson);
      } catch (e: any) {
        notifications.show({
          color: "red",
          title: "Kunne ikke hente støtte-data",
          message: e?.message ?? "Ukjent feil",
        });
      } finally {
        setLoading(false);
      }
      await loadTrips(); // første last av turer
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadTrips(urlOverride?: string) {
    setLoading(true);
    let reqUrl = "";
    try {
      const baseUrl = urlOverride
        ? normalizeApiPath(urlOverride)
        : buildTripsUrl({ date, status, driverId, month, week, invoiceFilter });

      reqUrl = normalizeApiPath(baseUrl); // sikkerhet: alltid relativ /api/...
      console.debug("Fetching trips:", reqUrl);

      const res = await authFetch(reqUrl);

      if (res.status === 401) return logout();

      // Prøv å lese JSON, men gi bedre feilmelding hvis backend returnerer HTML/feilsider
      const rawText = await res.text();
      let data: any;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          `HTTP ${res.status} ved ${reqUrl}\n${rawText.slice(0, 400)}`,
        );
      }

      if (Array.isArray(data)) {
        setTrips(data as Trip[]);
        setCount(data.length);
        setNextUrl(null);
        setPrevUrl(null);
      } else if (isPaginated<Trip>(data)) {
        setTrips(data.results);
        setCount(data.count ?? null);
        setNextUrl(data.next ? normalizeApiPath(data.next) : null);
        setPrevUrl(data.previous ? normalizeApiPath(data.previous) : null);
      } else if (data && typeof data === "object" && "results" in data) {
        const items: Trip[] = Array.isArray(data.results) ? data.results : [];
        setTrips(items);
        setCount(data.count ?? items.length ?? 0);
        setNextUrl(data.next ? normalizeApiPath(data.next) : null);
        setPrevUrl(data.previous ? normalizeApiPath(data.previous) : null);
      } else {
        setTrips([]);
        setCount(0);
        setNextUrl(null);
        setPrevUrl(null);
      }
    } catch (e: any) {
      notifications.show({
        color: "red",
        title: "Kunne ikke hente turer",
        message: (e?.message ?? "Ukjent feil").slice(0, 400),
      });
      setTrips([]);
      setCount(0);
      setNextUrl(null);
      setPrevUrl(null);
      console.error("Trips fetch error @", reqUrl, e);
    } finally {
      setLoading(false);
    }
  }

  async function createLocation(name: string) {
    try {
      const res = await authFetch("/api/locations/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error(await res.text());
      const loc: Location = await res.json();
      setLocations((prev) => [...prev, loc]);
      notifications.show({
        color: "green",
        title: "Lokasjon opprettet",
        message: `«${loc.name}»`,
      });
      return loc;
    } catch (e: any) {
      notifications.show({
        color: "red",
        title: "Kunne ikke opprette lokasjon",
        message: e?.message ?? "Ukjent feil",
      });
      throw e;
    }
  }

  async function createTrip(payload: any) {
    try {
      const res = await authFetch("/api/trips/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) return logout();
      if (!res.ok) throw new Error(await res.text());

      await loadTrips();
      notifications.show({
        color: "green",
        title: "Tur opprettet",
        message: "Turen ble lagt til.",
      });
    } catch (e: any) {
      notifications.show({
        color: "red",
        title: "Kunne ikke opprette tur",
        message: e?.message ?? "Ukjent feil (sjekk prisregler/prisplan).",
      });
    }
  }

  async function assignDriver(tripId: number, newDriverId: number | null) {
    setSavingId(tripId);
    try {
      const url =
        newDriverId == null
          ? `/api/trips/${tripId}/unassign_driver/`
          : `/api/trips/${tripId}/assign_driver/`;
      const res = await authFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body:
          newDriverId == null
            ? undefined
            : JSON.stringify({ driver_id: newDriverId }),
      });
      if (res.status === 401) return logout();
      if (!res.ok) throw new Error(await res.text());
      setTrips((prev) =>
        prev.map((t) =>
          t.id === tripId
            ? {
                ...t,
                status: newDriverId == null ? "unassigned" : "assigned",
                current_driver:
                  newDriverId == null
                    ? null
                    : {
                        id: newDriverId,
                        name:
                          drivers.find((d) => d.id === newDriverId)?.name ??
                          null,
                      },
              }
            : t,
        ),
      );
      notifications.show({
        color: "green",
        title: "Lagret",
        message:
          newDriverId == null
            ? "Fjernet tildeling"
            : `Tildelt ${drivers.find((d) => d.id === newDriverId)?.name ?? "sjåfør"}`,
      });
    } catch (e: any) {
      notifications.show({
        color: "red",
        title: "Feil ved tildeling",
        message: e?.message ?? "Ukjent feil",
      });
    } finally {
      setSavingId(null);
    }
  }

  // Toggle fakturastatus for én tur
  async function toggleInvoice(tripId: number, next: boolean) {
    try {
      const res = await authFetch(`/api/trips/${tripId}/set_invoiced/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiced: next }),
      });
      if (res.status === 401) return logout();
      if (!res.ok) throw new Error(await res.text());
      const updated: Trip = await expectJson(res);

      setTrips((prev) =>
        prev.map((t) =>
          t.id === tripId
            ? {
                ...t,
                invoiced: updated.invoiced ?? next,
                invoiced_at:
                  updated.invoiced_at ??
                  (next ? new Date().toISOString() : null),
                invoiced_by: updated.invoiced_by ?? null,
              }
            : t,
        ),
      );

      notifications.show({
        color: "green",
        title: "Lagret",
        message: next ? "Merket som fakturert" : "Fakturert-status fjernet",
      });
    } catch (e: any) {
      notifications.show({
        color: "red",
        title: "Kunne ikke oppdatere fakturastatus",
        message: e?.message ?? "Ukjent feil",
      });
    }
  }

  return (
    <div style={{ padding: rem(16) }}>
      <Paper withBorder radius="md" shadow="sm">
        <TripForm
          customers={customers}
          drivers={drivers}
          locations={locations}
          onCreate={createTrip}
          onCreateLocation={createLocation}
        />

        <Stack gap="xs" px="md" pb="md">
          <TripFilters
            date={date}
            setDate={setDate}
            status={status}
            setStatus={setStatus}
            driverId={driverId}
            setDriverId={setDriverId}
            drivers={drivers}
            month={month}
            setMonth={setMonth}
            week={week}
            setWeek={setWeek}
            invoiceFilter={invoiceFilter}
            setInvoiceFilter={setInvoiceFilter}
            onApply={() =>
              loadTrips(
                buildTripsUrl({
                  date,
                  status,
                  driverId,
                  month,
                  week,
                  invoiceFilter,
                }),
              )
            }
            onReset={() => {
              setDate("");
              setStatus("");
              setDriverId("");
              setMonth("");
              setWeek("");
              setInvoiceFilter("");
              loadTrips("/api/trips/");
            }}
          />
        </Stack>

        {loading ? (
          <Stack align="center" py="xl">
            <Loader />
            <Text c="dimmed" size="sm">
              Laster…
            </Text>
          </Stack>
        ) : trips.length === 0 ? (
          <Text c="dimmed" px="md" pb="md">
            Ingen turer for dette filteret.
          </Text>
        ) : (
          <>
            <h3>Turer</h3>
            <TripTable
              trips={trips}
              drivers={drivers}
              customersById={customersById}
              savingId={savingId}
              locName={locName}
              onAssign={(tripId, dId) => assignDriver(tripId, dId)}
              onToggleInvoice={toggleInvoice}
              count={count}
              nextUrl={nextUrl}
              prevUrl={prevUrl}
              onNext={() => nextUrl && loadTrips(nextUrl)}
              onPrev={() => prevUrl && loadTrips(prevUrl)}
            />
          </>
        )}
      </Paper>
    </div>
  );
}
