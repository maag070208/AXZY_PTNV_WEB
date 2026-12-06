import { useEffect, useMemo, useState } from "react";
import { ITAlert, ITButton, ITChip, ITDataTable, ITFlex, ITText } from "@axzydev/axzy_ui_system";
import type { Column } from "@axzydev/axzy_ui_system";
import { FaCashRegister } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { dyn } from "@shared/i18n/dyn";
import { PanelCard } from "@shared/ui/panel-card";
import type { CashSessionRow, CashSessionSummary } from "../model/types";
import { useCashTable } from "../model/useCashTable";
import { fmtDateTime, moneyIn } from "../lib";
import BusinessDayBanner from "./BusinessDayBanner";
import CashCloseDialog from "./CashCloseDialog";
import CashDetailDialog from "./CashDetailDialog";
import CashOpenDialog from "./CashOpenDialog";
import CashSummaryBody from "./CashSummaryBody";

interface Props {
  session: CashSessionSummary | null;
  loading: boolean;
  error: string | null;
  /** Cada incremento abre el diálogo de apertura (el botón vive en la cabecera de la página). */
  openSignal: number;
  /** Cada incremento abre el cierre. */
  closeSignal: number;
  onChanged: () => void;
  /** Generador del PDF del corte (lo inyecta la página desde `@widgets/reports`). */
  onDownloadPdf?: (session: CashSessionSummary) => Promise<void>;
}

/** Pantalla de caja: la del usuario (abrir / resumen / cerrar) y el historial de cortes. */
export default function CashPanel({ session, loading, error, openSignal, closeSignal, onChanged, onDownloadPdf }: Props) {
  const { t } = useTranslation("reception");
  const tt = dyn(t);
  const { fetchData } = useCashTable();
  const [openDialog, setOpenDialog] = useState(false);
  const [closeDialog, setCloseDialog] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [tableKey, setTableKey] = useState(0);

  useEffect(() => {
    if (openSignal > 0) setOpenDialog(true);
  }, [openSignal]);

  useEffect(() => {
    if (closeSignal > 0) setCloseDialog(true);
  }, [closeSignal]);

  const columns: Column<CashSessionRow>[] = useMemo(
    () => [
      {
        key: "folio",
        label: t("cash.columns.folio"),
        type: "string",
        width: 120,
        filter: true,
        sortable: true,
        render: (row) => <ITText className="font-mono !text-[12px] font-bold">{row.folio}</ITText>,
      },
      {
        key: "user",
        label: t("cash.columns.user"),
        type: "string",
        width: 180,
        filter: true,
        sortable: true,
        render: (row) => <ITText className="!text-[12.5px]">{row.user.name}</ITText>,
      },
      {
        key: "status",
        label: t("cash.columns.status"),
        type: "catalog",
        width: 120,
        filter: "catalog",
        sortable: true,
        catalogOptions: {
          data: (["OPEN", "CLOSED"] as const).map((status) => ({ id: status, name: tt(`cash.status.${status}`) })),
        },
        render: (row) => (
          <ITChip
            size="sm"
            variant="soft"
            color={row.status === "OPEN" ? "success" : "gray"}
            label={tt(`cash.status.${row.status}`)}
          />
        ),
      },
      {
        key: "openedAt",
        label: t("cash.columns.openedAt"),
        type: "date",
        width: 150,
        filter: "date-range",
        sortable: true,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDateTime(row.openedAt)}</ITText>,
      },
      {
        key: "closedAt",
        label: t("cash.columns.closedAt"),
        type: "date",
        width: 150,
        sortable: false,
        render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDateTime(row.closedAt)}</ITText>,
      },
      {
        key: "difference",
        label: t("cash.columns.difference"),
        type: "string",
        width: 200,
        sortable: false,
        render: (row) =>
          row.status === "CLOSED" ? (
            <ITText className="!text-[12px] tabular-nums">
              {moneyIn(row.differenceMxn, "MXN")} · {moneyIn(row.differenceUsd, "USD")}
            </ITText>
          ) : (
            <ITText muted className="!text-[12px]">
              —
            </ITText>
          ),
      },
    ],
    [t, tt]
  );

  return (
    <ITFlex direction="column" gap={4}>
      <BusinessDayBanner />
      {error && <ITAlert variant="error">{error}</ITAlert>}

      <PanelCard
        title={session ? t("cash.current.title", { folio: session.folio }) : t("cash.current.noneTitle")}
        description={
          session
            ? t("cash.current.description", { date: fmtDateTime(session.openedAt) })
            : t("cash.current.noneDescription")
        }
        icon={<FaCashRegister size={14} />}
      >
        {loading && !session ? null : session ? (
          <CashSummaryBody session={session} />
        ) : (
          <ITFlex align="center" justify="between" gap={3} wrap="wrap">
            <ITText muted className="!text-[12.5px]">
              {t("cash.current.noneHint")}
            </ITText>
            <ITButton
              variant="filled"
              color="success"
              icon={<FaCashRegister size={12} />}
              label={t("cash.open.button")}
              onClick={() => setOpenDialog(true)}
            />
          </ITFlex>
        )}
      </PanelCard>

      <PanelCard title={t("cash.history.title")} description={t("cash.history.description")}>
        <ITDataTable
          showViewToggle={false}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          fetchData={fetchData as never}
          reloadTrigger={tableKey}
          onRowClick={(row) => setDetailId(String((row as unknown as CashSessionRow).id))}
          size="lg"
          defaultItemsPerPage={25}
          itemsPerPageOptions={[25, 50, 100]}
          layout="fixed"
          density="compact"
          rowHeight={56}
        />
      </PanelCard>

      <CashOpenDialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
        onDone={() => {
          setOpenDialog(false);
          setTableKey((key) => key + 1);
          onChanged();
        }}
      />
      <CashCloseDialog
        open={closeDialog}
        session={session}
        onClose={() => setCloseDialog(false)}
        onDone={(closed) => {
          setCloseDialog(false);
          setTableKey((key) => key + 1);
          onChanged();
          // Tras cerrar se muestra el corte, desde donde se baja el PDF.
          setDetailId(closed.id);
        }}
      />
      <CashDetailDialog
        open={detailId !== null}
        sessionId={detailId}
        onClose={() => setDetailId(null)}
        onDownloadPdf={onDownloadPdf}
      />
    </ITFlex>
  );
}
