// src/pages/FlightSearch.tsx
import React, { useState, useMemo } from "react";
import {
  Button,
  Group,
  Loader,
  Paper,
  ScrollArea,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useAuthFetch } from "../auth/useAuthFetch";
import { expectJson } from "../lib/api";
import { notifications } from "@mantine/notifications";

type FlightResult = {
  fr24_id?: string | number;
  flight?: string; // f.eks. "LX1218"
  callsign?: string; // f.eks. "SWR39M"
  reg?: string | null;
  orig_iata?: string | null;
  dest_iata?: string | null;
  lat?: number | null;
  lon?: number | null;
  alt_ft?: number | null;
  speed_kts?: number | null;
  eta?: string | null; // ISO
  timestamp?: string | null; // ISO
  dep_time?: string | null; // vil vanligvis være null i LIVE
  arr_time?: string | null; // vil vanligvis være null i LIVE
};

function fmtDT(s?: string | null) {
  if (!s) return "—";
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toLocaleString();
}
function fmtNum(n?: number | null) {
  return typeof n === "number" ? String(n) : "—";
}

export default function FlightSearch() {
  const authFetch = useAuthFetch();

  const [flightNumber, setFlightNumber] = useState("");
  const [bounds, setBounds] = useState("72,45,-10,40"); // N,S,W,E – Norden/Europa
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<FlightResult[]>([]);
  const [fetched, setFetched] = useState(false);
  const [debugRaw, setDebugRaw] = useState(false);
  const [rawJson, setRawJson] = useState("");

  const canSearch = useMemo(
    () => flightNumber.trim().length > 0 && bounds.split(",").length === 4,
    [flightNumber, bounds],
  );

  async function onSearch() {
    if (!canSearch) return;
    setLoading(true);
    setFetched(true);
    try {
      const params = new URLSearchParams();
      params.set("mode", "live");
      params.set("number", flightNumber.trim());
      params.set("bounds", bounds);
      // valgfritt: juster hvor “ferske” posisjonene må være (sekunder) og antall
      params.set("maxage", "180");
      params.set("limit", "600");
      if (debugRaw) params.set("raw", "1");

      const url = `/api/air/flight-search?${params.toString()}`;
      const res = await authFetch(url);
      const data: any = await expectJson(res);

      if (debugRaw) {
        setResults([]);
        // backend returnerer raw fra FR24; vis den
        setRawJson(JSON.stringify(data, null, 2));
        return;
      }

      // backend returnerer { results: [...] } i live-modus (ikke ren array)
      const items: FlightResult[] = Array.isArray(data)
        ? data
        : (data?.results ?? []);
      setResults(items);
      setRawJson("");

      if (!items.length) {
        notifications.show({
          color: "yellow",
          title: "Ingen treff",
          message:
            "Fant ingen fly innenfor bounds som matcher flightnr/callsign (eksakt/fuzzy).",
        });
      }
    } catch (e: any) {
      notifications.show({
        color: "red",
        title: "Feil ved søk",
        message: e?.message ?? "Ukjent feil",
      });
      setResults([]);
      setRawJson("");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ padding: 16 }}>
      <Paper withBorder radius="md" shadow="sm" p="md">
        <Group justify="space-between" mb="sm">
          <Title order={3}>Flight-søk (FR24 LIVE)</Title>
        </Group>

        <Group gap="sm" align="end" wrap="wrap">
          <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input
              type="checkbox"
              checked={debugRaw}
              onChange={(e) => setDebugRaw(e.currentTarget.checked)}
            />
            Debug raw
          </label>

          <TextInput
            label="Flightnr / Callsign"
            placeholder="f.eks. LX1218 eller SWR39M"
            value={flightNumber}
            onChange={(e) => setFlightNumber(e.currentTarget.value)}
            onKeyDown={(e) => e.key === "Enter" && onSearch()}
            style={{ minWidth: 220 }}
          />
          <TextInput
            label="Bounds (N,S,W,E)"
            placeholder="72,45,-10,40"
            value={bounds}
            onChange={(e) => setBounds(e.currentTarget.value)}
            style={{ minWidth: 200 }}
          />
          <Button onClick={onSearch} disabled={!canSearch} loading={loading}>
            Søk
          </Button>
          <Button
            variant="default"
            onClick={() => {
              setFlightNumber("");
              setBounds("72,45,-10,40");
              setResults([]);
              setRawJson("");
              setFetched(false);
            }}
          >
            Nullstill
          </Button>
        </Group>

        <div style={{ height: 12 }} />

        {loading ? (
          <Group justify="center" py="lg">
            <Loader />
            <Text c="dimmed">Søker…</Text>
          </Group>
        ) : (
          <>
            {fetched && !debugRaw && (
              <Text c="dimmed" size="sm" mb="xs">
                {results.length} treff
              </Text>
            )}

            {!debugRaw ? (
              <ScrollArea>
                <Table
                  striped
                  highlightOnHover
                  horizontalSpacing="md"
                  verticalSpacing="sm"
                >
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Flight</Table.Th>
                      <Table.Th>Callsign</Table.Th>
                      <Table.Th>Fra</Table.Th>
                      <Table.Th>Til</Table.Th>
                      <Table.Th>Lat</Table.Th>
                      <Table.Th>Lon</Table.Th>
                      <Table.Th>Høyde (ft)</Table.Th>
                      <Table.Th>Fart (kts)</Table.Th>
                      <Table.Th>ETA</Table.Th>
                      <Table.Th>TS</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {results.map((r, i) => (
                      <Table.Tr key={i}>
                        <Table.Td>{r.flight ?? "—"}</Table.Td>
                        <Table.Td>{(r as any).callsign ?? "—"}</Table.Td>
                        <Table.Td>{r.orig_iata ?? "—"}</Table.Td>
                        <Table.Td>{r.dest_iata ?? "—"}</Table.Td>
                        <Table.Td>{fmtNum(r.lat)}</Table.Td>
                        <Table.Td>{fmtNum(r.lon)}</Table.Td>
                        <Table.Td>{fmtNum(r.alt_ft)}</Table.Td>
                        <Table.Td>{fmtNum(r.speed_kts)}</Table.Td>
                        <Table.Td>{fmtDT((r as any).eta)}</Table.Td>
                        <Table.Td>{fmtDT((r as any).timestamp)}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea>
            ) : (
              <pre
                style={{
                  marginTop: 12,
                  padding: 12,
                  background: "#f7f7f7",
                  borderRadius: 8,
                  maxHeight: 400,
                  overflow: "auto",
                }}
              >
                {rawJson || "— (ingen raw-data mottatt)"}
              </pre>
            )}
          </>
        )}
      </Paper>
    </div>
  );
}
