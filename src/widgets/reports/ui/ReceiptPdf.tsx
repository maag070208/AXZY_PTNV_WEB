import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import type { ReceiptPdfPayload } from "@features/reception/reservations";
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
  voided: { textDecoration: "line-through", color: PDF_COLORS.muted },
  balanceBox: {
    marginTop: 6,
    padding: 8,
    backgroundColor: PDF_COLORS.light,
    borderRadius: 4,
    borderTopWidth: 2.5,
    borderTopColor: PDF_COLORS.band,
  },
  note: { fontSize: 7, color: PDF_COLORS.muted, marginTop: 10 },
});

const day = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" });
};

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

/**
 * Comprobante interno de estancia (no es CFDI): datos del huésped y fiscales
 * capturados, hospedaje, cargos, pagos con reembolsos y saldo. Las cifras salen
 * de la cuenta del API tal cual.
 */
export default function ReceiptPdf({ reservation, account }: ReceiptPdfPayload) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const { currency, totals } = account;
  const generatedAt = stamp(new Date().toISOString());

  return (
    <Document title={`${t("receipt.title")} ${reservation.folio}`} author="Puerto Nuevo Hotel y Villas">
      <Page size="LETTER" style={pdfTheme.page}>
        <PdfLetterhead title={`${t("receipt.title")} · ${reservation.folio}`} generatedAt={generatedAt} />
        <View style={pdfTheme.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("receipt.guest")}</Text>
            <Line label={t("form.guest")} value={reservation.guestName} />
            {reservation.guestEmail ? <Line label={t("form.email")} value={reservation.guestEmail} /> : null}
            {reservation.guestPhone ? <Line label={t("form.phone")} value={reservation.guestPhone} /> : null}
            <Line label={t("detail.arrival")} value={day(reservation.arrivalDate)} />
            <Line label={t("detail.departure")} value={day(reservation.departureDate)} />
            <Line label={t("list.columns.nights")} value={String(reservation.nights)} />
            {reservation.room ? <Line label={t("list.columns.room")} value={reservation.room.number} /> : null}
          </View>

          {account.taxProfile && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t("receipt.taxData")}</Text>
              <Line label={t("taxProfile.rfc")} value={account.taxProfile.rfc} />
              <Line label={t("taxProfile.legalName")} value={account.taxProfile.legalName} />
              <Line label={t("taxProfile.taxRegime")} value={account.taxProfile.taxRegime} />
              <Line label={t("taxProfile.cfdiUse")} value={account.taxProfile.cfdiUse} />
              <Line label={t("taxProfile.zipCode")} value={account.taxProfile.zipCode} />
              {account.taxProfile.email ? <Line label={t("taxProfile.email")} value={account.taxProfile.email} /> : null}
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("receipt.lodging")}</Text>
            <Line
              label={`${t("detail.nights", { count: reservation.nights })} × ${fmt(reservation.nightlyRate, currency)}`}
              value={fmt(account.lodging, currency)}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("account.chargesTitle")}</Text>
            {account.charges.length === 0 ? (
              <Text style={styles.muted}>{t("account.noCharges")}</Text>
            ) : (
              account.charges.map((charge) => (
                <View key={charge.id} style={styles.line} wrap={false}>
                  <Text style={[styles.label, charge.voidedAt ? styles.voided : {}]}>
                    {`${charge.description} (${tt(`charge.types.${charge.type}`)}) · ${charge.quantity} × ${fmt(charge.unitAmount, currency)}${
                      charge.voidedAt ? ` · ${t("account.voided")}` : ""
                    }`}
                  </Text>
                  <Text style={[styles.value, charge.voidedAt ? styles.voided : {}]}>{fmt(charge.amount, currency)}</Text>
                </View>
              ))
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("account.paymentsTitle")}</Text>
            {account.payments.length === 0 ? (
              <Text style={styles.muted}>{t("account.noPayments")}</Text>
            ) : (
              account.payments.map((payment) => (
                <View key={payment.id} wrap={false}>
                  <View style={styles.line}>
                    <Text style={styles.label}>
                      {`${payment.folio} · ${stamp(payment.createdAt)} · ${tt(`payment.method.${payment.method}`)}${
                        payment.reference ? ` · ${payment.reference}` : ""
                      }${payment.currency !== currency ? ` · ${fmt(payment.amount, payment.currency)} @ ${payment.exchangeRate}` : ""}`}
                    </Text>
                    <Text style={styles.value}>{fmt(payment.appliedAmount, currency)}</Text>
                  </View>
                  {payment.refunds.map((refund) => (
                    <View key={refund.id} style={styles.line}>
                      <Text style={styles.muted}>{`  ${t("receipt.refund")}: ${refund.reason} · ${stamp(refund.createdAt)}`}</Text>
                      <Text style={styles.muted}>{`-${fmt(refund.appliedAmount, currency)}`}</Text>
                    </View>
                  ))}
                </View>
              ))
            )}
          </View>

          <View style={styles.balanceBox} wrap={false}>
            <Line label={t("account.lodging")} value={fmt(account.lodging, currency)} />
            <Line label={t("account.charges")} value={fmt(totals.charges, currency)} />
            <Line label={t("receipt.paid")} value={fmt(totals.paid, currency)} />
            <Line label={t("receipt.refunded")} value={fmt(totals.refunded, currency)} />
            <Line label={t("account.balance")} value={fmt(totals.balance, currency)} />
          </View>

          <Text style={styles.note}>{t("receipt.note")}</Text>
        </View>
        <PdfFooter />
      </Page>
    </Document>
  );
}
