// src/pages/customers/CustomerShow.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Group,
  Loader,
  ScrollArea,
  Select,
  Table,
  Text,
  Title,
} from "@mantine/core";
import { useParams } from "react-router-dom";
import { api } from "../../lib/api";
import type { Trip, Paginated } from "../../types";
import { isPaginated } from "../../types";
import { useLocations } from "../../hooks/useLocations";
import CustomerInvoiceActions from "../../components/customers/CustomerInvoiceActions"; // du lager denne

export type Customer = {
  id: number;
  name: string;
  orgnr?: string | null;
  invoice_email?: string | null;
};

const fmtKr = (n: number | null | undefined) =>
  n == null ? "—" : new Intl.NumberFormat("no-NO").format(n) + " kr";

// Helpers for month strings: "YYYY-MM"
function fmtMonth(d: Date) {
  const y = d.getFullYear();
  const m = d.getMonth() + 1; // 0-based -> 1-based
  return `${y}-${String(m).padStart(2, "0")}`;
}
function getThisMonth() {
  return fmtMonth(new Date());
}
function getPrevMonth(base?: string | null) {
  let y: number, m: number;
  if (base && /^\d{4}-\d{2}$/.test(base)) {
    const [ys, ms] = base.split("-");
    y = Number(ys);
    m = Number(ms);
  } else {
    const now = new Date();
    y = now.getFullYear();
    m = now.getMonth() + 1;
  }
  const d = new Date(y, m - 2, 1); // en måned tilbake
  return fmtMonth(d);
}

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

/** Bygg URL for kundens turer (med måned + faktura-filter) */
function buildCustomerTripsUrl(
  customerId: number | string,
  month: string | null,
  invoiceFilter: "" | "invoiced" | "not_invoiced",
) {
  const qs = new URLSearchParams();
  qs.set("customer", String(customerId));
  if (month) qs.set("month", month);
  if (invoiceFilter === "invoiced") qs.set("invoiced", "true");
  if (invoiceFilter === "not_invoiced") qs.set("invoiced", "false");
  return `/api/trips/?${qs.toString()}`;
}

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

