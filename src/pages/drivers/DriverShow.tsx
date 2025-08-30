// src/pages/drivers/DriverShow.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Group,
  Loader,
  Paper,
  rem,
  ScrollArea,
  Select,
  Table,
  Text,
  Title,
} from "@mantine/core";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import { useAuthFetch } from "../../auth/useAuthFetch";
import { expectJson } from "../../lib/api";
import { useLocations } from "../../hooks/useLocations";
import type { Driver, Trip, Paginated, Customer } from "../../types";
import { isPaginated } from "../../types";
import { notifications } from "@mantine/notifications";

/** Normaliser absolute DRF-lenker til relative /api/... */
function normalizeApiPath(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    if (u.startsWith("http://") || u.startsWith("https://")) {
      const url = new URL(u);
      return url.pathname + url.search;
    }
  } catch {}
  return u;
}

/* ==== Dato-hjelpere (dag-basert) ==== */
function yyyyMmDd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function getToday() {
  return yyyyMmDd(new Date());
}
/** Gå én dag frem fra valgt dato; hvis ingen valgt → fra i dag */
function getNextDay(base?: string | null) {
  let d: Date;
  if (base && /^\d{4}-\d{2}-\d{2}$/.test(base)) {
    const [y, m, day] = base.split("-").map(Number);
    d = new Date(y, m - 1, day);
  } else {
    d = new Date();
  }
  d.setDate(d.getDate() + 1);
  return yyyyMmDd(d);
}

const fmtKr = (n: number | null | undefined) =>
  n == null ? "—" : new Intl.NumberFormat("no-NO").format(n) + " kr";

const InvoiceBadge = ({ v }: { v?: boolean }) =>
  v ? (
    <Badge color="teal" variant="light">
      Fakturert
    </Badge>
  ) : (
    <Badge color="gray" variant="light">
      Ikke fakturert
    </Badge>
  );

// Trip.customer kan være id, objekt eller null. Slå opp i customersById først.
type CustomerRef = number | { id: number; name?: string } | null | undefined;
function resolveCustomer(
  c: CustomerRef,
  map: Map<number, string>,
): { id: number | null; name: string } {
  if (c == null) return { id: null, name: "—" };
  if (typeof c === "object") {
    const cid = c.id ?? null;
    if (cid == null) return { id: null, name: "—" };
    const fromMap = map.get(cid);
    if (fromMap) return { id: cid, name: fromMap };
    if (c.name) return { id: cid, name: c.name };
    return { id: cid, name: `Kunde #${cid}` };
  }
  const cid = c;
  const fromMap = map.get(cid);
  return { id: cid, name: fromMap ?? `Kunde #${cid}` };
}

