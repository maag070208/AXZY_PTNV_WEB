import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITDivider, ITFlex, ITStack, ITText } from "@axzydev/axzy_ui_system";
import { FaPen, FaTrash } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { PanelCard } from "@shared/ui/panel-card";
import { receptionApi } from "../api/receptionApi";
import { useQuotas } from "../model/useAdminData";
import type { QuotaRow } from "../model/types";
import { fmtDay } from "../lib";
import QuotaDialog from "./QuotaDialog";

interface Props {
  newSignal: number;
}

/** Cupos por tipo: editar y eliminar (el borrado es físico, no hay dinero de por medio). */
export default function QuotasTab({ newSignal }: Props) {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [reloadKey, setReloadKey] = useState(0);
  const { quotas, error } = useQuotas(reloadKey);
  const [dialog, setDialog] = useState<{ open: boolean; quota: QuotaRow | null }>({ open: false, quota: null });
  const [removing, setRemoving] = useState<QuotaRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (newSignal > 0) setDialog({ open: true, quota: null });
  }, [newSignal]);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    setActionError(null);
    try {
      await receptionApi.deleteQuota(removing.id);
      notify(t("quotas.deleted"));
      setRemoving(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setActionError((err as Error).message);
      setRemoving(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PanelCard title={t("quotas.title")} description={t("quotas.description")}>
        {(error || actionError) && (
          <ITAlert variant="error" dismissible onDismiss={() => setActionError(null)}>
            {actionError ?? error}
          </ITAlert>
        )}
        {quotas.length === 0 ? (
          <ITText muted className="!text-[12.5px]">
            {t("quotas.empty")}
          </ITText>
        ) : (
          <ITStack spacing={0} divider={<ITDivider />}>
            {quotas.map((quota) => (
              <ITFlex key={quota.id} align="center" justify="between" gap={3} wrap="wrap" className="py-2.5">
                <ITStack spacing={0.5} className="min-w-0">
                  <ITText className="!text-[13px] font-semibold text-slate-800">
                    {quota.roomType.name} · {t("quotas.rooms", { count: quota.maxRooms })}
                  </ITText>
                  <ITText muted className="!text-[11.5px] tabular-nums">
                    {fmtDay(quota.startDate)} → {fmtDay(quota.endDate)}
                    {quota.notes ? ` · ${quota.notes}` : ""}
                  </ITText>
                </ITStack>
                <ITFlex gap={2}>
                  <ITButton size="sm" variant="outlined" color="gray" icon={<FaPen size={11} />} label={t("detail.edit")} onClick={() => setDialog({ open: true, quota })} />
                  <ITButton size="sm" variant="outlined" color="danger" icon={<FaTrash size={11} />} label={t("quotas.delete")} onClick={() => setRemoving(quota)} />
                </ITFlex>
              </ITFlex>
            ))}
          </ITStack>
        )}
      </PanelCard>
      <QuotaDialog
        open={dialog.open}
        quota={dialog.quota}
        onClose={() => setDialog({ open: false, quota: null })}
        onSaved={() => {
          setDialog({ open: false, quota: null });
          setReloadKey((key) => key + 1);
        }}
      />
      <ConfirmDialog
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => void remove()}
        title={t("quotas.deleteTitle")}
        message={t("quotas.deleteMessage")}
        confirmLabel={t("quotas.delete")}
        cancelLabel={t("detail.keep")}
        variant="danger"
        loading={busy}
      />
    </>
  );
}
