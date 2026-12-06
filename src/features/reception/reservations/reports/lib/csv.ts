import type { KpiReport } from "../../shared";

const cell = (value: string | number): string => {
  const text = String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Etiquetas ya traducidas que necesita el CSV (las pone quien llama). */
export interface CsvLabels {
  date: string;
  roomsAvailable: string;
  roomsSold: string;
  occupancy: string;
  roomRevenue: string;
  otherRevenue: string;
  adr: string;
  revpar: string;
  arrivals: string;
  departures: string;
  walkIns: string;
  noShows: string;
  cancellations: string;
  provisional: string;
  total: string;
  yes: string;
}

/** CSV de la serie diaria del periodo (una fila por día + totales); se arma en el cliente. */
export const buildKpiCsv = (report: KpiReport, labels: CsvLabels): string => {
  const header = [
    labels.date,
    labels.roomsAvailable,
    labels.roomsSold,
    labels.occupancy,
    labels.roomRevenue,
    labels.otherRevenue,
    labels.adr,
    labels.revpar,
    labels.arrivals,
    labels.departures,
    labels.walkIns,
    labels.noShows,
    labels.cancellations,
    labels.provisional,
  ];
  const rows = report.days.map((day) => [
    day.date,
    day.roomsAvailable,
    day.roomsSold,
    (day.occupancy * 100).toFixed(2),
    day.roomRevenue.toFixed(2),
    day.otherRevenue.toFixed(2),
    day.adr.toFixed(2),
    day.revpar.toFixed(2),
    day.arrivals,
    day.departures,
    day.walkIns,
    day.noShows,
    day.cancellations,
    day.provisional ? labels.yes : "",
  ]);
  const totals = report.totals;
  rows.push([
    labels.total,
    totals.roomsAvailable,
    totals.roomsSold,
    (totals.occupancy * 100).toFixed(2),
    totals.roomRevenue.toFixed(2),
    totals.otherRevenue.toFixed(2),
    totals.adr.toFixed(2),
    totals.revpar.toFixed(2),
    totals.arrivals,
    totals.departures,
    totals.walkIns,
    totals.noShows,
    totals.cancellations,
    "",
  ]);
  // BOM para que Excel abra los acentos correctamente.
  return `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}`;
};

/** Descarga un texto como archivo sin depender de APIs de contexto seguro. */
export const downloadTextFile = (content: string, fileName: string, mime = "text/csv;charset=utf-8"): void => {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
