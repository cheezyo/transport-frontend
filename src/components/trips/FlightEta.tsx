// src/components/trips/FlightEta.tsx
import React from "react";
import { Badge, Loader, Tooltip } from "@mantine/core";
import { useAuthFetch } from "../../auth/useAuthFetch";
import { expectJson } from "../../lib/api";

type AvinorEtaResp = {
  flight: string;
  eta?: string;
  schedule_time?: string;
  status?: string | null;
  source?: string;
};

type Props = {
  flight: string;
  compact?: boolean; // <== NY
};
type EtaResponse = {
  flight?: string;
  eta?: string | null; // lokal ISO
  schedule_time?: string | null; // lokal ISO
  eta_utc?: string | null;
  schedule_time_utc?: string | null;
  status?: string | null;
  source?: string;
};

// TTL-cache og dedup
const TTL_MS = 60_000;
const cache = new Map<string, { ts: number; data: AvinorEtaResp | null }>();
const inFlight = new Map<string, Promise<AvinorEtaResp | null>>();

export default function FlightEta({ flight, size = "sm" }: Props) {
  const authFetch = useAuthFetch();
  const fno = (flight || "").trim().toUpperCase();

  const [state, setState] = React.useState<{
    loading: boolean;
    data?: AvinorEtaResp | null;
    error?: string;
  }>({ loading: !!fno });

  React.useEffect(() => {
    let cancelled = false;
    if (!fno) {
      setState({ loading: false, data: null });
      return;
    }

    const now = Date.now();
    const cached = cache.get(fno);
    if (cached && now - cached.ts < TTL_MS) {
      setState({ loading: false, data: cached.data });
      return;
    }

    // Rebruk pågående request om en finnes
    const run = async () => {
      try {
        let p = inFlight.get(fno);
        if (!p) {
          p = (async () => {
            const res = await authFetch(
              `/api/air/eta-avinor?number=${encodeURIComponent(fno)}`,
            );
            const data: AvinorEtaResp = await expectJson(res);
            cache.set(fno, { ts: Date.now(), data });
            return data;
          })();
          inFlight.set(fno, p);
        }
        const data = await p;
        if (cancelled) return;
        setState({ loading: false, data });
      } catch (e: any) {
        if (cancelled) return;
        cache.set(fno, { ts: Date.now(), data: null });
        setState({
          loading: false,
          data: null,
          error: e?.message || "Kunne ikke hente ETA",
        });
      } finally {
        // Fjern promise når den er ferdig (slik at vi kan refreshe etter TTL)
        inFlight.delete(fno);
      }
    };

    setState((s) => ({ ...s, loading: true }));
    run();

    return () => {
      cancelled = true;
    };
    // Bevisst kun fno – authFetch er stabil i praksis, og vi vil ikke trigge uendelig re-fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fno]);

  if (!fno) return <span>—</span>;
  if (state.loading) {
    return (
      <Badge variant="light" size={size} leftSection={<Loader size="xs" />}>
        ETA…
      </Badge>
    );
  }
  if (!state.data) {
    return (
      <Tooltip label={state.error || "Ingen ETA"}>
        <Badge color="gray" variant="light" size={size}>
          ETA —
        </Badge>
      </Tooltip>
    );
  }

  const etaLabel = state.data.eta
    ? new Date(state.data.eta).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
  const schedLabel = state.data.schedule_time
    ? new Date(state.data.schedule_time).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
  const tooltip =
    `Flight: ${state.data.flight} · ` +
    `ETA: ${state.data.eta ? new Date(state.data.eta).toLocaleString() : "—"} · ` +
    `Plan: ${state.data.schedule_time ? new Date(state.data.schedule_time).toLocaleString() : "—"}`;

  return (
    <Tooltip label={tooltip}>
      <Badge color="blue" variant="light" size={size}>
        ETA {etaLabel}{" "}
        <span style={{ opacity: 0.6 }}> (plan {schedLabel})</span>
      </Badge>
    </Tooltip>
  );
}
