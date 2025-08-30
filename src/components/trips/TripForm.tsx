// src/components/trips/TripForm.tsx
import React, { useMemo, useState } from "react";
import {
  Group,
  Stack,
  Text,
  TextInput,
  NumberInput,
  Button,
  Select,
  Autocomplete,
  ActionIcon,
} from "@mantine/core";
import type { Customer, Driver, Location } from "../../types";
import { IconPlus } from "@tabler/icons-react"; // npm i @tabler/icons-react hvis du ikke har

type Props = {
  customers: Customer[];
  drivers: Driver[];
  locations: Location[];
  onCreate: (payload: any) => Promise<void>;
  onCreateLocation: (name: string) => Promise<Location>;
};

export default function TripForm({
  customers,
  drivers,
  locations,
  onCreate,
  onCreateLocation,
}: Props) {
  // Skjemafelter
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [originId, setOriginId] = useState<string>("");
  const [destId, setDestId] = useState<string>("");
  const [stop1, setStop1] = useState("");
  const [stop2, setStop2] = useState("");
  const [customer, setCustomer] = useState<string>("");
  const [pax, setPax] = useState<number | string>(1);
  const [driver, setDriver] = useState<string>("");
  const [price, setPrice] = useState<number | string>("");
  const [flightNumber, setFlightNumber] = useState<string>("");
  const [poNumber, setPoNumber] = useState<string>("");
  // 🆕 Kontrollert søketekst → mulig å sende inn fri tekst uten å klikke “Opprett”
  const [originQuery, setOriginQuery] = useState("");
  const [destQuery, setDestQuery] = useState("");

  // Options til dropdowns
  const locationOptions = useMemo(
    () => locations.map((l) => ({ value: String(l.id), label: l.name })),
    [locations],
  );
  const customerOptions = useMemo(
    () =>
      [{ value: "", label: "— Ingen —" }].concat(
        customers.map((c) => ({ value: String(c.id), label: c.name })),
      ),
    [customers],
  );
  const driverOptions = useMemo(
    () =>
      [{ value: "", label: "— Ikke tildelt —" }].concat(
        drivers.map((d) => ({ value: String(d.id), label: d.name })),
      ),
    [drivers],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!date || !time || !pax) return;

    // 🆕 Hvis ingen valgt originId, men bruker har skrevet i originQuery → opprett den nå
    let finalOriginId = originId;
    if (!finalOriginId && originQuery.trim()) {
      const loc = await onCreateLocation(originQuery.trim());
      finalOriginId = String(loc.id);
      setOriginId(finalOriginId);
    }

    // 🆕 Tilsvarende for destination
    let finalDestId = destId;
    if (!finalDestId && destQuery.trim()) {
      const loc = await onCreateLocation(destQuery.trim());
      finalDestId = String(loc.id);
      setDestId(finalDestId);
    }

    if (!finalOriginId || !finalDestId) {
      // fortsatt ikke satt → avbryt (bruker skrev ingenting)
      return;
    }

    const payload: any = {
      date,
      start_time: time,
      pax: typeof pax === "string" ? Number(pax) : pax,
      customer: customer ? Number(customer) : null,
      origin_location: Number(finalOriginId),
      destination_location: Number(finalDestId),
    };
    if (flightNumber) payload.flight_number = flightNumber;
    if (poNumber) payload.po_number = poNumber;
    if (stop1) payload.stop1_name = stop1;
    if (stop2) payload.stop2_name = stop2;
    if (driver) payload.driver_id = Number(driver);
    if (price !== "" && price != null) payload.price = Number(price);

    await onCreate(payload);

    // Nullstill skjema ved suksess
    setDate("");
    setTime("");
    setOriginId("");
    setDestId("");
    setOriginQuery("");
    setDestQuery("");
    setStop1("");
    setStop2("");
    setCustomer("");
    setPax(1);
    setDriver("");
    setPrice("");
  }
  function findLocationIdByName(name: string): string | "" {
    const loc = locations.find(
      (l) => l.name.toLowerCase() === name.trim().toLowerCase(),
    );
    return loc ? String(loc.id) : "";
  }

  async function createOriginFromQuery() {
    if (!originQuery.trim()) return;
    const loc = await onCreateLocation(originQuery.trim());
    setOriginId(String(loc.id));
    setOriginQuery(loc.name);
  }

  async function createDestFromQuery() {
    if (!destQuery.trim()) return;
    const loc = await onCreateLocation(destQuery.trim());
    setDestId(String(loc.id));
    setDestQuery(loc.name);
  }
  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="xs" p="md">
        <Text fw={600}>Opprett ny tur</Text>
        <Group wrap="wrap" gap="sm" align="end">
          <TextInput
            label="Dato"
            type="date"
            value={date}
            onChange={(e) => setDate(e.currentTarget.value)}
            style={{ minWidth: 170 }}
          />
          <TextInput
            label="Tid"
            type="time"
            value={time}
            onChange={(e) => setTime(e.currentTarget.value)}
            style={{ minWidth: 130 }}
          />

          {/* FRA (origin) – Autocomplete med fri tekst */}
          <Autocomplete
            label="Fra"
            placeholder="Skriv fritt eller velg"
            data={locations.map((l) => l.name)} // kun navn til visning
            value={originQuery}
            onChange={(val) => {
              setOriginQuery(val);
              // hvis eksakt match → sett originId, ellers blank (oppretter senere)
              const id = findLocationIdByName(val);
              setOriginId(id);
            }}
            onKeyDown={async (e) => {
              if (e.key === "Enter" && !originId && originQuery.trim()) {
                e.preventDefault();
                await createOriginFromQuery();
              }
            }}
            rightSection={
              <ActionIcon
                aria-label="Opprett lokasjon"
                onClick={createOriginFromQuery}
              >
                <IconPlus size={16} />
              </ActionIcon>
            }
            style={{ minWidth: 260 }}
          />

          {/* TIL (destination) – Autocomplete med fri tekst */}
          <Autocomplete
            label="Til"
            placeholder="Skriv fritt eller velg"
            data={locations.map((l) => l.name)}
            value={destQuery}
            onChange={(val) => {
              setDestQuery(val);
              const id = findLocationIdByName(val);
              setDestId(id);
            }}
            onKeyDown={async (e) => {
              if (e.key === "Enter" && !destId && destQuery.trim()) {
                e.preventDefault();
                await createDestFromQuery();
              }
            }}
            rightSection={
              <ActionIcon
                aria-label="Opprett lokasjon"
                onClick={createDestFromQuery}
              >
                <IconPlus size={16} />
              </ActionIcon>
            }
            style={{ minWidth: 260 }}
          />

          <TextInput
            label="Stopp 1 (valgfri)"
            value={stop1}
            onChange={(e) => setStop1(e.currentTarget.value)}
            style={{ minWidth: 180 }}
          />
          <TextInput
            label="Stopp 2 (valgfri)"
            value={stop2}
            onChange={(e) => setStop2(e.currentTarget.value)}
            style={{ minWidth: 180 }}
          />

          <NumberInput
            label="PAX"
            value={pax}
            min={1}
            onChange={(v) => setPax(v ?? 1)}
            style={{ minWidth: 110 }}
          />
          <TextInput
            label="Flightnr"
            placeholder="f.eks. DY1234"
            value={flightNumber}
            onChange={(e) => setFlightNumber(e.currentTarget.value)}
            style={{ minWidth: 180 }}
          />
          <Select
            label="Kunde"
            data={customerOptions}
            value={customer}
            onChange={(v) => setCustomer(v ?? "")}
            searchable
            nothingFoundMessage="Ingen kunde"
            style={{ minWidth: 220 }}
          />

          <TextInput
            label="PO"
            placeholder="Kundens PO/ordre"
            value={poNumber}
            onChange={(e) => setPoNumber(e.currentTarget.value)}
            style={{ minWidth: 180 }}
          />

          <NumberInput
            label="Pris (valgfri)"
            value={price}
            min={0}
            onChange={(v) => setPrice(v ?? "")}
            style={{ minWidth: 150 }}
          />

          <Select
            label="Tildel sjåfør (valgfri)"
            data={driverOptions}
            value={driver}
            onChange={(v) => setDriver(v ?? "")}
            searchable
            nothingFoundMessage="Ingen sjåfør"
            style={{ minWidth: 220 }}
          />

          <Group align="end" gap="xs">
            <Button type="submit">Opprett</Button>
            <Button
              variant="default"
              type="button"
              onClick={() => {
                setDate("");
                setTime("");
                setOriginId("");
                setDestId("");
                setOriginQuery("");
                setDestQuery("");
                setStop1("");
                setStop2("");
                setCustomer("");
                setPax(1);
                setDriver("");
                setPrice("");
              }}
            >
              Nullstill
            </Button>
          </Group>
        </Group>
        <Text size="xs" c="dimmed">
          Pris kan stå tom <b>hvis</b> valgt kunde har prisplan – ellers må pris
          fylles ut.
        </Text>
      </Stack>
    </form>
  );
}
