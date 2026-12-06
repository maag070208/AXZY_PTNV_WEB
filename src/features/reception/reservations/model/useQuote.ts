import { useEffect, useState } from "react";
import { receptionApi } from "../api/receptionApi";
import type { Quote, QuoteParams } from "./types";

/**
 * Cotización por tipo y fechas (`GET /reception/quote`). Con `params` en `null`
 * no consulta; las teclas rápidas en las fechas no disparan una petición por
 * cada cambio (espera 300 ms) y una respuesta vieja nunca pisa a una nueva.
 */
export const useQuote = (params: QuoteParams | null) => {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = params
    ? [params.roomTypeId, params.arrivalDate, params.departureDate, params.adults ?? "", params.children ?? "", params.excludeReservationId ?? ""].join("|")
    : "";

  useEffect(() => {
    if (!params) {
      setQuote(null);
      setError(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      receptionApi
        .quote(params)
        .then((result) => {
          if (!active) return;
          setQuote(result);
          setError(null);
        })
        .catch((err: Error) => {
          if (!active) return;
          setQuote(null);
          setError(err.message);
        })
        .finally(() => active && setLoading(false));
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // La llave resume los parámetros: evita re-disparar por identidad del objeto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { quote, loading, error };
};
