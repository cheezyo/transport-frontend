import React from "react";
import {
  Badge,
  Box,
  Group,
  Loader,
  Paper,
  ScrollArea,
  Table,
  Text,
} from "@mantine/core";
import { useAuthFetch } from "../auth/useAuthFetch";
import { isPaginated } from "../types";
import type { Trip, Customer } from "../types";
import FlightEta from "../components/trips/FlightEta";
import { useLocations } from "../hooks/useLocations";

// ---------- utils ----------
function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const REFRESH_MS = 30_000; // 30 sek

export default function DisplayBoard() {
  const authFetch = useAuthFetch();
  const { locName } = useLocations();

  const [trips, setTrips] = React.useState<Trip[] | null>(null);
  const [customers, setCustomers] = React.useState<Customer[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [lastUpdated, setLastUpdated] = React.useState<Date | null>(null);
  const [now, setNow] = React.useState(new Date());

  // Kunder map
  const customersById = React.useMemo(() => {
    const m = new Map<number, string>();
    for (const c of customers ?? []) m.set(c.id, c.name);
    return m;
  }, [customers]);

  // Levende klokke
  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(t);
  }, []);

  const customerName = (c: any): string => {
    if (!c) return "—";
    if (typeof c === "object") return c.name ?? "—";
    if (typeof c === "number") return customersById.get(c) ?? String(c);
    return String(c);
  };

  async function loadCustomers() {
    try {
      const res = await authFetch("/api/customers/");
      const raw = await res.text();
      let data: any;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(
          `HTTP ${res.status} ved /api/customers/\n${raw.slice(0, 400)}`,
        );
      }
      if (Array.isArray(data)) setCustomers(data as Customer[]);
      else if (isPaginated<Customer>(data)) setCustomers(data.results ?? []);
      else if (data && typeof data === "object" && "results" in data)
        setCustomers(Array.isArray(data.results) ? data.results : []);
      else setCustomers([]);
    } catch (e) {
      console.error("DisplayBoard customers fetch error:", e);
      setCustomers([]);
    }
  }

  async function loadTrips() {
    try {
      const url = `/api/trips/?date=${todayStr()}`;
      const res = await authFetch(url);
      const raw = await res.text();
      let data: any;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(`HTTP ${res.status} ved ${url}\n${raw.slice(0, 400)}`);
      }

      let items: Trip[] = [];
      if (Array.isArray(data)) items = data as Trip[];
      else if (isPaginated<Trip>(data)) items = data.results ?? [];
      else if (data && typeof data === "object" && "results" in data)
        items = Array.isArray(data.results) ? data.results : [];

      // sorter etter planlagt starttid
      items.sort((a, b) => {
        const at = a.start_time || "99:99";
        const bt = b.start_time || "99:99";
        if (at < bt) return -1;
        if (at > bt) return 1;
        return (a.id ?? 0) - (b.id ?? 0);
      });

      setTrips(items);
      setLastUpdated(new Date());
    } catch (e) {
      console.error("DisplayBoard trips fetch error:", e);
    }
  }

  // Første load + auto-refresh
  React.useEffect(() => {
    (async () => {
      setLoading(true);
      await loadCustomers();
      await loadTrips();
      setLoading(false);
    })();
    const iv = setInterval(loadTrips, REFRESH_MS);
    return () => clearInterval(iv);
  }, []);

  // ---------- styles ----------
  const headerBarStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    background: "linear-gradient(180deg, #0f2e68, #0a234f)",
    padding: "12px 18px",
    borderRadius: 8,
    border: "1px solid #2a4f92",
    color: "#e6f1ff",
  };

  const bigClockStyle: React.CSSProperties = {
    fontSize: 48,
    fontWeight: 700,
    letterSpacing: 1,
  };

  const subtitleStyle: React.CSSProperties = {
    fontSize: 14,
    color: "#cddcfe",
    textAlign: "right",
  };

  const thStyle: React.CSSProperties = {
    color: "#def",
    fontWeight: 700,
    fontSize: 18,
    background: "#133a7a",
    borderBottom: "2px solid #2153a6",
    textTransform: "uppercase",
    textAlign: "center",
  };

  const rowStyle: React.CSSProperties = {
    background: "#0d2b60",
    color: "white",
    borderBottom: "1px solid #17478f",
    fontSize: 20,
    textAlign: "center",
  };

  const altRowStyle: React.CSSProperties = {
    ...rowStyle,
    background: "#0b2452",
  };

  const headerCols = [
    "Tid",
    "Kunde",
    "Fra",
    "Til",
    "Stopp",
    "Pax",
    "Fly (ETA)",
    "Sjåfør",
  ];

  return (
    <Box
      style={{
        minHeight: "100vh",
        background: "radial-gradient(circle at 20% 0%, #0a1e46, #071733 60%)",
        color: "white",
        padding: 16,
      }}
    >
      {/* Header/FIDS-bar */}
      <div style={headerBarStyle}>
        <div>
          <Text size="lg" fw={700}>
            Dagens turer
          </Text>
          <Text style={{ fontSize: 12, color: "#cddcfe" }}>
            Auto-oppdatering hver {REFRESH_MS / 1000} sek
          </Text>
        </div>

        <div style={{ textAlign: "center" }}>
          <div style={bigClockStyle}>
            {now.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </div>
          <Text style={{ fontSize: 14, color: "#cddcfe" }}>
            {now.toLocaleDateString(undefined, {
              weekday: "short",
              year: "numeric",
              month: "short",
              day: "2-digit",
            })}
          </Text>
        </div>

        <div>
          <Badge color="teal" size="lg" variant="filled">
            Sist oppdatert:{" "}
            {lastUpdated
              ? lastUpdated.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })
              : "—"}
          </Badge>
        </div>
      </div>

      {/* Tabell */}
      <Paper
        mt="md"
        p={0}
        radius="md"
        withBorder
        style={{ background: "transparent", borderColor: "#214b93" }}
      >
        {loading && (!trips || trips.length === 0) ? (
          <Group justify="center" py="xl">
            <Loader color="blue" />
            <Text c="dimmed">Henter dagens turer…</Text>
          </Group>
        ) : !trips || trips.length === 0 ? (
          <Group justify="center" py="xl">
            <Text c="dimmed">Ingen turer i dag.</Text>
          </Group>
        ) : (
          <ScrollArea h={"calc(100vh - 160px)"}>
            <Table
              highlightOnHover
              withTableBorder={false}
              verticalSpacing="md"
              horizontalSpacing="md"
              style={{ tableLayout: "fixed", width: "100%" }}
            >
              <Table.Thead>
                <Table.Tr>
                  {headerCols.map((col) => (
                    <Table.Th key={col} style={thStyle}>
                      {col}
                    </Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {trips.map((t, idx) => {
                  const planned = t.start_time ? t.start_time.slice(0, 5) : "—";
                  const cust = customerName((t as any).customer);
                  const origin = locName((t as any).origin_location) ?? "—";
                  const dest = locName((t as any).destination_location) ?? "—";
                  const stops =
                    [
                      locName((t as any).stop1_location),
                      locName((t as any).stop2_location),
                    ]
                      .filter(Boolean)
                      .join(", ") || "—";
                  const driver = (t as any).current_driver?.name ?? "—";
                  const rowCStyle = idx % 2 === 0 ? rowStyle : altRowStyle;

                  return (
                    <Table.Tr key={t.id} style={rowCStyle}>
                      {/* Tid (plan) */}
                      <Table.Td
                        style={{
                          width: 90, // <== mindre
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {planned}
                      </Table.Td>

                      {/* Kunde */}
                      <Table.Td title={cust}>{cust}</Table.Td>

                      {/* Fra */}
                      <Table.Td title={origin}>{origin}</Table.Td>

                      {/* Til */}
                      <Table.Td title={dest}>{dest}</Table.Td>

                      {/* Stopp */}
                      <Table.Td title={stops}>{stops}</Table.Td>

                      {/* Pax */}
                      <Table.Td style={{ width: 70 /* <== mindre */ }}>
                        {t.pax ?? "—"}
                      </Table.Td>

                      {/* Fly (ETA) */}
                      <Table.Td style={{ minWidth: 280 /* <== større */ }}>
                        {t.flight_number ? (
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              gap: 2,
                              fontSize: "inherit", // <== arver samme fontstørrelse
                              lineHeight: 1.1,
                            }}
                          >
                            <span style={{ fontWeight: 600 }}>
                              {t.flight_number}
                            </span>
                            {/* Ny: kompakt presentasjon i samme fontstørrelse */}
                            <FlightEta flight={t.flight_number} compact />
                          </div>
                        ) : (
                          <span style={{ opacity: 0.7 }}>—</span>
                        )}
                      </Table.Td>

                      {/* Sjåfør */}
                      <Table.Td style={{ minWidth: 220 }}>{driver}</Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        )}
      </Paper>
    </Box>
  );
}
