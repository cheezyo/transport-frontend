import React, { useState, useMemo } from "react";
import {
  Button,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
  Code,
} from "@mantine/core";
import { useAuthFetch } from "../auth/useAuthFetch";
import { notifications } from "@mantine/notifications";

type EtaResp = {
  flight: string;
  eta: string | null; // ISO
  schedule_time: string | null; // ISO (Z)
  status?: string | null;
  source?: string;
  airline?: string | null;
  route?: string | null;
  dest_iata?: string | null;
  est_arrival_time?: string | null;
};

function fmtDT(s?: string | null) {
  if (!s) return "—";
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toLocaleString();
}

export default function FlightETA() {
  const authFetch = useAuthFetch();
  const [flight, setFlight] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<EtaResp | null>(null);
  const [rawMode, setRawMode] = useState(false);
  const [raw, setRaw] = useState<string>("");

  const canSearch = useMemo(() => flight.trim().length > 0, [flight]);

  async function onSearch() {
    if (!canSearch) return;
    setLoading(true);
    setData(null);
    setRaw("");

    try {
      let url = `/api/air/eta-avinor?number=${encodeURIComponent(
        flight.trim(),
      )}`;

      if (rawMode) {
        // henter ren tekst (XML, men renset) når raw=1
        url += "&raw=1";
        const res = await authFetch(url);
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        const text = await res.text();
        setRaw(text);
        return;
      } else {
        const res = await authFetch(url);
        const json = await res.json();
        if (!res.ok) {
          const msg = json?.detail || "Ukjent feil";
          throw new Error(msg);
        }
        setData(json as EtaResp);
      }
    } catch (e: any) {
      notifications.show({
        color: "red",
        title: "Feil",
        message: e?.message ?? "Noe gikk galt",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ padding: 16 }}>
      <Paper withBorder radius="md" shadow="sm" p="md">
        <Group justify="space-between" mb="sm">
          <Title order={3}>Avinor ETA (SVG)</Title>
        </Group>

        <Group gap="sm" align="end" wrap="wrap">
          <TextInput
            label="Flightnr"
            placeholder="f.eks. SK4055 eller DY540"
            value={flight}
            onChange={(e) => setFlight(e.currentTarget.value)}
            onKeyDown={(e) => e.key === "Enter" && onSearch()}
            style={{ minWidth: 220 }}
          />
          <Button onClick={onSearch} disabled={!canSearch} loading={loading}>
            Søk
          </Button>
          <Button
            variant={rawMode ? "filled" : "default"}
            onClick={() => {
              setRawMode((v) => !v);
              setData(null);
              setRaw("");
            }}
          >
            {rawMode ? "Raw på" : "Raw av"}
          </Button>
          <Button
            variant="default"
            onClick={() => {
              setFlight("");
              setData(null);
              setRaw("");
              setRawMode(false);
            }}
          >
            Nullstill
          </Button>
        </Group>

        <div style={{ height: 12 }} />

        {loading && (
          <Group justify="center" py="lg">
            <Loader />
            <Text c="dimmed">Henter…</Text>
          </Group>
        )}

        {!loading && rawMode && raw && (
          <Stack gap="xs">
            <Text c="dimmed" size="sm">
              Rå (renset) XML fra Avinor:
            </Text>
            <Code block style={{ maxHeight: 400, overflow: "auto" }}>
              {raw}
            </Code>
          </Stack>
        )}

        {!loading && !rawMode && data && (
          <Stack gap={6}>
            <Text>
              <b>Flight:</b> {data.flight}
            </Text>
            <Text>
              <b>ETA (lokalt):</b> {fmtDT(data.eta)}
            </Text>
            <Text>
              <b>Scheduled (plan):</b> {fmtDT(data.schedule_time)}
            </Text>
            <Text c="dimmed" size="sm">
              Status: {data.status ?? "—"} | Kilde: {data.source ?? "—"}
            </Text>
          </Stack>
        )}

        {!loading && !rawMode && !data && (
          <Text c="dimmed" size="sm">
            Søk etter et flightnummer for å hente ETA fra Avinor (SVG).
          </Text>
        )}
      </Paper>
    </div>
  );
}
