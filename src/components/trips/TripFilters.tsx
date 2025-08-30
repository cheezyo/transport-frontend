// src/components/trips/TripFilters.tsx
import React from "react";
import { Group, Button, Select, TextInput, Text } from "@mantine/core";
import type { Driver } from "../../types";

type Props = {
  date: string;
  setDate: (v: string) => void;
  status: "" | "unassigned" | "assigned" | "exception";
  setStatus: (v: any) => void;
  driverId: string;
  setDriverId: (v: string) => void;
  drivers: Driver[];
  // NYTT:
  month: string; // "YYYY-MM" eller "" når ikke satt
  setMonth: (v: string) => void;
  week: string; // "YYYY-W##" eller "" når ikke satt
  setWeek: (v: string) => void;
  invoiceFilter: "" | "invoiced" | "not_invoiced";
  setInvoiceFilter: (v: "" | "invoiced" | "not_invoiced") => void;

  onApply: () => void;
  onReset: () => void;
};
const fmtDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

const today = () => fmtDate(new Date());

// Helpers for month/week verdier
const fmtMonth = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const thisMonth = () => fmtMonth(new Date());
const prevMonth = (base?: string) => {
  let d: Date;
  if (base && /^\d{4}-\d{2}$/.test(base)) {
    const y = Number(base.slice(0, 4));
    const m = Number(base.slice(5));
    d = new Date(y, m - 1, 1);
  } else {
    d = new Date();
  }
  d.setMonth(d.getMonth() - 1);
  return fmtMonth(d);
};

const fmtWeek = (d: Date) => {
  // Returner "YYYY-W##" (ISO-uke)
  const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  // Torsdag i samme uke låser riktig år:
  tmp.setUTCDate(tmp.getUTCDate() + 4 - (tmp.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    (((tmp as any) - (yearStart as any)) / 86400000 + 1) / 7,
  );
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
};
const thisWeek = () => fmtWeek(new Date());
const prevWeek = (base?: string) => {
  const dateFromWeek = (w: string) => {
    const [ys, ws] = w.split("-W");
    const y = Number(ys);
    const wnum = Number(ws);
    // Finn mandag i uke w:
    const anyThu = new Date(Date.UTC(y, 0, 1 + (wnum - 1) * 7));
    anyThu.setUTCDate(anyThu.getUTCDate() + 4 - (anyThu.getUTCDay() || 7));
    const mon = new Date(anyThu);
    mon.setUTCDate(anyThu.getUTCDate() - 3);
    return mon;
  };
  const baseDate =
    base && /^\d{4}-W\d{2}$/.test(base) ? dateFromWeek(base) : new Date();
  baseDate.setUTCDate(baseDate.getUTCDate() - 7);
  return fmtWeek(baseDate);
};

export default function TripFilters({
  date,
  setDate,
  status,
  setStatus,
  driverId,
  setDriverId,
  drivers,
  month,
  setMonth,
  week,
  setWeek,
  invoiceFilter,
  setInvoiceFilter,
  onApply,
  onReset,
}: Props) {
  return (
    <>
      <Group justify="space-between">
        <h3>Filtrer tabellen</h3>
      </Group>

      <Group gap="6" wrap="wrap" align="end">
        {/* Dato (eksakt) */}
        <TextInput
          type="date"
          label="Dag"
          value={date}
          onChange={(e) => setDate(e.currentTarget.value)}
          style={{ minWidth: 170 }}
        />
        <Group gap={6}>
          <Button size="xs" variant="default" onClick={() => setDate(today())}>
            I dag
          </Button>
        </Group>

        {/* Status */}
        <Select
          label="Status"
          data={[
            { value: "", label: "Alle" },
            { value: "unassigned", label: "Ikke tildelt" },
            { value: "assigned", label: "Tildelt" },
            { value: "exception", label: "Avvik" },
          ]}
          value={status}
          onChange={(v) => setStatus((v as any) ?? "")}
          allowDeselect={false}
          style={{ minWidth: 180 }}
        />

        {/* Sjåfør */}
        <Select
          label="Sjåfør"
          data={[
            { value: "", label: "Alle" },
            ...drivers.map((d) => ({ value: String(d.id), label: d.name })),
          ]}
          value={driverId}
          onChange={(v) => setDriverId(v ?? "")}
          searchable
          nothingFoundMessage="Ingen sjåfør"
          style={{ minWidth: 220 }}
        />
        {/* Faktura-status */}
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
        {/* Kontroller */}
        <Group gap="xs" align="end">
          <Button onClick={onApply}>Bruk filter</Button>
          <Button variant="default" onClick={onReset}>
            Nullstill
          </Button>
        </Group>
      </Group>
      {/* Uke */}
      <Group gap={6} align="end">
        <TextInput
          type="week"
          label="Uke"
          value={week}
          onChange={(e) => setWeek(e.currentTarget.value)}
          style={{ minWidth: 160 }}
        />
        <Group gap={6}>
          <Button
            size="xs"
            variant="default"
            onClick={() => setWeek(thisWeek())}
          >
            Denne uken
          </Button>
        </Group>
      </Group>
      {/* Måned */}
      <Group gap={6} align="end">
        <TextInput
          type="month"
          label="Måned"
          value={month}
          onChange={(e) => setMonth(e.currentTarget.value)}
          style={{ minWidth: 160 }}
        />
        <Group gap={6}>
          <Button
            size="xs"
            variant="default"
            onClick={() => setMonth(thisMonth())}
          >
            Denne mnd
          </Button>
        </Group>
      </Group>
    </>
  );
}
