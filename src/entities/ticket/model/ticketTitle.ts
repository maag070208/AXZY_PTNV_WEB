import type { Ticket } from "./types";

const GENERIC = /^otr[oa]s?\b/i;

/**
 * Título para las listas. Los tickets viejos que se quedaron como "Otro" u
 * "Otro (describir)" muestran lo que la persona escribió en la descripción.
 */
export const ticketTitle = (ticket: Pick<Ticket, "title" | "description">): string => {
  if (!GENERIC.test(ticket.title.trim())) return ticket.title;
  const written = (ticket.description ?? "")
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line && !GENERIC.test(line));
  return written ?? ticket.title;
};
