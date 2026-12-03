import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { PrePayroll, PrePayrollRow } from "@entities/schedule";
import { dateLocale, i18n } from "@shared/i18n";
import { LOGO_PUERTO_NUEVO_BASE64 } from "@shared/assets/logoPuertoNuevo";

// Prenómina semanal con el diseño aprobado por RH (carta horizontal): banda con
// periodo y rango, KPIs, tabla por grupo con una clave por día, y al final
// Claves + Resumen + firmas.

const C = {
  band: "#0a4560", accent: "#5fb8dd", ink: "#0f172a", muted: "#64748b",
  light: "#f1f5f9", border: "#e2e8f0", white: "#ffffff",
};
/** Color por clave: [fondo, texto]. */
const CODE: Record<string, [string, string]> = {
  X: ["#dcfce7", "#15803d"], D: ["#e2e8f0", "#475569"], F: ["#fee2e2", "#b91c1c"],
  V: ["#dbeafe", "#1d4ed8"], I: ["#ffedd5", "#c2410c"], DT: ["#ede9fe", "#6d28d9"],
  FT: ["#fae8ff", "#a21caf"], DF: ["#f1f5f9", "#334155"], P: ["#fef3c7", "#b45309"],
  PGS: ["#fef3c7", "#b45309"], PSG: ["#fef3c7", "#92400e"], DP: ["#cffafe", "#0e7490"],
  S: ["#fecaca", "#7f1d1d"], B: ["#1f2937", "#ffffff"],
};
const LEGEND = ["X", "D", "F", "V", "I", "DT", "FT", "DF", "P", "PGS", "PSG", "DP", "S", "B"];

const W = { n: 22, num: 38, day: 40, worked: 42 };

const s = StyleSheet.create({
  page: { paddingBottom: 36, fontSize: 8, fontFamily: "Helvetica", color: C.ink },
  band: { backgroundColor: C.band, paddingVertical: 12, paddingHorizontal: 28, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logo: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.white, padding: 3, marginRight: 10 },
  hotel: { color: "#bfe0f0", fontSize: 7.5, fontFamily: "Helvetica-Bold", letterSpacing: 0.6, textTransform: "uppercase" },
  title: { color: C.white, fontSize: 14, fontFamily: "Helvetica-Bold", marginTop: 2 },
  meta: { color: "#cfe7f3", fontSize: 7.5, textAlign: "right" },
  metaStrong: { color: C.white, fontFamily: "Helvetica-Bold" },
  accent: { height: 3, backgroundColor: C.accent },
  content: { paddingHorizontal: 28, paddingTop: 12 },
  kpis: { flexDirection: "row", marginBottom: 10 },
  kpi: { flex: 1, backgroundColor: C.light, borderRadius: 4, paddingVertical: 6, paddingHorizontal: 8, marginRight: 6 },
  kpiLabel: { fontSize: 6.3, color: C.muted, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.4 },
  kpiValue: { fontSize: 13, fontFamily: "Helvetica-Bold", color: C.band, marginTop: 1 },
  thead: { flexDirection: "row", backgroundColor: C.band, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  th: { color: C.white, fontFamily: "Helvetica-Bold", fontSize: 7, paddingVertical: 4, textAlign: "center" },
  thSub: { color: "#bfe0f0", fontSize: 6.3, textAlign: "center", marginTop: 1 },
  group: { flexDirection: "row", alignItems: "center", backgroundColor: "#e0f2fe", borderLeftWidth: 3, borderLeftColor: C.accent, paddingVertical: 3.5, paddingHorizontal: 6, marginTop: 6 },
  groupName: { fontFamily: "Helvetica-Bold", fontSize: 8, color: C.band },
  groupSub: { fontSize: 7.5, color: "#0369a1" },
  groupCount: { marginLeft: "auto", fontSize: 6.8, color: C.muted },
  row: { flexDirection: "row", alignItems: "center", borderBottomWidth: 0.5, borderBottomColor: C.border, minHeight: 15 },
  zebra: { backgroundColor: "#f8fafc" },
  td: { fontSize: 7.5, paddingHorizontal: 3 },
  chip: { width: 24, borderRadius: 3, paddingVertical: 1.5, fontSize: 7, fontFamily: "Helvetica-Bold", textAlign: "center" },
  bottom: { flexDirection: "row", marginTop: 14 },
  box: { borderWidth: 0.7, borderColor: C.border, borderRadius: 4, padding: 8 },
  boxTitle: { fontSize: 7, fontFamily: "Helvetica-Bold", color: C.band, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 5 },
  legendItem: { flexDirection: "row", alignItems: "center", width: "33%", marginBottom: 3 },
  totRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.5, borderBottomWidth: 0.5, borderBottomColor: C.border },
  signs: { flexDirection: "row", justifyContent: "space-around", marginTop: 30 },
  sign: { width: 170, borderTopWidth: 0.8, borderTopColor: C.ink, paddingTop: 3, alignItems: "center" },
  footer: { position: "absolute", bottom: 14, left: 28, right: 28, flexDirection: "row", justifyContent: "space-between", fontSize: 6.5, color: C.muted },
});

