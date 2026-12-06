import { useEffect, useMemo, useState } from "react";
import { ITChip, ITDataTable, ITText } from "@axzydev/axzy_ui_system";
import type { Column } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { PanelCard } from "@shared/ui/panel-card";
import { receptionApi } from "../api/receptionApi";
import { useServerTable } from "../model/useAdminData";
import { useRoomTypeOptions } from "../model/useRoomTypeOptions";
import type { RateRow } from "../model/types";
import { fmtDay, moneyIn } from "../lib";
import RateDialog from "./RateDialog";

interface Props {
  /** Cada incremento abre el alta (el botón vive en la cabecera de la página). */
  newSignal: number;
}

/** Tabla server-side de tarifas con alta/edición en diálogo. */
export default function RatesTab({ newSignal }: Props) {
  const { t } = useTranslation("reception");
  const fetchData = useServerTable<RateRow>(receptionApi.ratesTable);
  const { types } = useRoomTypeOptions(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialog, setDialog] = useState<{ open: boolean; rate: RateRow | null }>({ open: false, rate: null });

  useEffect(() => {
    if (newSignal > 0) setDialog({ open: true, rate: null });
  }, [newSignal]);

  const columns: Column<RateRow>[] = useMemo(
    () => [
      { key: "name", label: t("rates.name"), type: "string", width: 200, filter: true, sortable: true, render: (row) => <ITText className="!text-[13px] font-semibold">{row.name}</ITText> },
      {
        key: "roomType",
        label: t("form.roomType"),
        type: "catalog",
        width: 180,
        filter: "catalog",
        sortable: true,
        catalogOptions: { data: types.map((item) => ({ id: item.id, name: item.name })) },
        render: (row) => <ITText className="!text-[12px]">{row.roomType.name}</ITText>,
      },
      { key: "nightlyRate", label: t("rates.nightly"), type: "number", width: 130, sortable: true, render: (row) => <ITText className="!text-[12px] tabular-nums">{moneyIn(row.nightlyRate, row.currency)}</ITText> },
      { key: "weekendRate", label: t("rates.weekend"), type: "number", width: 130, sortable: false, render: (row) => <ITText className="!text-[12px] tabular-nums">{row.weekendRate === null ? "—" : moneyIn(row.weekendRate, row.currency)}</ITText> },
      { key: "dates", label: t("rates.validity"), type: "date", width: 190, filter: "date-range", sortable: false, render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDay(row.startDate)} → {fmtDay(row.endDate)}</ITText> },
      { key: "minNights", label: t("rates.minNights"), type: "number", width: 90, sortable: false, render: (row) => <ITText className="!text-[12px] tabular-nums">{row.minNights}</ITText> },
      { key: "priority", label: t("rates.priority"), type: "number", width: 90, sortable: true, render: (row) => <ITText className="!text-[12px] tabular-nums">{row.priority}</ITText> },
      { key: "policy", label: t("rates.policy"), type: "string", width: 160, sortable: false, render: (row) => <ITText muted className="!text-[12px]">{row.policy?.name ?? "—"}</ITText> },
      {
        key: "active",
        label: t("rates.status"),
        type: "catalog",
        width: 110,
        filter: "catalog",
        sortable: false,
        catalogOptions: { data: [{ id: "true", name: t("rates.activeLabel") }, { id: "false", name: t("rates.inactiveLabel") }] },
        render: (row) => <ITChip size="sm" variant="soft" color={row.active ? "success" : "gray"} label={row.active ? t("rates.activeLabel") : t("rates.inactiveLabel")} />,
      },
    ],
    [t, types]
  );

  return (
    <>
      <PanelCard title={t("rates.title")} description={t("rates.description")}>
        <ITDataTable
          showViewToggle={false}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          fetchData={fetchData as never}
          reloadTrigger={reloadKey}
          onRowClick={(row) => setDialog({ open: true, rate: row as unknown as RateRow })}
          size="lg"
          defaultItemsPerPage={25}
          itemsPerPageOptions={[25, 50, 100]}
          layout="fixed"
          density="compact"
          rowHeight={56}
        />
      </PanelCard>
      <RateDialog
        open={dialog.open}
        rate={dialog.rate}
        onClose={() => setDialog({ open: false, rate: null })}
        onSaved={() => {
          setDialog({ open: false, rate: null });
          setReloadKey((key) => key + 1);
        }}
      />
    </>
  );
}