export default function CustomerShow() {
  const { id } = useParams<{ id: string }>();

  // Kunde
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loadingCustomer, setLoadingCustomer] = useState(true);

  // Måned-filter (format "YYYY-MM"), null = ingen filter
  const [month, setMonth] = useState<string | null>(null);

  // Faktura-filter
  const [invoiceFilter, setInvoiceFilter] = useState<
    "" | "invoiced" | "not_invoiced"
  >("");

  // Turer for kunde
  const [trips, setTrips] = useState<Trip[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const [prevUrl, setPrevUrl] = useState<string | null>(null);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [tripsUrl, setTripsUrl] = useState<string | null>(
    id ? buildCustomerTripsUrl(id, month, invoiceFilter) : null,
  );

  // NY: nøkkel for å tvinge refetch uten å endre URL
  const [refreshKey, setRefreshKey] = useState(0);

  // Lokasjoner via hook (navnoppslag for Fra/Til/Stopp)
  const { locName, loading: loadingLocations } = useLocations({
    fetchAll: true,
  });

  // Hent kunde
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoadingCustomer(true);
      try {
        const res = await api<Customer>(`/api/customers/${id}/`);
        if (!cancelled) setCustomer(res);
      } finally {
        if (!cancelled) setLoadingCustomer(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Bygg URL når måned/faktura-filter endres
  useEffect(() => {
    if (!id) return;
    setTripsUrl(buildCustomerTripsUrl(id, month, invoiceFilter));
  }, [id, month, invoiceFilter]);

  // Hent turer (robust for paginert og ren array)
  useEffect(() => {
    if (!tripsUrl) return;
    let cancelled = false;
    (async () => {
      setLoadingTrips(true);
      try {
        const res = await api<unknown>(tripsUrl);
        if (cancelled) return;

        if (Array.isArray(res)) {
          setTrips(res as Trip[]);
          setCount((res as Trip[]).length);
          setNextUrl(null);
          setPrevUrl(null);
        } else if (isPaginated<Trip>(res as Paginated<Trip>)) {
          const r = res as Paginated<Trip>;
          setTrips(r.results);
          setCount(r.count);
          setNextUrl(normalizeApiPath(r.next));
          setPrevUrl(normalizeApiPath(r.previous));
        } else if (
          res &&
          typeof res === "object" &&
          "results" in (res as any)
        ) {
          const r: any = res;
          const items: Trip[] = Array.isArray(r.results) ? r.results : [];
          setTrips(items);
          setCount(r.count ?? items.length);
          setNextUrl(normalizeApiPath(r.next ?? null));
          setPrevUrl(normalizeApiPath(r.previous ?? null));
        } else {
          setTrips([]);
          setCount(0);
          setNextUrl(null);
          setPrevUrl(null);
        }
      } finally {
        if (!cancelled) setLoadingTrips(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // ⬇️ legg refreshKey som avhengighet, så vi kan trigge refetch uten å endre URL
  }, [tripsUrl, refreshKey]);

  const tripRows = useMemo(() => {
    return trips.map((t) => (
      <Table.Tr key={t.id}>
        <Table.Td>{t.date}</Table.Td>
        <Table.Td>{t.start_time?.slice(0, 5)}</Table.Td>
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
        <Table.Td>{fmtKr(t.price)}</Table.Td>
        <Table.Td>
          <InvoiceBadge v={t.invoiced} />
        </Table.Td>
        <Table.Td>{t.status}</Table.Td>
      </Table.Tr>
    ));
  }, [trips, locName]);

  return (
    <>
      <Group justify="space-between" px="md" py="sm">
        <Title order={3}>
          {loadingCustomer
            ? "Laster ..."
            : customer
              ? customer.name
              : "Ukjent kunde"}
        </Title>
      </Group>

      {/* Kunde-info */}
      <ScrollArea>
        <Table striped highlightOnHover>
          <Table.Tbody>
            {loadingCustomer ? (
              <Table.Tr>
                <Table.Td colSpan={2}>
                  <Group justify="center" py="md">
                    <Loader size="sm" />
                  </Group>
                </Table.Td>
              </Table.Tr>
            ) : customer ? (
              <>
                <Table.Tr>
                  <Table.Th>Org.nr</Table.Th>
                  <Table.Td>{customer.orgnr || "—"}</Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Th>Faktura e-post</Table.Th>
                  <Table.Td>{customer.invoice_email || "—"}</Table.Td>
                </Table.Tr>
              </>
            ) : (
              <Table.Tr>
                <Table.Td colSpan={2}>Kunde ikke funnet.</Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </ScrollArea>

      {/* Filterbar */}
      <Group px="md" py="xs" gap="sm" wrap="wrap">
        <label htmlFor="month-filter">Filtrer måned:</label>
        <input
          id="month-filter"
          type="month"
          value={month ?? ""}
          onChange={(e) => setMonth(e.target.value || null)}
        />
        <Button
          size="xs"
          variant="default"
          onClick={() => setMonth(getThisMonth())}
        >
          Denne måneden
        </Button>
        <Button
          size="xs"
          variant="default"
          onClick={() => setMonth(getPrevMonth(month))}
        >
          Forrige måned
        </Button>
        {month && (
          <Button size="xs" variant="light" onClick={() => setMonth(null)}>
            Nullstill
          </Button>
        )}

        {/* Faktura-filter */}
        <Select
          label="Faktura"
          data={[
            { value: "", label: "Alle" },
            { value: "invoiced", label: "Fakturert" },
            { value: "not_invoiced", label: "Ikke fakturert" },
          ]}
          value={invoiceFilter}
          onChange={(v) => setInvoiceFilter((v as any) ?? "")}
          allowDeselect={false}
          style={{ minWidth: 180 }}
        />

        {/* Bulk-aksjoner for valgt måned */}
        <CustomerInvoiceActions
          customerId={Number(id)}
          month={month ?? ""}
          onDone={() => {
            // ⬅️ NØKKEL: tving refetch uten å endre URL
            setRefreshKey((k) => k + 1);
          }}
        />
      </Group>

      {/* Turer */}
      <Group px="md" py="sm">
        <Title order={4}>
          Turer for {customer?.name ?? "kunde"}
          {month ? ` – ${month}` : ""}
        </Title>
      </Group>

      <ScrollArea>
        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Dato</Table.Th>
              <Table.Th>Tid</Table.Th>
              <Table.Th>Fra → Til</Table.Th>
              <Table.Th>Stopp</Table.Th>
              <Table.Th>PAX</Table.Th>
              <Table.Th>Pris</Table.Th>
              <Table.Th>Faktura</Table.Th>
              <Table.Th>Status</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {loadingTrips || loadingLocations ? (
              <Table.Tr>
                <Table.Td colSpan={8}>
                  <Group justify="center" py="md">
                    <Loader size="sm" />
                  </Group>
                </Table.Td>
              </Table.Tr>
            ) : tripRows.length ? (
              tripRows
            ) : (
              <Table.Tr>
                <Table.Td colSpan={8}>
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
    </>
  );
}
