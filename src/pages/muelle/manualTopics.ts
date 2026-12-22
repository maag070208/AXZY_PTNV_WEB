import type { MuelleTopic } from "@entities/muelle";
import { normalizeText } from "@shared/lib/normalizeText";

/** Temas de la biblioteca, en el orden en que se muestran (igual que la API). */
export const MANUAL_TOPICS: MuelleTopic[] = [
  "internet",
  "computers",
  "printers",
  "systems",
  "locks",
  "devices",
  "hr",
  "operations",
  "other",
];

/** Mismas palabras que usó la migración; quien sube el documento puede cambiarlo. */
const TOPIC_WORDS: [RegExp, MuelleTopic][] = [
  [/internet|wi-?fi|vpn|wireguard|router|\bred(es)?\b/, "internet"],
  [/impresora|toner|escaner|scanner/, "printers"],
  [/chapa|cerradura|dormakaba|llave/, "locks"],
  [/front ?2 ?go|contpaq|soft ?restaurant|idse|muelle|ticket|sistema/, "systems"],
  [/computadora|office|excel|word|outlook|correo|windows|contrasena/, "computers"],
  [/telefon|television|\btv\b|audio|video|camara|proyector|terminal/, "devices"],
  [/personal|empleado|vacacion|nomina|asistencia|reglamento|recursos humanos|propina|uniforme|incidencia/, "hr"],
  [/recepcion|check-?in|check-?out|reserva|huesped|blancos|lavander|limpieza|cocina|restaurante|\bbar\b|almacen|inventario|compra|requisicion/, "operations"],
];

export const guessTopic = (text: string): MuelleTopic => {
  const value = normalizeText(text.replace(/[-_]+/g, " "));
  return TOPIC_WORDS.find(([words]) => words.test(value))?.[1] ?? "other";
};

/** "manual-vpn-wireguard.pdf" → "Manual VPN wireguard". */
export const titleFromFile = (name: string): string => {
  const clean = name
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\bvpn\b/gi, "VPN")
    .replace(/\bwi ?fi\b/gi, "WiFi")
    .trim();
  return (clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : name).slice(0, 160);
};
