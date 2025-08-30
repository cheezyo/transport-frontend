// src/pages/locations/LocationList.tsx
import React, { useEffect, useState } from "react";
import {
  Button,
  Group,
  Loader,
  Modal,
  Paper,
  rem,
  ScrollArea,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useAuth } from "../../auth/AuthProvider";
import { useAuthFetch } from "../../auth/useAuthFetch";
import { expectJson } from "../../lib/api";
import type { Paginated, Location } from "../../types";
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

export default function LocationList() {
  const authFetch = useAuthFetch();
  const { logout } = useAuth();

  // Data
  const [items, setItems] = useState<Location[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const [prevUrl, setPrevUrl] = useState<string | null>(null);

  // UI
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inline edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  async function load(urlOverride?: string) {
    setLoading(true);
    setErrorMsg(null);
    try {
      let url: string;
      if (urlOverride) {
        url = urlOverride;
      } else if (query.trim()) {
        const qs = new URLSearchParams({ q: query.trim() });
        url = `/api/locations/search?${qs.toString()}`;
      } else {
        url = "/api/locations/";
      }

      if (url.startsWith("http")) {
        const u = new URL(url);
        url = u.pathname + u.search;
      }

      const res = await authFetch(url);
      if (res.status === 401) return logout();

      const data: any = await expectJson(res);

      if (Array.isArray(data)) {
        setItems(data as Location[]);
        setCount(data.length);
        setNextUrl(null);
        setPrevUrl(null);
      } else if (isPaginated<Location>(data as Paginated<Location>)) {
        const r = data as Paginated<Location>;
        setItems(r.results);
        setCount(r.count ?? null);
        setNextUrl(normalizeApiPath(r.next));
        setPrevUrl(normalizeApiPath(r.previous));
      } else if (data && typeof data === "object" && "results" in data) {
        const r: any = data;
        const arr: Location[] = Array.isArray(r.results) ? r.results : [];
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
        title: "Kunne ikke hente lokasjoner",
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
  }, []);

  async function createLocation() {
    if (!formName.trim()) {
      notifications.show({
        color: "red",
        title: "Navn mangler",
        message: "Skriv inn et navn på lokasjonen.",
      });
      return;
    }
    try {
      const res = await authFetch("/api/locations/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName.trim(),
          ...(formAddress.trim() ? { address: formAddress.trim() } : {}),
        }),
      });
      if (res.status === 401) return logout();
      if (!res.ok) throw new Error(await res.text());

      notifications.show({
        color: "green",
        title: "Lokasjon opprettet",
        message: `«${formName.trim()}»`,
      });

      setCreateOpen(false);
      setFormName("");
      setFormAddress("");
      await load();
    } catch (e: any) {
      notifications.show({
        color: "red",
        title: "Kunne ikke opprette lokasjon",
        message: e?.message ?? "Ukjent feil",
      });
    }
  }

  function startEdit(l: Location) {
    setEditingId(l.id);
    setEditName(l.name ?? "");
    setEditAddress(((l as any).address as string) ?? "");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditAddress("");
    setSavingEdit(false);
  }

  async function saveEdit(id: number) {
    if (!editName.trim()) {
      notifications.show({
        color: "red",
        title: "Navn mangler",
        message: "Lokasjonsnavn kan ikke være tomt.",
      });
      return;
    }
    setSavingEdit(true);
    try {
      const payload: any = { name: editName.trim() };
      // Bare send address hvis feltet finnes/brukes i backend
      payload.address = editAddress.trim() ? editAddress.trim() : "";

      const res = await authFetch(`/api/locations/${id}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) return logout();
      if (!res.ok) throw new Error(await res.text());

      // Oppdater raden lokalt
      setItems((prev) =>
        prev.map((l) =>
          l.id === id
            ? ({
                ...l,
                name: payload.name,
                ...(payload.address !== undefined
                  ? { address: payload.address }
                  : {}),
              } as any)
            : l,
        ),
      );

      notifications.show({
        color: "green",
        title: "Lagret",
        message: "Lokasjon oppdatert.",
      });

      cancelEdit();
    } catch (e: any) {
      notifications.show({
        color: "red",
        title: "Kunne ikke lagre",
        message: e?.message ?? "Ukjent feil",
      });
      setSavingEdit(false);
    }
  }

  function onEditKeyDown(e: React.KeyboardEvent, id: number) {
    if (e.key === "Enter") {
      e.preventDefault();
      saveEdit(id);
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelEdit();
    }
  }

  return (
    <div style={{ padding: rem(16) }}>
      <Paper withBorder radius="md" shadow="sm" p="md">
        <Group justify="space-between" mb="xs">
          <Title order={3}>Lokasjoner</Title>
          <Group>
            <Button variant="default" onClick={() => load()}>
              Oppdater
            </Button>
            <Button onClick={() => setCreateOpen(true)}>Ny lokasjon</Button>
          </Group>
        </Group>

        <Group gap="sm" mb="sm" wrap="wrap" align="end">
          <TextInput
            label="Søk"
            placeholder="Navn eller adresse…"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            style={{ minWidth: 260 }}
          />
          <Button size="xs" onClick={() => load()}>
            Søk
          </Button>
          {query && (
            <Button
              size="xs"
              variant="default"
              onClick={() => {
                setQuery("");
                load("/api/locations/");
              }}
            >
              Tøm søk
            </Button>
          )}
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
        ) : items.length === 0 ? (
          <Text c="dimmed">Ingen lokasjoner.</Text>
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
                    <Table.Th>Adresse</Table.Th>
                    <Table.Th style={{ width: 220 }}>Handling</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {items.map((l) => {
                    const isEditing = editingId === l.id;
                    const addr = (l as any).address ?? "";
                    return (
                      <Table.Tr
                        key={l.id}
                        onDoubleClick={() => !isEditing && startEdit(l)}
                      >
                        <Table.Td>{l.id}</Table.Td>

                        {/* Navn */}
                        <Table.Td>
                          {isEditing ? (
                            <TextInput
                              value={editName}
                              onChange={(e) =>
                                setEditName(e.currentTarget.value)
                              }
                              onKeyDown={(e) => onEditKeyDown(e, l.id)}
                              autoFocus
                            />
                          ) : (
                            l.name
                          )}
                        </Table.Td>

                        {/* Adresse */}
                        <Table.Td>
                          {isEditing ? (
                            <TextInput
                              value={editAddress}
                              onChange={(e) =>
                                setEditAddress(e.currentTarget.value)
                              }
                              onKeyDown={(e) => onEditKeyDown(e, l.id)}
                              placeholder="(valgfri)"
                            />
                          ) : (
                            addr || "—"
                          )}
                        </Table.Td>

                        {/* Handling */}
                        <Table.Td>
                          {isEditing ? (
                            <Group gap="xs">
                              <Button
                                size="xs"
                                onClick={() => saveEdit(l.id)}
                                loading={savingEdit}
                                disabled={!editName.trim()}
                              >
                                Lagre
                              </Button>
                              <Button
                                size="xs"
                                variant="default"
                                onClick={cancelEdit}
                                disabled={savingEdit}
                              >
                                Avbryt
                              </Button>
                            </Group>
                          ) : (
                            <Group gap="xs">
                              <Button
                                size="xs"
                                variant="default"
                                onClick={() => startEdit(l)}
                              >
                                Rediger
                              </Button>
                            </Group>
                          )}
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
              </Table>
            </ScrollArea>

            {count !== null && (nextUrl || prevUrl) && (
              <Group justify="space-between" mt="sm">
                <Text c="dimmed" size="sm">
                  {count} lokasjoner totalt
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

      <Modal
        opened={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Ny lokasjon"
        centered
      >
        <Group gap="sm" grow>
          <TextInput
            label="Navn"
            placeholder="F.eks. Oslo Lufthavn"
            value={formName}
            onChange={(e) => setFormName(e.currentTarget.value)}
            required
          />
          <TextInput
            label="Adresse (valgfri)"
            placeholder="F.eks. Edvard Munchs veg 206, Gardermoen"
            value={formAddress}
            onChange={(e) => setFormAddress(e.currentTarget.value)}
          />
        </Group>
        <Group justify="end" mt="md">
          <Button variant="default" onClick={() => setCreateOpen(false)}>
            Avbryt
          </Button>
          <Button onClick={createLocation}>Lagre</Button>
        </Group>
      </Modal>
    </div>
  );
}
