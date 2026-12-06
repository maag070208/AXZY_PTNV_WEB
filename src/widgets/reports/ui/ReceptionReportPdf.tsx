import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import type { KpiReport } from "@features/reception/reservations";
import { PDF_COLORS, pdfTheme } from "@shared/pdf/theme";
import PdfLetterhead from "@shared/pdf/PdfLetterhead";
import PdfFooter from "@shared/pdf/PdfFooter";

const styles = StyleSheet.create({
  section: { marginBottom: 12 },
  sectionTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: PDF_COLORS.band,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
    borderBottomWidth: 0.8,
    borderBottomColor: PDF_COLORS.border,
    paddingBottom: 2,
  },
  line: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  label: { fontSize: 8, color: PDF_COLORS.muted },
  value: { fontSize: 8.5, fontFamily: "Helvetica-Bold", color: PDF_COLORS.ink },
  muted: { fontSize: 7.5, color: PDF_COLORS.muted },
  row: { flexDirection: "row", paddingVertical: 1.5, borderBottomWidth: 0.4, borderBottomColor: PDF_COLORS.border },
  cellDate: { width: "16%", fontSize: 7.5, color: PDF_COLORS.ink },
  cell: { width: "14%", fontSize: 7.5, textAlign: "right", color: PDF_COLORS.ink },
  head: { fontSize: 7, fontFamily: "Helvetica-Bold", color: PDF_COLORS.muted },
});

const day = (value: string): string => {
  const [y, m, d] = value.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : value;
};

const mxn = (value: number | null | undefined): string => {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number.isFinite(amount) ? amount : 0);
};

const money = (value: number, currency: string): string =>
  `${new Intl.NumberFormat("es-MX", { style: "currency", currency: currency === "USD" ? "USD" : "MXN" }).format(value)} ${currency}`;

const pct = (fraction: number): string => `${(fraction * 100).toFixed(1)}%`;

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

/** Reporte de Recepción del periodo: KPIs, serie diaria, tipos, canales y cobros por método. */
export default function ReceptionReportPdf({ report }: { report: KpiReport }) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const { totals } = report;

  return (
    <Document title={t("reports.pdf.title")} author="Puerto Nuevo Hotel y Villas">
      <Page size="LETTER" style={pdfTheme.page}>
        <PdfLetterhead
          title={`${t("reports.pdf.title")} · ${day(report.from)} – ${day(report.to)}`}
          generatedAt={new Date().toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}
        />
        <View style={pdfTheme.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("reports.pdf.kpis")}</Text>
            <Line label={t("reports.kpi.occupancy")} value={`${pct(totals.occupancy)} (${totals.roomsSold}/${totals.roomsAvailable})`} />
            <Line label={t("reports.kpi.adr")} value={mxn(totals.adr)} />
            <Line label={t("reports.kpi.revpar")} value={mxn(totals.revpar)} />
            <Line label={t("reports.kpi.roomRevenue")} value={mxn(totals.roomRevenue)} />
            <Line label={t("reports.kpi.otherRevenue")} value={mxn(totals.otherRevenue)} />
            <Line label={t("reports.kpi.avgStay")} value={t("reports.kpi.nights", { value: totals.avgLengthOfStay.toFixed(1) })} />
            <Line label={t("reports.kpi.noShows")} value={String(totals.noShows)} />
            <Line label={t("reports.kpi.cancellations")} value={String(totals.cancellations)} />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("reports.pdf.byRoomType")}</Text>
            {report.byRoomType.map((row) => (
              <Line key={row.roomType} label={`${row.roomType} · ${row.roomsSold}`} value={`${mxn(row.roomRevenue)} · ADR ${mxn(row.adr)}`} />
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("reports.pdf.byChannel")}</Text>
            {report.byChannel.map((row) => (
              <Line
                key={row.channel}
                label={`${tt(`reports.channel.${row.channel}`, { defaultValue: row.channel || "—" })} · ${row.reservations}`}
                value={mxn(row.roomRevenue)}
              />
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("reports.payments.title")}</Text>
            {report.payments.map((row) => (
              <Line key={`${row.method}-${row.currency}`} label={tt(`payment.method.${row.method}`)} value={money(row.amount, row.currency)} />
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("reports.pdf.daily")}</Text>
            <View style={styles.row} fixed>
              <Text style={[styles.cellDate, styles.head]}>{t("reports.csv.date")}</Text>
              <Text style={[styles.cell, styles.head]}>{t("reports.csv.occupancy")}</Text>
              <Text style={[styles.cell, styles.head]}>{t("reports.kpi.adr")}</Text>
              <Text style={[styles.cell, styles.head]}>{t("reports.kpi.revpar")}</Text>
              <Text style={[styles.cell, styles.head]}>{t("reports.kpi.roomRevenue")}</Text>
              <Text style={[styles.cell, styles.head]}>{t("reports.kpi.otherRevenue")}</Text>
            </View>
            {report.days.map((row) => (
              <View key={row.date} style={styles.row} wrap={false}>
                <Text style={styles.cellDate}>{`${day(row.date)}${row.provisional ? " *" : ""}`}</Text>
                <Text style={styles.cell}>{pct(row.occupancy)}</Text>
                <Text style={styles.cell}>{mxn(row.adr)}</Text>
                <Text style={styles.cell}>{mxn(row.revpar)}</Text>
                <Text style={styles.cell}>{mxn(row.roomRevenue)}</Text>
                <Text style={styles.cell}>{mxn(row.otherRevenue)}</Text>
              </View>
            ))}
            {report.days.some((row) => row.provisional) && <Text style={styles.muted}>{t("reports.pdf.provisionalNote")}</Text>}
          </View>
        </View>
        <PdfFooter />
      </Page>
    </Document>
  );
}
