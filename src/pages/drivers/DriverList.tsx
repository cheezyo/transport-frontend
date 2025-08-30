import React, { useEffect, useMemo, useState } from "react";
import {
  Button,
  Group,
  Loader,
  Paper,
  rem,
  ScrollArea,
  Select,
  Table,
  Text,
  TextInput,
  Title,
  Switch,
} from "@mantine/core";
import { Link } from "react-router-dom";
import { notifications } from "@mantine/notifications";
import { useAuth } from "../../auth/AuthProvider";
import { useAuthFetch } from "../../auth/useAuthFetch";
import { expectJson } from "../../lib/api";
import type { Driver, Paginated } from "../../types";
import { isPaginated } from "../../types";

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

export default function DriverList() {
  const authFetch = useAuthFetch();
  const { logout } = useAuth();

  // Data
  const [items, setItems] = useState<Driver[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const [prevUrl, setPrevUrl] = useState<string | null>(null);

  // UI
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filtre
  const [activeFilter, setActiveFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [textFilter, setTextFilter] = useState(""); // klient-side filtrering på navn/telefon

  async function load(urlOverride?: string) {
    setLoading(true);
    setErrorMsg(null);
    try {
      let url: string;
      if (urlOverride) {
        url = urlOverride;
      } else {
        const qs = new URLSearchParams();
        if (activeFilter === "active") qs.set("active", "true");
        if (activeFilter === "inactive") qs.set("active", "false");
        url = `/api/drivers/${qs.toString() ? `?${qs.toString()}` : ""}`;
      }

      if (url.startsWith("http")) {
        const u = new URL(url);
        url = u.pathname + u.search;
      }

      const res = await authFetch(url);
      if (res.status === 401) return logout();

      const data: any = await expectJson(res);

      if (Array.isArray(data)) {
        setItems(data as Driver[]);
        setCount(data.length);
        setNextUrl(null);
        setPrevUrl(null);
      } else if (isPaginated<Driver>(data as Paginated<Driver>)) {
        const r = data as Paginated<Driver>;
        setItems(r.results);
        setCount(r.count ?? null);
        setNextUrl(normalizeApiPath(r.next));
        setPrevUrl(normalizeApiPath(r.previous));
      } else if (data && typeof data === "object" && "results" in data) {
        const r: any = data;
        const arr: Driver[] = Array.isArray(r.results) ? r.results : [];
        setItems(arr);
        setCount(r.count ?? arr.length ?? null);
        setNextUrl(normalizeApiPath(r.next ?? null));
        setPrevUrl(normalizeApiPath(r.previous ?? null));
      } else {
        setItems([]);
        setCount(0);
        setNextUrl(null);
        setPrevUrl(null);
      }
    } catch (e: any) {
      const msg = e?.message ?? "Ukjent feil";
      setErrorMsg(msg);
      notifications.show({
        color: "red",
        title: "Kunne ikke hente sjåfører",
        message: msg,
      });
      setItems([]);
      setCount(0);
      setNextUrl(null);
      setPrevUrl(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilter]);

  // Klient-side filtrering for visning
  const filtered = useMemo(() => {
    const q = textFilter.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d as any).phone?.toLowerCase?.().includes(q) ||
        String(d.id).includes(q),
    );
  }, [items, textFilter]);

  async function toggleActive(d: Driver, next: boolean) {
    try {
      // Optimistisk
      setItems((prev) =>
        prev.map((x) => (x.id === d.id ? { ...x, active: next } : x)),
      );
      const res = await authFetch(`/api/drivers/${d.id}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: next }),
      });
      if (res.status === 401) return logout();
      if (!res.ok) throw new Error(await res.text());
      notifications.show({
        color: "green",
        title: "Lagret",
        message: next ? "Sjåfør aktiv" : "Sjåfør satt inaktiv",
      });
    } catch (e: any) {
      // revert
      setItems((prev) =>
        prev.map((x) => (x.id === d.id ? { ...x, active: !next } : x)),
      );
      notifications.show({
        color: "red",
        title: "Kunne ikke oppdatere sjåfør",
        message: e?.message ?? "Ukjent feil",
      });
    }
  }

  return (
    <div style={{ padding: rem(16) }}>
      <Paper withBorder radius="md" shadow="sm" p="md">
        <Group justify="space-between" mb="xs">
          <Title order={3}>Sjåfører</Title>
          <Group>
            <Button variant="default" onClick={() => load()}>
              Oppdater
            </Button>
            {/* Evt. knapp for Ny sjåfør kan komme senere */}
          </Group>
        </Group>

        <Group gap="sm" mb="sm" wrap="wrap" align="end">
          <Select
            label="Status"
            data={[
              { value: "all", label: "Alle" },
              { value: "active", label: "Aktive" },
              { value: "inactive", label: "Inaktive" },
            ]}
            value={activeFilter}
            onChange={(v) => setActiveFilter((v as any) ?? "all")}
            allowDeselect={false}
            style={{ minWidth: 160 }}
          />
          <TextInput
            label="Filtrer (lokalt)"
            placeholder="Navn/telefon/id…"
            value={textFilter}
            onChange={(e) => setTextFilter(e.currentTarget.value)}
            style={{ minWidth: 240 }}
          />
        </Group>

        {errorMsg && (
          <Text c="red" mb="xs">
            Feil: {errorMsg}
          </Text>
        )}

        {loading ? (
          <Group justify="center" py="xl">
            <Loader />
            <Text c="dimmed">Laster…</Text>
          </Group>
        ) : filtered.length === 0 ? (
          <Text c="dimmed">Ingen sjåfører.</Text>
        ) : (
          <>
            <ScrollArea>
              <Table
                striped
                highlightOnHover
                horizontalSpacing="md"
                verticalSpacing="sm"
              >
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th style={{ width: 80 }}>ID</Table.Th>
                    <Table.Th>Navn</Table.Th>
                    <Table.Th>Telefon</Table.Th>
                    <Table.Th style={{ width: 120 }}>Aktiv</Table.Th>
                    <Table.Th style={{ width: 160 }}>Vis</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {filtered.map((d) => (
                    <Table.Tr key={d.id}>
                      <Table.Td>{d.id}</Table.Td>
                      <Table.Td>{d.name}</Table.Td>
                      <Table.Td>{(d as any).phone ?? "—"}</Table.Td>
                      <Table.Td>
                        <Switch
                          checked={d.active !== false}
                          onChange={(e) =>
                            toggleActive(d, e.currentTarget.checked)
                          }
                          onLabel="På"
                          offLabel="Av"
                        />
                      </Table.Td>
                      <Table.Td>
                        <Button
                          size="xs"
                          component={Link}
                          to={`/drivers/${d.id}`}
                        >
                          Åpne
                        </Button>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </ScrollArea>

            {count !== null && (nextUrl || prevUrl) && (
              <Group justify="space-between" mt="sm">
                <Text c="dimmed" size="sm">
                  {count} sjåfører totalt
                </Text>
                <Group>
                  <Button
                    size="xs"
                    variant="default"
                    disabled={!prevUrl}
                    onClick={() => prevUrl && load(prevUrl)}
                  >
                    Forrige
                  </Button>
                  <Button
                    size="xs"
                    variant="default"
                    disabled={!nextUrl}
                    onClick={() => nextUrl && load(nextUrl)}
                  >
                    Neste
                  </Button>
                </Group>
              </Group>
            )}
          </>
        )}
      </Paper>
    </div>
  );
}
