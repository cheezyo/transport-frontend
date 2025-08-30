import React from "react";
import { Button, Group } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { api } from "../../lib/api";

type Props = {
  customerId: number;
  month: string; // "YYYY-MM"
  onDone?: () => void; // kall denne for å refetche trips i CustomerShow
};

export default function CustomerInvoiceActions({
  customerId,
  month,
  onDone,
}: Props) {
  async function bulkMark(invoiced: boolean) {
    if (!customerId || !month) return;
    try {
      const res = await api<{ status: string; updated: number }>(
        "/api/trips/bulk_invoice/",
        {
          method: "POST",
          body: JSON.stringify({ customer: customerId, month, invoiced }),
        },
      );
      notifications.show({
        color: "green",
        title: invoiced ? "Merket som fakturert" : "Fakturastatus fjernet",
        message: `Oppdatert ${res.updated} turer for ${month}.`,
      });
      onDone?.();
    } catch (e: any) {
      notifications.show({
        color: "red",
        title: "Feil ved masseoppdatering",
        message: e?.message ?? "Ukjent feil",
      });
    }
  }

  return (
    <Group gap="xs">
      <Button size="xs" onClick={() => bulkMark(true)} disabled={!month}>
        Merk alle i måneden som fakturert
      </Button>
      <Button
        size="xs"
        variant="default"
        onClick={() => bulkMark(false)}
        disabled={!month}
      >
        Fjern fakturastatus for måneden
      </Button>
    </Group>
  );
}
