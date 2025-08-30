// src/hooks/useLocations.ts
import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import type { Paginated } from "../types";
import { isPaginated } from "../types";

export type LocationLite = { id: number; name: string };

type Options = {
  /** Hent alle sider hvis API er paginert. Default: true */
  fetchAll?: boolean;
};

export function useLocations(opts: Options = { fetchAll: true }) {
  const { fetchAll = true } = opts;

  const [map, setMap] = useState<Map<number, string>>(new Map());
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0); // for reload

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError(null);
      try {
        let items: LocationLite[] = [];
        let url: string | null = "/api/locations/";

        // Støtt både paginert og ren array.
        do {
          const res = await api<unknown>(url!);

          if (Array.isArray(res)) {
            // Ikke paginert
            items = res as LocationLite[];
            url = null;
          } else if (isPaginated<LocationLite>(res)) {
            items = items.concat(res.results);
            url = fetchAll ? res.next : null;
          } else if (
            res &&
            typeof res === "object" &&
            "results" in (res as any)
          ) {
            const r: any = res;
            const pageItems: LocationLite[] = Array.isArray(r.results)
              ? r.results
              : [];
            items = items.concat(pageItems);
            url = fetchAll ? (r.next ?? null) : null;
          } else {
            items = [];
            url = null;
          }
        } while (fetchAll && url);

        if (!cancelled) {
          const m = new Map<number, string>();
          for (const loc of items) {
            // fall back til id-streng hvis navn mangler
            m.set(
              (loc as any).id,
              (loc as any).name ?? String((loc as any).id),
            );
          }
          setMap(m);
        }
      } catch (e) {
        if (!cancelled) setError(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fetchAll, version]);

  const locName = useMemo(
    () => (id?: number | null) =>
      id == null ? "—" : (map.get(id) ?? String(id)),
    [map],
  );

  const reload = () => setVersion((v) => v + 1);

  return { locationsById: map, locName, loading, error, reload };
}