const t = (key: string, opts?: Record<string, unknown>) =>
  (i18n.t as unknown as (k: string, o?: Record<string, unknown>) => string)(`weekly-attendance:prePayrollPdf.${key}`, opts);

/** Chip de la clave; sin clave se deja la celda vacía. */
const Chip = ({ code }: { code: string | null }) => {
  if (!code) return null;
  const [bg, fg] = CODE[code] ?? ["#ffffff", C.ink];
  return <Text style={[s.chip, { backgroundColor: bg, color: fg }]}>{code}</Text>;
};

const Kpi = ({ label, value }: { label: string; value: number }) => (
  <View style={s.kpi}>
    <Text style={s.kpiLabel}>{label}</Text>
    <Text style={s.kpiValue}>{String(value)}</Text>
  </View>
);

const Row = ({ row, index }: { row: PrePayrollRow; index: number }) => (
  <View style={[s.row, index % 2 ? s.zebra : {}]} wrap={false}>
    <Text style={[s.td, { width: W.n, textAlign: "center", color: C.muted }]}>{String(row.index)}</Text>
    <Text style={[s.td, { width: W.num, textAlign: "center" }]}>{row.employeeNumber ?? ""}</Text>
    <Text style={[s.td, { flex: 1 }]}>{row.name}</Text>
    {row.codes.map((code, d) => (
      <View key={d} style={{ width: W.day, alignItems: "center" }}>
        <Chip code={code} />
      </View>
    ))}
    <Text style={[s.td, { width: W.worked, textAlign: "center", fontFamily: "Helvetica-Bold", color: row.worked < 6 ? "#b45309" : C.ink }]}>
      {String(row.worked)}
    </Text>
  </View>
);

