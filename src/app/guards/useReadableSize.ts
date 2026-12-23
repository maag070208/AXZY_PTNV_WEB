import { useLayoutEffect } from "react";

/**
 * Activa la letra mínima de 14 px y los botones de 44 px en computadora (ver
 * `data-readable` en index.css). Va en `body` porque los diálogos se montan
 * fuera del contenido.
 */
export const useReadableSize = (active: boolean): void => {
  useLayoutEffect(() => {
    document.body.toggleAttribute("data-readable", active);
    return () => document.body.removeAttribute("data-readable");
  }, [active]);
};
