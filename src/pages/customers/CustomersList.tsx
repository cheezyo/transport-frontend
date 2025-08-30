// src/pages/customers/CustomersList.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  Anchor,
  Group,
  Loader,
  ScrollArea,
  Table,
  Text,
  Title,
} from "@mantine/core";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import type { Paginated } from "../../types";
import { isPaginated } from "../../types";

export type Customer = {
  id: number;
  name: string;
  orgnr?: string | null;
  invoice_email?: string | null;
};

export default function CustomersList() {
  const [items, setItems] = useState<Customer[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const [prevUrl, setPrevUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageUrl, setPageUrl] = useState<string>("/api/customers/");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await api<unknown>(pageUrl);
        if (cancelled) return;

        if (Array.isArray(res)) {
          setItems(res as Customer[]);
          setCount((res as Customer[]).length);
          setNextUrl(null);
          setPrevUrl(null);
        } else if (isPaginated<Customer>(res)) {
          setItems(res.results);
          setCount(res.count);
          setNextUrl(res.next);
          setPrevUrl(res.previous);
        } else if (
          res &&
          typeof res === "object" &&
          "results" in (res as any)
        ) {
          const r: any = res;
          setItems(r.results ?? []);
          setCount(
            r.count ?? (Array.isArray(r.results) ? r.results.length : 0),
          );
          setNextUrl(r.next ?? null);
          setPrevUrl(r.previous ?? null);
        } else {
          setItems([]);
          setCount(0);
          setNextUrl(null);
          setPrevUrl(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pageUrl]);

  const rows = useMemo(
    () =>
      items.map((c) => (
        <Table.Tr key={c.id}>
          <Table.Td>
            <Anchor component={Link} to={`/customers/${c.id}`}>
              {c.name}
            </Anchor>
          </Table.Td>
          <Table.Td>{c.orgnr || "—"}</Table.Td>
          <Table.Td>{c.invoice_email || "—"}</Table.Td>
        </Table.Tr>
      )),
    [items],
  );

  return (
    <>
      <Group justify="space-between" px="md" py="sm">
        <Title order={3}>Kunder</Title>
        {count !== null && <Text c="dimmed">{count} totalt</Text>}
      </Group>

      <ScrollArea>
        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Navn</Table.Th>
              <Table.Th>Org.nr</Table.Th>
              <Table.Th>Faktura e-post</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {loading ? (
              <Table.Tr>
                <Table.Td colSpan={3}>
                  <Group justify="center" py="md">
                    <Loader size="sm" />
                  </Group>
                </Table.Td>
              </Table.Tr>
            ) : rows.length ? (
              rows
            ) : (
              <Table.Tr>
                <Table.Td colSpan={3}>
                  <Text c="dimmed">Ingen kunder.</Text>
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </ScrollArea>

      {count !== null && (nextUrl || prevUrl) && (
        <Group justify="space-between" px="md" py="sm">
          <button disabled={!prevUrl} onClick={() => setPageUrl(prevUrl!)}>
            Forrige
          </button>
          <button disabled={!nextUrl} onClick={() => setPageUrl(nextUrl!)}>
            Neste
          </button>
        </Group>
      )}
    </>
  );
}
