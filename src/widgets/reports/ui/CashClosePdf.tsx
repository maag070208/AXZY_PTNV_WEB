import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import type { CashSessionSummary } from "@features/reception/reservations";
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
  signatures: { flexDirection: "row", justifyContent: "space-around", marginTop: 40 },
  signature: {
    width: 180,
    borderTopWidth: 0.8,
    borderTopColor: PDF_COLORS.ink,
    paddingTop: 3,
    textAlign: "center",
    fontSize: 7.5,
    color: PDF_COLORS.muted,
  },
});

const stamp = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
};

const fmt = (value: string | number | null | undefined, currency: string): string => {
  const amount = Number(value ?? 0);
  return `${new Intl.NumberFormat("es-MX", { style: "currency", currency: currency === "USD" ? "USD" : "MXN" }).format(
    Number.isFinite(amount) ? amount : 0
  )} ${currency}`;
};

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

/** Corte de caja: totales por método y moneda, esperado vs contado, diferencia y movimientos. */
export default function CashClosePdf({ session }: { session: CashSessionSummary }) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const { totals } = session;

  return (
    <Document title={`${t("cash.pdf.title")} ${session.folio}`} author="Puerto Nuevo Hotel y Villas">
      <Page size="LETTER" style={pdfTheme.page}>
        <PdfLetterhead title={`${t("cash.pdf.title")} · ${session.folio}`} generatedAt={stamp(new Date().toISOString())} />
        <View style={pdfTheme.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("cash.pdf.session")}</Text>
            <Line label={t("cash.columns.user")} value={session.user.name} />
            <Line label={t("cash.columns.openedAt")} value={stamp(session.openedAt)} />
            <Line label={t("cash.columns.closedAt")} value={stamp(session.closedAt)} />
            <Line label={t("cash.open.usdRate")} value={String(session.usdRate)} />
            <Line label={t("cash.open.openingMxn")} value={fmt(session.openingMxn, "MXN")} />
            <Line label={t("cash.open.openingUsd")} value={fmt(session.openingUsd, "USD")} />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("cash.pdf.totals")}</Text>
            <Line label={t("cash.totals.cash")} value={`${fmt(totals.cashMxn, "MXN")} · ${fmt(totals.cashUsd, "USD")}`} />
            <Line label={t("cash.totals.card")} value={`${fmt(totals.cardMxn, "MXN")} · ${fmt(totals.cardUsd, "USD")}`} />
            <Line label={t("cash.totals.transfer")} value={`${fmt(totals.transferMxn, "MXN")} · ${fmt(totals.transferUsd, "USD")}`} />
            <Line
              label={t("cash.totals.refunds")}
              value={`${fmt(totals.refundsCashMxn, "MXN")} · ${fmt(totals.refundsCashUsd, "USD")}`}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("cash.pdf.cashCount")}</Text>
            <Line label={t("cash.pdf.expected", { currency: "MXN" })} value={fmt(session.expectedMxn, "MXN")} />
            <Line label={t("cash.pdf.counted", { currency: "MXN" })} value={fmt(session.countedMxn, "MXN")} />
            <Line label={t("cash.pdf.difference", { currency: "MXN" })} value={fmt(session.differenceMxn, "MXN")} />
            <Line label={t("cash.pdf.expected", { currency: "USD" })} value={fmt(session.expectedUsd, "USD")} />
            <Line label={t("cash.pdf.counted", { currency: "USD" })} value={fmt(session.countedUsd, "USD")} />
            <Line label={t("cash.pdf.difference", { currency: "USD" })} value={fmt(session.differenceUsd, "USD")} />
            {session.differenceReason ? (
              <Text style={styles.muted}>{t("cash.differenceReason", { reason: session.differenceReason })}</Text>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("cash.movements")}</Text>
            {(session.movements ?? []).length === 0 ? (
              <Text style={styles.muted}>{t("cash.noMovements")}</Text>
            ) : (
              (session.movements ?? []).map((movement) => (
                <View key={`${movement.kind}-${movement.folio}`} style={styles.line} wrap={false}>
                  <Text style={styles.label}>
                    {`${movement.folio} · ${movement.reservationFolio} · ${movement.guestName} · ${tt(`payment.method.${movement.method}`)} · ${stamp(movement.at)}`}
                  </Text>
                  <Text style={styles.value}>
                    {`${movement.kind === "REFUND" ? "-" : ""}${fmt(movement.amount, movement.currency)}`}
                  </Text>
                </View>
              ))
            )}
          </View>

          <View style={styles.signatures} wrap={false}>
            <Text style={styles.signature}>{t("cash.pdf.cashier")}</Text>
            <Text style={styles.signature}>{t("cash.pdf.supervisor")}</Text>
          </View>
        </View>
        <PdfFooter />
      </Page>
    </Document>
  );
}
