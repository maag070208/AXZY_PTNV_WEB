import { useEffect, useMemo, useState } from "react";
import { ITChip, ITDataTable, ITText } from "@axzydev/axzy_ui_system";
import type { Column } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import { PanelCard } from "@shared/ui/panel-card";
import { receptionApi } from "../api/receptionApi";
import { useServerTable } from "../model/useAdminData";
import { useRoomTypeOptions } from "../model/useRoomTypeOptions";
import type { PackageRow } from "../model/types";
import { fmtDay, moneyIn } from "../lib";
import PackageDialog from "./PackageDialog";

interface Props {
  newSignal: number;
}

/** Tabla server-side de paquetes con alta/edición en diálogo. */
export default function PackagesTab({ newSignal }: Props) {
  const { t } = useTranslation("reception");
  const fetchData = useServerTable<PackageRow>(receptionApi.packagesTable);
  const { types } = useRoomTypeOptions(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialog, setDialog] = useState<{ open: boolean; pkg: PackageRow | null }>({ open: false, pkg: null });

  useEffect(() => {
    if (newSignal > 0) setDialog({ open: true, pkg: null });
  }, [newSignal]);

  const columns: Column<PackageRow>[] = useMemo(
    () => [
      { key: "name", label: t("rates.name"), type: "string", width: 220, filter: true, sortable: true, render: (row) => <ITText className="!text-[13px] font-semibold">{row.name}</ITText> },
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
      { key: "price", label: t("packages.price"), type: "number", width: 140, sortable: true, render: (row) => <ITText className="!text-[12px] tabular-nums">{moneyIn(row.price, row.currency)}</ITText> },
      { key: "nights", label: t("packages.nights"), type: "number", width: 90, sortable: true, render: (row) => <ITText className="!text-[12px] tabular-nums">{row.nights}</ITText> },
      { key: "dates", label: t("packages.arrivals"), type: "date", width: 190, filter: "date-range", sortable: false, render: (row) => <ITText className="!text-[12px] tabular-nums">{fmtDay(row.startDate)} → {fmtDay(row.endDate)}</ITText> },
      { key: "includes", label: t("packages.includes"), type: "string", width: 200, sortable: false, render: (row) => <ITText muted className="truncate !text-[12px]">{row.includes ?? "—"}</ITText> },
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
      <PanelCard title={t("packages.title")} description={t("packages.description")}>
        <ITDataTable
          showViewToggle={false}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          fetchData={fetchData as never}
          reloadTrigger={reloadKey}
          onRowClick={(row) => setDialog({ open: true, pkg: row as unknown as PackageRow })}
          size="lg"
          defaultItemsPerPage={25}
          itemsPerPageOptions={[25, 50, 100]}
          layout="fixed"
          density="compact"
          rowHeight={56}
        />
      </PanelCard>
      <PackageDialog
        open={dialog.open}
        pkg={dialog.pkg}
        onClose={() => setDialog({ open: false, pkg: null })}
        onSaved={() => {
          setDialog({ open: false, pkg: null });
          setReloadKey((key) => key + 1);
        }}
      />
    </>
  );
}
