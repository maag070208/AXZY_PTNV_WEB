import { lazy, type ComponentType, type LazyExoticComponent } from "react";

const RELOAD_KEY = "ptnv.chunk.reload";
const RELOAD_WINDOW_MS = 30_000;

/**
 * Pantalla que se descarga al abrirla.
 *
 * Tras actualizar el sistema, una pestaña abierta pide archivos que ya no
 * existen: se recarga una sola vez para tomar la versión nueva. Si vuelve a
 * fallar (sin red), el error sigue su curso en vez de recargar sin fin.
 */
// `any` es la misma restricción que declara `React.lazy`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const lazyPage = <T extends ComponentType<any>>(load: () => Promise<{ default: T }>): LazyExoticComponent<T> =>
  lazy(async () => {
    try {
      return await load();
    } catch (error) {
      const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
      if (Date.now() - last < RELOAD_WINDOW_MS) throw error;
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      window.location.reload();
      return new Promise<never>(() => undefined);
    }
  });
