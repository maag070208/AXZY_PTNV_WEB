import { useEffect, useSyncExternalStore } from "react";
import { BUSINESS_DAY_CLOSED_EVENT, receptionApi } from "../api/receptionApi";
import type { BusinessDay } from "./types";

// Estado compartido: banner y botones de toda la app leen el mismo día de negocio.
let current: BusinessDay | null = null;
let lastFetch = 0;
const listeners = new Set<() => void>();

const publish = (next: BusinessDay | null) => {
  current = next;
  listeners.forEach((listener) => listener());
};

/** Vuelve a pedir `GET /reception/business-day` (tras cerrar/reabrir o ante un 409). */
export const refreshBusinessDay = async (): Promise<void> => {
  lastFetch = Date.now();
  try {
    publish(await receptionApi.businessDay());
  } catch {
    // Informativo: sin permiso o sin red no se avisa ni se bloquea nada.
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Día de negocio actual; `closed` deshabilita las acciones de escritura en la UI. */
export const useBusinessDay = (): BusinessDay | null => {
  const day = useSyncExternalStore(subscribe, () => current);

  useEffect(() => {
    // Al montar se refresca, salvo que otro componente lo acabe de hacer.
    if (Date.now() - lastFetch > 3000) void refreshBusinessDay();
    const onClosed = () => void refreshBusinessDay();
    window.addEventListener(BUSINESS_DAY_CLOSED_EVENT, onClosed);
    return () => window.removeEventListener(BUSINESS_DAY_CLOSED_EVENT, onClosed);
  }, []);

  return day;
};

/** Atajo: `true` si el día de negocio de hoy está cerrado. */
export const useDayClosed = (): boolean => useBusinessDay()?.closed === true;
