"use client";

import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { fetchClient } from "@/lib/fetch-client";

export interface Architect {
  id: number;
  identifier: string;
  name: string;
}

export function useArchitects() {
  const [architects, setArchitects] = useState<Architect[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

  const fetchArchitects = useCallback(async () => {
    setLoading(true);
    try {
      if (!baseUrl) throw new Error("NEXT_PUBLIC_BACKEND_URL es obligatoria");

      const res = await fetchClient(`${baseUrl}/api/architects`);
      if (!res.ok) throw new Error(`Error al cargar arquitectos: ${res.status}`);

      const json = await res.json();
      const incoming: Architect[] = json?.data ?? [];
      setArchitects(incoming);
      return incoming;
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message ?? "No se pudo cargar la lista de arquitectos");
      return [];
    } finally {
      setLoading(false);
    }
  }, [baseUrl]);

  useEffect(() => {
    void fetchArchitects();
  }, [fetchArchitects]);

  return { architects, loading, fetchArchitects };
}
