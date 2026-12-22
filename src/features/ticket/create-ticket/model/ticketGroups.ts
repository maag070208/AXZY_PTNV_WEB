/**
 * Los ocho grupos del catálogo, en el orden de la pantalla. El nombre es el dato
 * de `ticket_categories`; una categoría creada después en Catálogos sale al final.
 */
export interface TicketGroupMeta {
  name: string;
  emoji: string;
  hintKey:
    | "new.hints.internet"
    | "new.hints.computer"
    | "new.hints.printer"
    | "new.hints.systems"
    | "new.hints.locks"
    | "new.hints.terminal"
    | "new.hints.media"
    | "new.hints.other";
  /** Va antes del problema en el título, cuando el problema solo no lo dice. */
  titlePrefix?: string;
}

const TICKET_GROUPS: TicketGroupMeta[] = [
  { name: "Internet y WiFi", emoji: "📶", hintKey: "new.hints.internet", titlePrefix: "Internet" },
  { name: "Computadora", emoji: "💻", hintKey: "new.hints.computer", titlePrefix: "Computadora" },
  { name: "Impresora y tóner", emoji: "🖨️", hintKey: "new.hints.printer", titlePrefix: "Impresora" },
  { name: "Sistemas del hotel", emoji: "🖥️", hintKey: "new.hints.systems" },
  { name: "Chapas y llaves", emoji: "🚪", hintKey: "new.hints.locks" },
  { name: "Terminal bancaria", emoji: "💳", hintKey: "new.hints.terminal", titlePrefix: "Terminal" },
  { name: "TV, audio y video", emoji: "📺", hintKey: "new.hints.media" },
  { name: "Teléfono, equipo nuevo u otro", emoji: "☎️", hintKey: "new.hints.other" },
];

export const groupMeta = (name: string): TicketGroupMeta | undefined => TICKET_GROUPS.find((group) => group.name === name);

export const sortByGroup = <T extends { name: string }>(rows: T[]): T[] => {
  const position = (row: T) => {
    const index = TICKET_GROUPS.findIndex((group) => group.name === row.name);
    return index === -1 ? TICKET_GROUPS.length : index;
  };
  return [...rows].sort((a, b) => position(a) - position(b));
};

/** "Otro" no dice nada en la lista: obliga a describir el problema. */
export const isOtherProblem = (name: string): boolean => /^otr[oa]\b/i.test(name.trim());

const MAX_TITLE_LENGTH = 150;

/** "Internet: No hay señal · Habitación 204". */
export const buildTicketTitle = (categoryName: string, problem: string, place: string): string => {
  const meta = groupMeta(categoryName);
  const prefix = meta ? meta.titlePrefix : categoryName;
  const suffix = ` · ${place.trim()}`;
  const head = [prefix, problem.trim()].filter(Boolean).join(": ");
  return `${head.slice(0, MAX_TITLE_LENGTH - suffix.length)}${suffix}`;
};