const dayText = (key: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString(dateLocale(), { timeZone: "UTC", ...options });

interface Props {
  data: PrePayroll;
  generatedAt: string;
}

export default function PrePayrollPdf({ data, generatedAt }: Props) {
  const { totals, counts } = data;
  const title = t("title", { period: data.period });
  return (
    <Document title={title.replace(/ · /g, " — ")}>
      <Page size="LETTER" orientation="landscape" style={s.page}>
        <View fixed>
          <View style={s.band}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Image src={LOGO_PUERTO_NUEVO_BASE64} style={s.logo} />
              <View>
                <Text style={s.hotel}>{t("org")}</Text>
                <Text style={s.title}>{title}</Text>
              </View>
            </View>
            <View>
              <Text style={s.meta}>
                {t("rangeFrom")} <Text style={s.metaStrong}>{dayText(data.range.from, { day: "numeric", month: "long" })}</Text>{" "}
                {t("rangeTo")} <Text style={s.metaStrong}>{dayText(data.range.to, { day: "numeric", month: "long", year: "numeric" })}</Text>
              </Text>
              <Text
                style={s.meta}
                render={({ pageNumber, totalPages }) => i18n.t("common:pdf.pageOf", { current: pageNumber, total: totalPages })}
              />
            </View>
          </View>
          <View style={s.accent} />
        </View>

        <View style={s.content}>
          <View style={s.kpis}>
            <Kpi label={t("kpi.employees")} value={totals.total} />
            <Kpi label={t("kpi.salaries")} value={totals.salaries} />
            <Kpi label={t("kpi.wageList")} value={totals.wageList} />
            <Kpi label={t("kpi.absences")} value={counts.F ?? 0} />
            <Kpi label={t("kpi.restWorked")} value={counts.DT ?? 0} />
            <Kpi label={t("kpi.leave")} value={(counts.V ?? 0) + (counts.I ?? 0)} />
          </View>

          <View style={s.thead} fixed>
            <Text style={[s.th, { width: W.n }]}>#</Text>
            <Text style={[s.th, { width: W.num }]}>No.</Text>
            <Text style={[s.th, { flex: 1, textAlign: "left", paddingLeft: 4 }]}>{t("columns.name")}</Text>
            {data.days.map((d) => (
              <View key={d.date} style={{ width: W.day, paddingVertical: 3 }}>
                <Text style={[s.th, { paddingVertical: 0 }]}>
                  {dayText(d.date, { weekday: "short" }).replace(/\./g, "").toUpperCase()}
                </Text>
                <Text style={s.thSub}>{String(d.dayOfMonth)}</Text>
              </View>
            ))}
            <Text style={[s.th, { width: W.worked }]}>{t("columns.workedDays")}</Text>
          </View>

          {data.groups.map((g, gi) => (
            <View key={gi}>
              {/* Encabezado + primeros 2 renglones juntos: el grupo no queda huérfano. */}
              <View wrap={false}>
                <View style={s.group}>
                  <Text style={s.groupName}>{g.department}</Text>
                  {g.subarea ? <Text style={[s.groupSub, { marginLeft: 6 }]}>{`/  ${g.subarea}`}</Text> : null}
                  <Text style={s.groupCount}>
                    {g.rows.length} {g.rows.length === 1 ? t("employeeSingular") : t("employeePlural")}
                  </Text>
                </View>
                {g.rows.slice(0, 2).map((r, i) => (
                  <Row key={r.index} row={r} index={i} />
                ))}
              </View>
              {g.rows.slice(2).map((r, i) => (
                <Row key={r.index} row={r} index={i + 2} />
              ))}
            </View>
          ))}

          <View style={s.bottom} wrap={false}>
            <View style={[s.box, { flex: 2, marginRight: 10 }]}>
              <Text style={s.boxTitle}>{t("keys")}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {LEGEND.map((c) => (
                  <View key={c} style={s.legendItem}>
                    <Chip code={c} />
                    <Text style={{ fontSize: 7, marginLeft: 5 }}>{t(`legend.${c}`)}</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={[s.box, { flex: 1 }]}>
              <Text style={s.boxTitle}>{t("summary")}</Text>
              {[
                [t("kpi.salaries"), totals.salaries],
                [t("kpi.wageList"), totals.wageList],
              ].map(([label, value]) => (
                <View key={label} style={s.totRow}>
                  <Text>{label}</Text>
                  <Text style={{ fontFamily: "Helvetica-Bold" }}>{String(value)}</Text>
                </View>
              ))}
              <View style={[s.totRow, { borderBottomWidth: 0, marginTop: 2 }]}>
                <Text style={{ fontFamily: "Helvetica-Bold", color: C.band }}>{t("totalEmployees")}</Text>
                <Text style={{ fontFamily: "Helvetica-Bold", color: C.band, fontSize: 10 }}>{String(totals.total)}</Text>
              </View>
            </View>
          </View>

          <View style={s.signs} wrap={false}>
            {(["prepared", "reviewed", "approved"] as const).map((k) => (
              <View key={k} style={s.sign}>
                <Text style={{ fontSize: 7, color: C.muted }}>{t(`signatures.${k}`)}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={s.footer} fixed>
          <Text>{i18n.t("common:pdf.footer")}</Text>
          <Text>{t("generated", { date: generatedAt })}</Text>
        </View>
      </Page>
    </Document>
  );
}
