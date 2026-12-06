import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import type { NightAuditPdfPayload } from "@features/reception/reservations";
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
});

const stamp = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
};

const day = (value: string): string => {
  const [y, m, d] = value.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : value;
};

const fmt = (value: number | null | undefined, currency: string): string => {
  const amount = Number(value ?? 0);
  return `${new Intl.NumberFormat("es-MX", { style: "currency", currency: currency === "USD" ? "USD" : "MXN" }).format(
    Number.isFinite(amount) ? amount : 0
  )} ${currency}`;
};

const person = (value: string | { name?: string } | null | undefined): string =>
  !value ? "—" : typeof value === "string" ? value : value.name ?? "—";

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

/** Cierre del día: métricas, ingresos por tipo, cobros por método y moneda (cuadran con los cortes de caja), no-shows, cancelaciones y pendientes. */
export default function NightAuditPdf({ detail, pending }: NightAuditPdfPayload) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const { metrics } = detail;

  return (
    <Document title={`${t("audit.pdf.title")} ${detail.folio}`} author="Puerto Nuevo Hotel y Villas">
      <Page size="LETTER" style={pdfTheme.page}>
        <PdfLetterhead title={`${t("audit.pdf.title")} · ${detail.folio}`} generatedAt={stamp(new Date().toISOString())} />
        <View style={pdfTheme.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("audit.pdf.summary")}</Text>
            <Line label={t("audit.date")} value={day(detail.businessDate)} />
            <Line label={t("audit.columns.status")} value={tt(`audit.status.${detail.status}`)} />
            <Line label={t("audit.columns.closedBy")} value={person(detail.closedBy)} />
            <Line label={t("audit.columns.closedAt")} value={stamp(detail.closedAt)} />
            {detail.notes ? <Text style={styles.muted}>{t("audit.detail.notes", { notes: detail.notes })}</Text> : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("audit.pdf.metrics")}</Text>
            <Line label={t("audit.metrics.occupancy")} value={`${(metrics.occupancy * 100).toFixed(1)}% (${metrics.roomsSold}/${metrics.roomsAvailable})`} />
            <Line label={t("audit.metrics.adr")} value={fmt(metrics.adr, "MXN")} />
            <Line label={t("audit.metrics.revpar")} value={fmt(metrics.revpar, "MXN")} />
            <Line label={t("audit.metrics.roomRevenue")} value={fmt(metrics.roomRevenue, "MXN")} />
            <Line label={t("audit.metrics.otherRevenue")} value={fmt(metrics.otherRevenue, "MXN")} />
            {metrics.usdRate ? <Line label={t("cash.open.usdRate")} value={String(metrics.usdRate)} /> : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("audit.pdf.otherByType")}</Text>
            {Object.keys(metrics.otherByType ?? {}).length === 0 ? (
              <Text style={styles.muted}>{t("audit.pdf.none")}</Text>
            ) : (
              Object.entries(metrics.otherByType).map(([type, amount]) => (
                <Line key={type} label={tt(`charge.types.${type}`)} value={fmt(amount, "MXN")} />
              ))
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("audit.pdf.payments")}</Text>
            {metrics.payments.length === 0 ? (
              <Text style={styles.muted}>{t("audit.noPayments")}</Text>
            ) : (
              metrics.payments.map((row) => (
                <Line key={`p-${row.method}-${row.currency}`} label={tt(`payment.method.${row.method}`)} value={fmt(row.amount, row.currency)} />
              ))
            )}
            {metrics.refunds.length > 0 && <Text style={[styles.label, { marginTop: 4 }]}>{t("audit.pdf.refunds")}</Text>}
            {metrics.refunds.map((row) => (
              <Line key={`r-${row.method}-${row.currency}`} label={tt(`payment.method.${row.method}`)} value={`-${fmt(row.amount, row.currency)}`} />
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("audit.pdf.cashSessions")}</Text>
            {detail.cashSessions.length === 0 ? (
              <Text style={styles.muted}>{t("audit.noCash")}</Text>
            ) : (
              detail.cashSessions.map((session) => (
                <View key={session.folio} style={styles.line} wrap={false}>
                  <Text style={styles.label}>{`${session.folio} · ${person(session.user)}`}</Text>
                  <Text style={styles.value}>
                    {`${fmt(session.countedMxn, "MXN")} / ${fmt(session.expectedMxn, "MXN")} · ${fmt(session.countedUsd, "USD")} / ${fmt(session.expectedUsd, "USD")}`}
                  </Text>
                </View>
              ))
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("audit.pdf.movements")}</Text>
            <Line label={t("audit.metrics.arrivals")} value={String(metrics.arrivals)} />
            <Line label={t("audit.metrics.departures")} value={String(metrics.departures)} />
            <Line label={t("audit.metrics.walkIns")} value={String(metrics.walkIns)} />
            <Line label={t("audit.metrics.noShows")} value={String(metrics.noShows)} />
            <Line label={t("audit.metrics.cancellations")} value={String(metrics.cancellations)} />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("audit.pdf.pending")}</Text>
            {!pending || pending.length === 0 ? (
              <Text style={styles.muted}>{t("audit.pdf.none")}</Text>
            ) : (
              pending.map((item) => (
                <Line key={item.code} label={tt(`audit.codes.${item.code}`, { defaultValue: item.code, count: item.count })} value={String(item.count)} />
              ))
            )}
          </View>
        </View>
        <PdfFooter />
      </Page>
    </Document>
  );
}
