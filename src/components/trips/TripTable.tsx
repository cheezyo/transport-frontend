// src/components/trips/TripTable.tsx
import React from "react";
import { Badge, Group, ScrollArea, Table, Text, Button } from "@mantine/core";
import { Link } from "react-router-dom";
import type { Driver, Trip } from "../../types";
import FlightEta from "./FlightEta"; // øverst i filen

type Props = {
  trips: Trip[];
  drivers: Driver[];
  customersById: Map<number, string>;
  savingId: number | null;
  locName: (id?: number | null) => string;
  onAssign: (tripId: number, driverId: number | null) => void;
  onToggleInvoice: (tripId: number, next: boolean) => void;

  count: number | null;
  nextUrl: string | null;
  prevUrl: string | null;
  onNext: () => void;
  onPrev: () => void;
};

const StatusBadge = ({ s }: { s: Trip["status"] }) =>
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

const fmtKr = (n: number | null | undefined) =>
  n == null ? "—" : new Intl.NumberFormat("no-NO").format(n) + " kr";

// Tillat at Trip.customer kan være id eller objekt uten å kreve types-endring her
type CustomerRef = number | { id: number; name: string } | null | undefined;
const getCustomer = (c: CustomerRef, customersById: Map<number, string>) => {
  if (c == null) return { id: null as number | null, name: "—" };
  if (typeof c === "object")
    return { id: (c as any)?.id ?? null, name: (c as any)?.name ?? "—" };
  return { id: c, name: customersById.get(c) ?? "—" };
};

export default function TripTable({
  trips,
  drivers,
  customersById,
  savingId,
  locName,
  onAssign,
  onToggleInvoice,
  count,
  nextUrl,
  prevUrl,
  onNext,
  onPrev,
}: Props) {
  if (!trips.length) {
    return (
      <Text c="dimmed" px="md" pb="md">
        Ingen turer for dette filteret.
      </Text>
    );
  }

  return (
    <>
      <ScrollArea>
        <Table
          horizontalSpacing="md"
          verticalSpacing="sm"
          striped
          highlightOnHover
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Dato</Table.Th>
              <Table.Th>Tid</Table.Th>
              <Table.Th>Kunde</Table.Th>
              <Table.Th>Fra → Til</Table.Th>
              <Table.Th>Stopp</Table.Th>
              <Table.Th>PAX</Table.Th>
              <Table.Th>Pris</Table.Th>
              <Table.Th>Fly</Table.Th>
              <Table.Th>Faktura</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>Sjåfør</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {trips.map((t) => {
              const { id: cid, name: cname } = getCustomer(
                (t as any).customer,
                customersById,
              );
              const nextInvoice = !(t.invoiced ?? false);
              return (
                <Table.Tr key={t.id}>
                  <Table.Td>{t.date}</Table.Td>
                  <Table.Td>{t.start_time?.slice(0, 5)}</Table.Td>
                  <Table.Td>
                    {cid ? (
                      <Link to={`/customers/${cid}`}>{cname}</Link>
                    ) : (
                      cname
                    )}
                  </Table.Td>
                  <Table.Td>
                    {locName(t.origin_location)} →{" "}
                    {locName(t.destination_location)}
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
                    {t.flight_number ? (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <span>{t.flight_number}</span>
                        <FlightEta flight={t.flight_number} />
                      </div>
                    ) : (
                      "—"
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs">
                      <InvoiceBadge v={t.invoiced} />
                      <Button
                        size="xs"
                        variant="default"
                        onClick={() => onToggleInvoice(t.id, nextInvoice)}
                      >
                        {t.invoiced ? "Fjern" : "Sett"}
                      </Button>
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <StatusBadge s={t.status} />
                  </Table.Td>
                  <Table.Td>
                    <select
                      value={t.current_driver?.id ?? ""}
                      onChange={(e) =>
                        onAssign(
                          t.id,
                          e.target.value ? Number(e.target.value) : null,
                        )
                      }
                      disabled={savingId === t.id}
                      style={{ minWidth: 220 }}
                    >
                      <option value="">— Ikke tildelt —</option>
                      {drivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </ScrollArea>

      {count !== null && (
        <Group justify="space-between" px="md" py="sm">
          <Text c="dimmed" size="sm">
            {count} turer totalt
          </Text>
          <Group>
            <button disabled={!prevUrl} onClick={onPrev}>
              Forrige
            </button>
            <button disabled={!nextUrl} onClick={onNext}>
              Neste
            </button>
          </Group>
        </Group>
      )}
    </>
  );
}