export default function DriverShow() {
  const { id } = useParams<{ id: string }>();
  const authFetch = useAuthFetch();
  const { logout } = useAuth();
  const { locName, loading: loadingLocations } = useLocations({
    fetchAll: true,
  });

  // Sjåfør
  const [driver, setDriver] = useState<Driver | null>(null);
  const [loadingDriver, setLoadingDriver] = useState(true);

  // Kunder for navn-oppslag
  const [customers, setCustomers] = useState<Customer[]>([]);
  const customersById = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of customers ?? []) m.set((c as any).id, (c as any).name);
    return m;
  }, [customers]);

  // Filtre
  const [date, setDate] = useState<string | null>(null); // DAG
  const [invoiceFilter, setInvoiceFilter] = useState<
    "" | "invoiced" | "not_invoiced"
  >("");

  // Turer
  const [trips, setTrips] = useState<Trip[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const [prevUrl, setPrevUrl] = useState<string | null>(null);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [tripsUrl, setTripsUrl] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [tripsError, setTripsError] = useState<string | null>(null);

  // Hent sjåfør + kunder (kun avhengig av id)
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoadingDriver(true);
      try {
        const [dRes, cRes] = await Promise.all([
          authFetch(`/api/drivers/${id}/`),
          authFetch(`/api/customers/`),
        ]);
        if ([dRes.status, cRes.status].includes(401)) return logout();

        const [d, c] = await Promise.all([expectJson(dRes), expectJson(cRes)]);
        if (!cancelled) {
          setDriver(d as Driver);
          setCustomers(
            isPaginated<Customer>(c)
              ? (c as Paginated<Customer>).results
              : (c as Customer[]),
          );
        }
      } catch (e: any) {
        notifications.show({
          color: "red",
          title: "Feil",
          message: e?.message ?? "Ukjent feil",
        });
      } finally {
        if (!cancelled) setLoadingDriver(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Bygg trips URL (avhenger av id + DAG + faktura-filter)
  useEffect(() => {
    if (!id) return;
    const qs = new URLSearchParams();
    qs.set("driver", String(id));
    if (date) qs.set("date", date);
    if (invoiceFilter === "invoiced") qs.set("invoiced", "true");
    if (invoiceFilter === "not_invoiced") qs.set("invoiced", "false");
    setTripsUrl(`/api/trips/?${qs.toString()}`);
  }, [id, date, invoiceFilter]);

  // Hent turer (avhenger av URL + refreshKey)
  useEffect(() => {
    if (!tripsUrl) return;
    let cancelled = false;
    (async () => {
      setTripsError(null);
      setLoadingTrips(true);
      try {
        const res = await authFetch(tripsUrl);
        if (res.status === 401) return logout();

        const raw = await res.text();
        let data: any;
        try {
          data = JSON.parse(raw);
        } catch {
          throw new Error(
            `HTTP ${res.status} ved ${tripsUrl}\n${raw.slice(0, 400)}`,
          );
        }

        if (!cancelled) {
          if (Array.isArray(data)) {
            setTrips(data as Trip[]);
            setCount(data.length);
            setNextUrl(null);
            setPrevUrl(null);
          } else if (isPaginated<Trip>(data as Paginated<Trip>)) {
            const r = data as Paginated<Trip>;
            setTrips(r.results);
            setCount(r.count ?? null);
            setNextUrl(normalizeApiPath(r.next));
            setPrevUrl(normalizeApiPath(r.previous));
          } else if (data && typeof data === "object" && "results" in data) {
            const r: any = data;
            const items: Trip[] = Array.isArray(r.results) ? r.results : [];
            setTrips(items);
            setCount(r.count ?? items.length ?? 0);
            setNextUrl(normalizeApiPath(r.next ?? null));
            setPrevUrl(normalizeApiPath(r.previous ?? null));
          } else {
            setTrips([]);
            setCount(0);
            setNextUrl(null);
            setPrevUrl(null);
          }
        }
      } catch (e: any) {
        const msg = e?.message ?? "Ukjent feil";
        if (!cancelled) {
          setTripsError(msg);
          setTrips([]);
          setCount(0);
          setNextUrl(null);
          setPrevUrl(null);
        }
        notifications.show({
          color: "red",
          title: "Kunne ikke hente turer",
          message: msg,
        });
      } finally {
        if (!cancelled) setLoadingTrips(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripsUrl, refreshKey]);

  const rows = useMemo(() => {
    return trips.map((t) => {
      const { id: cid, name: cname } = resolveCustomer(
        (t as any).customer,
        customersById,
      );
      return (
        <Table.Tr key={t.id}>
          <Table.Td>{t.date}</Table.Td>
          <Table.Td>{t.start_time?.slice(0, 5)}</Table.Td>
          <Table.Td>
            {cid ? <Link to={`/customers/${cid}`}>{cname}</Link> : cname}
          </Table.Td>
          <Table.Td>
            {locName(t.origin_location)} → {locName(t.destination_location)}
          </Table.Td>
          <Table.Td>
            {[t.stop1_location, t.stop2_location]
              .filter(Boolean)
              .map((id) => locName(id as number))
              .join(", ") || "—"}
          </Table.Td>
          <Table.Td>{t.pax}</Table.Td>
        </Table.Tr>
      );
    });
  }, [trips, customersById, locName]);

  return (
    <div style={{ padding: rem(16) }}>
      <Paper withBorder radius="md" shadow="sm" p="md">
        <Group justify="space-between" mb="xs">
          <Title order={3}>
            {loadingDriver
              ? "Laster …"
              : driver
                ? driver.name
                : "Ukjent sjåfør"}
          </Title>
          <Group>
            <Button
              variant="default"
              onClick={() => setRefreshKey((k) => k + 1)}
            >
              Oppdater
            </Button>
          </Group>
        </Group>

        {/* Driver-info */}
        <ScrollArea>
          <Table striped highlightOnHover>
            <Table.Tbody>
              {loadingDriver ? (
                <Table.Tr>
                  <Table.Td colSpan={2}>
                    <Group justify="center" py="md">
                      <Loader size="sm" />
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ) : driver ? (
                <>
                  <Table.Tr>
                    <Table.Th>Telefon</Table.Th>
                    <Table.Td>{(driver as any).phone ?? "—"}</Table.Td>
                  </Table.Tr>
                  <Table.Tr>
                    <Table.Th>Status</Table.Th>
                    <Table.Td>
                      {driver.active !== false ? "Aktiv" : "Inaktiv"}
                    </Table.Td>
                  </Table.Tr>
                  {(driver as any).user && (
                    <Table.Tr>
                      <Table.Th>Bruker</Table.Th>
                      <Table.Td>
                        {(driver as any).user?.username ?? "—"}
                      </Table.Td>
                    </Table.Tr>
                  )}
                </>
              ) : (
                <Table.Tr>
                  <Table.Td colSpan={2}>Sjåfør ikke funnet.</Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </ScrollArea>

        {/* Filterbar (DAG-basert) */}
        <Group px="md" py="xs" gap="sm" wrap="wrap">
          <label htmlFor="date-filter">Filtrer dato:</label>
          <input
            id="date-filter"
            type="date"
            value={date ?? ""}
            onChange={(e) => setDate(e.target.value || null)}
          />
          <Button
            size="xs"
            variant="default"
            onClick={() => setDate(getToday())}
          >
            I dag
          </Button>
          <Button
            size="xs"
            variant="default"
            onClick={() => setDate(getNextDay(date))}
          >
            Neste dag
          </Button>
          {date && (
            <Button size="xs" variant="light" onClick={() => setDate(null)}>
              Nullstill
            </Button>
          )}
        </Group>

        {/* Trips-tabell */}
        <Group px="md" py="sm">
          <Title order={4}>
            Turer for {driver?.name ?? "sjåfør"}
            {date ? ` – ${date}` : ""}
          </Title>
        </Group>

        <ScrollArea>
          <Table
            striped
            highlightOnHover
            horizontalSpacing="md"
            verticalSpacing="sm"
          >
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Dato</Table.Th>
                <Table.Th>Tid</Table.Th>
                <Table.Th>Kunde</Table.Th>
                <Table.Th>Fra → Til</Table.Th>
                <Table.Th>Stopp</Table.Th>
                <Table.Th>PAX</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {tripsError ? (
                <Table.Tr>
                  <Table.Td colSpan={6}>
                    <Text c="red">Feil: {tripsError}</Text>
                  </Table.Td>
                </Table.Tr>
              ) : loadingTrips || loadingLocations ? (
                <Table.Tr>
                  <Table.Td colSpan={9}>
                    <Group justify="center" py="md">
                      <Loader size="sm" />
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ) : rows.length ? (
                rows
              ) : (
                <Table.Tr>
                  <Table.Td colSpan={9}>
                    <Text c="dimmed">Ingen turer.</Text>
                  </Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </ScrollArea>

        {count !== null && (nextUrl || prevUrl) && (
          <Group justify="space-between" px="md" py="sm">
            <button
              disabled={!prevUrl}
              onClick={() => prevUrl && setTripsUrl(prevUrl)}
            >
              Forrige
            </button>
            <button
              disabled={!nextUrl}
              onClick={() => nextUrl && setTripsUrl(nextUrl)}
            >
              Neste
            </button>
          </Group>
        )}
      </Paper>
    </div>
  );
}
